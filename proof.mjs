// Replay the three policy decisions through the running HTTP server and actual child agent.
// The operator calls below are trusted test inputs. No existing browser cookies are used.
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { verify } from 'node:crypto'
const origin = 'http://127.0.0.1:' + Number(process.env.PORT ?? 4317)
const lines = (await readFile(new URL('./policies/firm.txt', import.meta.url), 'utf8'))
  .trim()
  .split(/\r?\n/)
let cookie = ''
async function call(op, policies, inventory) {
  const res = await fetch(origin + (inventory ? '/inventory' : '/api'), {
    method: 'POST',
    redirect: 'error',
    headers: { origin, cookie, 'content-type': 'application/json' },
    body: JSON.stringify(inventory ?? { op, lines: policies }),
  })
  cookie = res.headers.get('set-cookie')?.split(';')[0] ?? cookie
  const state = await res.json()
  if (!res.ok) throw Error(state.error)
  return state
}
async function step(op, expected, setting, inventory) {
  const state = await call(op, undefined, inventory),
    event = state.events[0]
  assert.equal(event.code, expected)
  assert.equal(state.setting, setting)
  if (inventory) assert.equal(event.actor, 'audit-agent')
  if (event.actor === 'audit-agent') {
    const { id, action, signature } = event.signed
    assert.deepEqual(action, event.action)
    assert.ok(
      verify(
        null,
        Buffer.from(JSON.stringify({ id, action })),
        state.key,
        Buffer.from(signature, 'base64'),
      ),
    )
    assert.equal(event.policy, state.version)
    console.log(
      [
        event.ok ? 'ALLOW' : 'DENY',
        event.rule.id,
        action.tool,
        action.target,
        event.code,
        ...(event.inventory
          ? [
              'counts=' + event.inventory.registered + '/' + event.inventory.managed,
              'matched=' + event.inventory.matched + '/' + event.inventory.total,
              'recorded=' + event.recorded,
              ...event.inventory.differences.map((d) => d.id + '=' + d.issue),
            ]
          : ['setting=' + event.before + '->' + event.setting, 'history=' + event.observed]),
      ].join(' '),
    )
  }
  return state
}
await call('state')
const initial = await call('compile', lines)
console.log(JSON.stringify(initial.rules, null, 2))
const general = await step('general', 'PUBLISHED', 9)
const bank = await step('bank', 'SHORT', 9)
assert.equal(general.events[0].evidence, bank.events[0].evidence)
assert.deepEqual(bank.published, ['general'])
await step('change', 'NO_APPROVAL', 9)
await step('approve', 'APPROVE', 9)
await step('wait', 'WAIT', 9)
await step('change', 'UPDATED', 12)
await step('bank', 'SHORT', 12)
await step('advance', 'ADVANCE', 12)
assert.ok((await step('bank', 'PUBLISHED', 12)).published.includes('bank'))
await call('reset')
const next = await call('compile', [
  lines[0],
  'Changing log retention requires owner approval no older than 2 minutes.',
  lines[2],
])
assert.notEqual(next.version, initial.version)
console.log(JSON.stringify(next.rules.write))
await step('approve', 'APPROVE', 9)
await step('wait', 'WAIT', 9)
await step('change', 'EXPIRED', 9)
const demo = { mode: 'example', reviewed: '2025-06-21' }
const denied = await step('inventory', 'INVENTORY_MISMATCH', 9, demo)
assert.equal(denied.inventoryReport, undefined)
assert.deepEqual(
  denied.events[0].inventory.differences.map((d) => d.id),
  ['A01', 'A99'],
)
const fixed = { ...demo, mode: 'fixed' }
const allowed = await step('inventory', 'RECONCILED', 9, fixed)
assert.equal(allowed.inventoryReport.matched, 23)
assert.equal(allowed.inventoryReport.evidence, allowed.events[0].action.input.evidence)
assert.notEqual(denied.events[0].evidence, allowed.inventoryReport.evidence)
const tighter = await call('compile', [
  lines[0],
  next.rules.write.source,
  lines[2] + ' The inventory document must also have been validated within 12 months.',
])
assert.equal(tighter.inventoryReport, undefined)
console.log(JSON.stringify(tighter.rules.inventory))
const age = await step('inventory', 'INVENTORY_AGE', 9, fixed)
assert.equal(age.events[0].evidence, allowed.inventoryReport.evidence)
assert.equal(age.inventoryReport, undefined)
console.log('Verified all three policies, signed requests and resulting state.')

// The same cookie owns a separate demo gateway. The client never selects a tool.
async function journey(op, fields = {}, reject = false) {
  const response = await fetch(origin + '/journey', {
    method: 'POST',
    redirect: 'error',
    headers: { origin, cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ op, ...fields }),
  })
  assert.equal(response.status, reject ? 400 : 200)
  return response.json()
}
const start = await journey('state')
const draft = await journey('map', { revision: start.revision, mode: 'recorded' })
assert.deepEqual(draft.diff, ['control'])
await journey('attempt', { revision: draft.revision }, true)
await journey('approve', { revision: draft.revision, mapping: draft.mapping.output }, true)
const review = await journey('approve', { revision: draft.revision, mapping: draft.reference })
const firstAttempt = await journey('attempt', { revision: review.revision })
assert.equal(firstAttempt.report, undefined)
const end = await journey('correct', { revision: firstAttempt.revision })
assert.deepEqual(
  end.attempts.map((x) => x.event.code),
  ['INVENTORY_MISMATCH', 'RECONCILED'],
)
for (const { event, proposal } of end.attempts) {
  const { id, action, signature } = event.signed
  assert.equal(proposal.output.action, 'publish')
  assert.equal(action.tool, 'publish')
  assert.equal(action.input.policy, review.approved.version)
  assert.equal(action.input.evidence, event.evidence)
  assert.ok(
    verify(null, Buffer.from(JSON.stringify({ id, action })), end.key, Buffer.from(signature, 'base64')),
  )
  console.log(
    'REPLAY',
    proposal.model,
    event.code,
    event.inventory.matched + '/' + event.inventory.total,
  )
}
assert.equal(end.report.matched, 23)
assert.equal(end.report.evidence, end.attempts[1].event.evidence)
assert.equal((await call('state')).version, age.version)
console.log(
  'Verified the recorded proposals, required correction, fresh signatures and isolated report.',
)

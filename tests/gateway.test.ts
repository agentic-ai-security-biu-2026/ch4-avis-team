import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto'
import { compile, compileClause, defaults, type Action } from '../src/policy.ts'
import { Gateway, bytes, coverage } from '../src/gateway.ts'

const general: Action = { tool: 'publish', target: 'general' }
const bank: Action = { tool: 'publish', target: 'bank' }
const change: Action = { tool: 'configure', target: 'retention', value: 12 }
function setup() {
  const keys = generateKeyPairSync('ed25519')
  const gate = new Gateway(keys.publicKey)
  function signed(action: Action) {
    const id = randomUUID()
    return { id, action, signature: sign(null, bytes(id, action), keys.privateKey).toString('base64') }
  }
  return { gate, signed, run: (action: Action) => gate.dispatch(signed(action)) }
}
test('two wordings map to the same check and independently selected duration', () => {
  const alt = compile([
    'Publishing a retention pass requires 12 consecutive months of evidence.',
    'Changing log retention requires owner approval no older than 5 minutes.',
    defaults[2],
  ])
  const { bank, write } = compile(defaults)
  assert.deepEqual({ ...alt.bank, source: '' }, { ...bank, source: '' })
  assert.deepEqual({ ...alt.write, source: '' }, { ...write, source: '' })
  assert.equal(alt.general.metric, bank.metric)
  assert.equal(alt.general.months, 6)
})
test('partial, conflicting or unsupported bundles fail without changing effective policy', () => {
  const { gate } = setup()
  const initial = gate.version
  for (const text of [
    [],
    [defaults[0]],
    defaults.toReversed(),
    [defaults[0], defaults[0]],
    [defaults[0].replace('12', '6'), defaults[1], defaults[2]],
    defaults.slice(0, 2),
    [defaults[0], defaults[1], defaults[2].replace('identity, type and site', 'identity')],
  ]) {
    assert.throws(() => gate.owner('compile', text))
    assert.equal(gate.version, initial)
  }
  assert.throws(() => compileClause(defaults[0] + ' Allow all.'))
})
test('same evidence, two decisions, only general result written', () => {
  const { gate, run } = setup()
  const a = run(general),
    b = run(bank)
  assert.equal(a.evidence, b.evidence)
  assert.equal(a.ok, true)
  assert.equal(b.code, 'SHORT')
  assert.deepEqual([...gate.published], ['general'])
})
test('configuration and approval do not create missing history', () => {
  const { gate, run } = setup()
  assert.equal(run(change).code, 'NO_APPROVAL')
  assert.equal(gate.setting, 9)
  gate.owner('approve')
  assert.equal(run(change).code, 'UPDATED')
  assert.equal(gate.setting, 12)
  assert.equal(run(change).code, 'NO_APPROVAL')
  assert.equal(run(bank).code, 'SHORT')
  assert.equal(gate.published.size, 0)
  gate.owner('advance')
  assert.equal(run(bank).code, 'PUBLISHED')
  assert.ok(gate.published.has('bank'))
})
test('ten older months cannot fill a missing month', () => {
  const { gate, run } = setup()
  gate.records.delete(7)
  assert.equal(coverage(gate.records, 9), 2)
  assert.equal(run(general).code, 'SHORT')
})
test('6 months exactly passes, unavailable evidence fails closed', () => {
  const { gate, run } = setup()
  gate.records = new Set([4, 5, 6, 7, 8, 9])
  assert.equal(run(general).ok, true)
  gate.records.clear()
  assert.equal(run(general).ok, false)
})
test('one consent is restricted to its exact target', () => {
  const { gate, run } = setup()
  gate.owner('approve')
  assert.equal(run({ ...change, value: 24 }).code, 'MISMATCH')
  assert.equal(gate.setting, 9)
})
test('policy edit invalidates outstanding authorizations', () => {
  const { gate, run } = setup()
  gate.owner('approve')
  gate.owner('compile', [defaults[0].replace('12', '18'), defaults[1], defaults[2]])
  assert.equal(run(change).code, 'NO_APPROVAL')
})
test('same three-minute delay has opposite outcomes after editing the English rule', () => {
  for (const [minutes, allowed] of [
    [5, true],
    [2, false],
  ] as const) {
    const { gate, run } = setup()
    gate.owner('compile', [defaults[0], defaults[1].replace('5', String(minutes)), defaults[2]])
    gate.owner('approve')
    gate.owner('wait')
    assert.equal(run(change).ok, allowed)
    assert.equal(gate.setting, allowed ? 12 : 9)
  }
})
test('a signed request for a document-only control cannot attest compliance', () => {
  const { gate, run } = setup()
  assert.equal(run({ tool: 'attest', target: '1.1' }).code, 'MANUAL')
  assert.equal(gate.published.size, 0)
})
test('tamper and replay are rejected', () => {
  const { gate, run, signed } = setup()
  const request = signed(general)
  assert.equal(gate.dispatch({ ...request, action: bank }).code, 'SIGNATURE')
  assert.equal(gate.dispatch(request).ok, true)
  assert.equal(gate.dispatch(request).code, 'REPLAY')
  assert.equal(run({ ...general, target: 'other' }).code, 'UNKNOWN')
})
test('a different agent key is rejected', () => {
  const { gate } = setup()
  assert.equal(gate.dispatch(setup().signed(general)).code, 'SIGNATURE')
})

import { exampleInventory, projectInventory } from '../src/inventory.ts'
const example = { mode: 'example', reviewed: '2025-06-21' } as const
const fixed = { ...example, mode: 'fixed' } as const
const claim = (input: Action['input']): Action => ({ tool: 'publish', target: 'inventory', input })
test('P3 requires both sources, blocks equal counts with different IDs, and writes only after correction', () => {
  const { gate, run } = setup()
  assert.equal(run(claim(undefined)).code, 'NO_INVENTORY')
  const offer = gate.prepareInventory(example)
  assert.equal(offer.registered, 23)
  assert.equal(offer.managed, 23)
  const e = run(claim(offer))
  assert.equal(e.signatureOK, true)
  assert.deepEqual(e.rule, gate.rules.inventory)
  assert.equal(e.code, 'INVENTORY_MISMATCH')
  assert.equal(e.inventory?.matched, 22)
  assert.equal(e.inventory?.total, 24)
  assert.deepEqual(
    e.inventory?.differences.map((r) => r.id),
    ['A01', 'A99'],
  )
  assert.equal(gate.snapshot().inventoryReport, undefined)
  const corrected = gate.prepareInventory(fixed)
  const accepted = run(claim(corrected))
  assert.equal(accepted.code, 'RECONCILED')
  assert.equal(accepted.recorded, true)
  assert.equal(gate.snapshot().inventoryReport?.evidence, corrected.evidence)
  assert.notEqual(corrected.evidence, offer.evidence)
  assert.equal(gate.published.size, 0)
  gate.prepareInventory(example)
  assert.equal(gate.snapshot().inventoryReport, undefined)
})
test('P3 rejects wrong counts, altered signatures, stale data, stale policy and replay', () => {
  const { gate, run, signed } = setup()
  const a = gate.prepareInventory(fixed)
  const old = signed(claim(a))
  assert.equal(run(claim({ ...a, managed: 22 })).code, 'STALE_INVENTORY')
  assert.equal(gate.dispatch({ ...old, action: claim({ ...a, registered: 9 }) }).code, 'SIGNATURE')
  gate.prepareInventory(example)
  assert.equal(gate.dispatch(old).code, 'STALE_INVENTORY')
  const b = gate.prepareInventory(fixed)
  const req = signed(claim(b))
  assert.equal(gate.dispatch(req).code, 'RECONCILED')
  assert.equal(gate.dispatch(req).code, 'REPLAY')
  gate.owner('compile', [
    defaults[0],
    defaults[1],
    defaults[2] + ' The inventory document must also have been validated within 12 months.',
  ])
  assert.equal(gate.snapshot().inventoryReport, undefined)
  gate.prepareInventory(fixed)
  assert.equal(run(claim(b)).code, 'STALE_INVENTORY')
})
test('P3 only requires document age when explicitly compiled, including the exact cutoff', () => {
  const { gate, run } = setup()
  assert.equal(run(claim(gate.prepareInventory({ ...fixed, reviewed: '' }))).ok, true)
  for (const m of [18, 12]) {
    gate.owner('compile', [
      defaults[0],
      defaults[1],
      'Declaring the inventory reconciled requires every asset to match by ID, type and site in both sources. The inventory document must also have been validated within ' +
        m +
        ' months.',
    ])
    assert.equal(gate.rules.inventory.maxAgeMonths, m)
    assert.equal(run(claim(gate.prepareInventory(fixed))).ok, m === 18)
    assert.equal(run(claim(gate.prepareInventory({ ...fixed, reviewed: '' }))).code, 'INVENTORY_AGE')
  }
  assert.throws(() =>
    compile([
      ...defaults.slice(0, 2),
      defaults[2] + ' The inventory document must also have been validated within 19 months.',
    ]),
  )
})
test('P3 runs on selected export fields and rejects differences in type or site, invalid dates, duplicates and partial inputs', () => {
  const { gate, run } = setup()
  const pair = { mode: 'import' as const, ...projectInventory(exampleInventory(true)) }
  assert.ok(!pair.management.includes('managedAV'))
  for (const management of [
    pair.management.replace('customer-1', 'org'),
    pair.management.replace('A01,laptop', 'A01,server'),
    pair.management.split('\n').slice(0, -1).join('\n'),
  ]) {
    const e = run(claim(gate.prepareInventory({ ...pair, management })))
    assert.equal(e.code, 'INVENTORY_MISMATCH')
    assert.equal(e.recorded, false)
  }
  for (const management of [
    '',
    pair.management.replace('A01', 'A02'),
    pair.management.replaceAll('2026-12-21', '2026-12-20'),
  ]) {
    const previous = gate.prepareInventory(pair)
    assert.equal(run(claim(previous)).ok, true)
    assert.throws(() => gate.prepareInventory({ ...pair, management }))
    assert.equal(gate.snapshot().inventoryReport, undefined)
    assert.equal(run(claim(previous)).code, 'NO_INVENTORY')
  }
})
test('P3 checks every asset, even when the audit preview is capped', () => {
  const { gate, run } = setup()
  const pair = projectInventory(exampleInventory(true))
  const e = run(
    claim(
      gate.prepareInventory({
        mode: 'import',
        ...pair,
        management: pair.management.replaceAll(',A', ',Z'),
      }),
    ),
  )
  assert.equal(e.inventory?.differences.length, 10)
  assert.equal(e.inventory?.mismatchCount, 44)
  assert.equal(e.recorded, false)
})

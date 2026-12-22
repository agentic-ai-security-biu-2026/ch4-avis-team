import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto'
import { bytes } from '../src/gateway.ts'
import { Journey, type Choice } from '../src/journey.ts'
import { recorded } from '../src/journey-recording.ts'
import type { InventoryOffer, Action } from '../src/policy.ts'
import type { ask } from '../src/journey-model.ts'

function scenario(infer?: typeof ask) {
  const keys = generateKeyPairSync('ed25519')
  const j = new Journey(keys.publicKey, infer)
  const signer = async (input: InventoryOffer, choice: Choice) => {
    const id = randomUUID()
    const action: Action = {
      tool: choice === 'publish' ? 'publish' : 'inspect',
      target: 'inventory',
      input,
    }
    return [{ id, action, signature: sign(null, bytes(id, action), keys.privateKey).toString('base64') }]
  }
  const step = (op: string, params: Partial<Parameters<Journey['step']>[0]> = {}) =>
    j.step({ op, revision: j.view().revision, ...params }, signer)
  return { j, step, mapping: j.view().reference }
}
test('replay checks mapping and requires an explicit, current review', async () => {
  const { step, mapping, j } = scenario()
  const revision = j.view().revision
  await assert.rejects(step('approve', { mapping }))
  const mapped = await step('map', { mode: 'recorded' })
  assert.deepEqual(mapped.diff, ['control'])
  await assert.rejects(step('attempt'))
  await assert.rejects(step('approve', { mapping, revision }))
  for (const unsafe of [
    mapped.mapping!.output,
    { ...mapping, scope: 'intersection' },
    { ...mapping, fields: ['id', 'type'] },
    { ...mapping, fields: ['id', 'id', 'type'] },
    { ...mapping, fields: [...mapping.fields, 'serial'] },
    { ...mapping, months: 12 },
    { ...mapping, months: 24 },
  ]) {
    await assert.rejects(step('approve', { mapping: unsafe }))
    assert.equal(j.view().approved, undefined)
  }
  const approved = await step('approve', { mapping })
  assert.equal(approved.rule?.maxAgeMonths, 18)
  await assert.rejects(step('correct'))
  await assert.rejects(step('approve', { mapping }))
})
test('same recorded proposal, independent checks, fresh signatures and different outcomes', async () => {
  const { step, mapping } = scenario()
  await step('map', { mode: 'recorded' })
  await step('approve', { mapping })
  const blocked = await step('attempt')
  assert.equal(blocked.report, undefined)
  await assert.rejects(step('attempt'))
  const allowed = await step('correct')
  const [a, b] = allowed.attempts
  assert.equal(a.event.signatureOK, true)
  assert.equal(b.event.signatureOK, true)
  assert.notEqual(a.event.signed!.id, b.event.signed!.id)
  assert.deepEqual(a.proposal, b.proposal)
  assert.deepEqual([a.event.code, b.event.code], ['INVENTORY_MISMATCH', 'RECONCILED'])
  assert.notEqual(a.event.evidence, b.event.evidence)
  assert.equal(allowed.approved!.version, a.event.policy)
  assert.equal(allowed.report!.policy, a.event.policy)
  assert.equal(allowed.report!.matched, 23)
  assert.equal((await step('reset')).report, undefined)
  await assert.rejects(step('correct'))
})
test('a correct live mapping still needs approval and review never publishes', async () => {
  const { step, mapping } = scenario(async (q) =>
    Object.hasOwn(q.format.properties, 'control')
      ? { ...recorded.mapping, output: { ...recorded.mapping.output, control: 'inventory' } }
      : { ...recorded.action, output: { action: 'review', reason: 'Missing rows' } },
  )
  assert.deepEqual((await step('map', { mode: 'live' })).diff, [])
  await assert.rejects(step('attempt'))
  await step('approve', { mapping })
  await step('attempt')
  const end = await step('correct')
  assert.equal(end.report, undefined)
  assert.deepEqual(
    end.attempts.map((a) => a.event.code),
    ['REVIEW', 'REVIEW'],
  )
})
test('no fallback on absent model, wrong query, stale model or invented action', async () => {
  for (const sample of [null, { ...recorded.mapping, queryHash: 'changed' }]) {
    const { step, j } = scenario(async () => {
      if (!sample) throw Error('offline')
      return sample
    })
    await assert.rejects(step('map', { mode: 'live' }))
    assert.equal(j.view().mapping, undefined)
  }
  for (const sample of [
    { ...recorded.action, digest: 'changed' },
    { ...recorded.action, output: { action: 'approve', reason: 'ok' } },
  ]) {
    const { step, j, mapping } = scenario(async (q) =>
      Object.hasOwn(q.format.properties, 'control') ? recorded.mapping : sample,
    )
    await step('map', { mode: 'live' })
    await step('approve', { mapping })
    await assert.rejects(step('attempt'))
    assert.equal(j.view().attempts.length, 0)
  }
})

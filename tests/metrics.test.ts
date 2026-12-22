import { test } from 'node:test'
import assert from 'node:assert/strict'
import { coverage, demoSnapshot, evaluate, parseSnapshot } from '../src/metrics.ts'
test('same observed rate gives different results for strict and inclusive clauses', () => {
  const a = demoSnapshot()
  const data = evaluate(a)
  assert.equal(data.length, 8)
  assert.deepEqual(
    data.map((i) => i.result),
    ['met', 'gap', 'gap', 'gap', 'met', 'gap', 'met', 'met'],
  )
  for (const pos of [1, 4, 5]) {
    assert.equal(data[pos].yes, 17)
    assert.equal(data[pos].total, 20)
  }
  a.observations[17].hardened = true
  assert.equal(evaluate(a)[1].result, 'met')
})
test('identical counts with different keys are flagged. Unreported assets stay in the denominator', () => {
  const data = demoSnapshot()
  data.observations[0].id = 'different'
  const r = evaluate(data)
  assert.deepEqual(r[0].no, ['A01', 'different'])
  assert.equal(r[1].result, 'gap')
  assert.equal(r[4].result, 'unknown')
  assert.equal(r[4].total, 20)
  assert.deepEqual(r[4].unknown, ['A01'])
})
test('empty input, null, duplicate, invalid dates and inconsistent count', () => {
  assert.equal(coverage('x', '', '', []).result, 'unknown')
  const x = demoSnapshot()
  x.software[0].supportedThrough = null
  assert.equal(evaluate(x)[5].result, 'gap')
  x.software[17].supportedThrough = x.asOf
  assert.equal(evaluate(x)[5].result, 'unknown')
  assert.throws(() => parseSnapshot({ ...x, inventory: [x.inventory[0], x.inventory[0]] }))
  assert.throws(() => parseSnapshot({ ...x, asOf: '2026-02-30' }))
  x.fileGateways[0].engineCount = 0
  assert.throws(() => parseSnapshot(x))
})
test('update intervals are inclusive and the two file gateway options work independently', () => {
  const x = demoSnapshot()
  x.observations[5].maxSignatureGapMinutes = 360
  x.ips[0].maxSignatureGapMinutes = 481
  const g = x.fileGateways[0]
  g.cdr = false
  const data = evaluate(x)
  assert.equal(data[2].result, 'met')
  assert.equal(data[6].result, 'gap')
  assert.equal(data[7].result, 'gap')
  g.engineCount = 5
  g.freshIndependentEngines6h = 5
  assert.equal(evaluate(x)[7].result, 'met')
  g.freshIndependentEngines6h = null
  assert.equal(evaluate(x)[7].result, 'unknown')
  g.sandbox = true
  assert.equal(evaluate(x)[7].result, 'met')
})
test('unreported media never establishes encryption', () => {
  const x = demoSnapshot()
  x.observations[10].encrypted = true
  assert.equal(evaluate(x)[3].result, 'unknown')
  x.observations[21].encrypted = true
  assert.equal(evaluate(x)[3].result, 'met')
})

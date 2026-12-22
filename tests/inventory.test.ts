import { test } from 'node:test'
import assert from 'node:assert/strict'
import { exampleInventory, reconcile, validationAge } from '../src/inventory.ts'
const good = exampleInventory(true)
const run = (a = good.inventory, b = good.management, d = good.reviewed) => reconcile(a, b, d)
test('equal counts even per type cannot conceal a substitution at a customer site', () => {
  const { management } = exampleInventory()
  const r = run(undefined, management)
  assert.deepEqual(r.counts[0], r.counts[1])
  assert.deepEqual(
    r.gaps.map((g) => [g.id, g.issue]),
    [
      ['A01', 'unseen'],
      ['A99', 'unlisted'],
    ],
  )
  assert.equal(r.statement, 'withheld')
  assert.equal(r.matched, 22)
  assert.ok(r.checks.every((c) => !c.reportable))
  assert.equal(r.checks[3].total, 20)
  assert.equal(r.checks[3].result, 'unknown')
})
test('fixing identity gives a narrow finding and does not erase independent gaps', () => {
  const r = run()
  assert.equal(r.statement, 'reconciled')
  assert.equal(r.certified, false)
  assert.deepEqual(
    r.checks.map((c) => [c.id, c.reportable]),
    [
      ['8.1', false],
      ['8.4', false],
      ['8.7', false],
      ['8.8', true],
    ],
  )
  assert.deepEqual(r.checks[1].no, ['A06'])
  assert.deepEqual(r.checks[2].unknown, ['A22'])
  assert.equal(run(undefined, undefined, '').statement, 'withheld')
  assert.equal(run(undefined, undefined, '2025-06-20').statement, 'withheld')
})
test('unknown assets block positive findings even with enough observed records', () => {
  const r = run(undefined, good.management.replace('A20', 'A90'))
  assert.equal(r.checks[3].result, 'met')
  assert.equal(r.checks[3].reportable, false)
  assert.deepEqual(r.checks[2].unresolved, [])
})
test('site and type differences exclude observations and software is not an endpoint', () => {
  const r = run(
    undefined,
    good.management
      .replace('customer-1', 'org')
      .replace('A02,laptop', 'A02,server')
      .replace('SW01', 'SW02'),
  )
  assert.deepEqual(
    r.gaps.map((e) => e.issue),
    ['site', 'type', 'unseen', 'unlisted'],
  )
  assert.deepEqual(r.checks[0].unknown, ['A01', 'A02'])
  assert.equal(r.checks[0].total, 20)
})
test('18 calendar months from validation, leap day, missing and future dates', () => {
  assert.equal(validationAge('2024-02-29', '2022-08-31'), 'met')
  assert.equal(validationAge('2024-03-01', '2022-08-31'), 'gap')
  assert.equal(validationAge('2026-12-21', ''), 'unknown')
  assert.throws(() => validationAge('2026-12-21', '2026-12-22'))
})
test('validate both sources, dates and tri-state input', () => {
  const { inventory: a, management: b } = good
  assert.throws(() => run(a.replace('A01', 'A02')))
  assert.throws(() => run(a.replace('A01', '=A01')))
  assert.throws(() => run(a.replace('2026-12-21', '2026-12-20')))
  assert.throws(() => run(a, b.replaceAll('2026-12-21', '2026-12-20')))
  assert.throws(() => run(a, b.replace('true', 'yes')))
  assert.throws(() => run(a, b.replace('360', '-4')))
  assert.throws(() => run(a.split('\n')[0]))
  assert.equal(
    run('\uFEFF' + a.replaceAll('\n', '\r\n'), b.replace('true', '')).checks[0].unknown[0],
    'A01',
  )
})

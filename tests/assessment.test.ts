import test from 'node:test'
import assert from 'node:assert/strict'
import {
  assessRole,
  assessAccess,
  assessLogs,
  inspect,
  response,
  demoRole,
  demoAccess,
  demoLogs,
  readAccess,
  readLogs,
} from '../src/assessment.ts'
import { ids, rules, keyFor, version, type Id, type Profile } from '../src/catalog.ts'
import { inference } from '../web/inference.ts'

const reference = (id: Id, p: Profile = 'general') =>
  rules(id, p).map(({ key, value, source }) => ({ key, value, source }))
test('known sources and canonical clauses resolve, independent of order', () => {
  assert.equal(inference.version, version)
  for (const id of ids)
    for (const p of ['general', 'bank'] as const) {
      const k = keyFor(id, p),
        expected = reference(id, p)
      assert(Object.hasOwn(inference.claims, k))
      assert.deepEqual(inspect(id, p, k, expected.reverse()).resolved, rules(id, p))
      assert.equal(inspect(id, p, k, expected.slice(1)).resolved, null)
      assert.equal(inspect(id, p, 'changed', expected).resolved, null)
      assert.equal(inspect(id, p, k, [...expected, expected[0]]).resolved, null)
    }
})
test('unknown actions, hidden properties and unsupported values fail closed', () => {
  for (const added of [
    null,
    undefined,
    { key: '__proto__', value: 'test', source: 'G' },
    { ...reference('1.1')[0], action: 'attest' },
    { key: 'owner', value: 'אוטומטי', source: 'H' },
  ])
    assert.equal(
      inspect('1.1', 'general', keyFor('1.1', 'general'), [...reference('1.1'), added]).matched,
      false,
    )
})
test('an invented deadline or a universal revocation rule is blocked', () => {
  const input = reference('7.4')
  const report = inspect('7.4', 'general', keyFor('7.4', 'general'), [
    ...input.map((x) => (x.key === 'entitlement' ? { ...x, value: 'ביטול כל ההרשאות' } : x)),
    { key: 'deadline', value: 'מיידי', source: 'H' },
  ])
  assert.deepEqual(
    report.issues.map((i) => i.key),
    ['entitlement', 'deadline'],
  )
  assert.equal(report.resolved, null)
})
test('both relaxing and tightening a minimum require review, even when the same question is used', () => {
  for (const p of ['general', 'bank'] as const) {
    const wrong = reference('10.4', p === 'bank' ? 'general' : 'bank')
    assert.equal(inspect('10.4', p, keyFor('10.4', p), wrong).issues[0].key, 'retention')
  }
})
test('a self declaration satisfies the example request only, attachment is not verification', () => {
  const r = assessRole(demoRole)
  assert.equal(response('yes', false, false, r), 'נענתה בהצהרה')
  assert.equal(response('yes', true, false, r), 'חסרה ראיה ללקוח')
  assert.equal(response('yes', true, true, r), 'ראיה ממתינה לבדיקה')
  assert(
    !assessRole({ ...demoRole, document: true, checked: ['שם מלא'] }).some(
      (f) => f.status === 'checked',
    ),
  )
})
test('access separates excess privilege, leaver and overdue reviews from missing evidence', () => {
  const f = assessAccess(demoAccess)
  assert.equal(f.filter((x) => x.status === 'gap').length, 3)
  assert.equal(f.filter((x) => x.status === 'unknown').length, 2)
  assert.equal(response('yes', false, false, f), 'סתירה לבירור')
  const missing = assessAccess({ ...demoAccess, people: demoAccess.people.slice(1) })
  assert(missing.some((x) => x.status === 'review'))
})
test('anniversary and leap day are inclusive and future or duplicate data is rejected', () => {
  const x = structuredClone(demoAccess)
  x.asOf = '2025-02-28'
  x.systems = x.systems.map((s) => ({ ...s, lastReview: '2024-02-29' }))
  assert(!assessAccess(x).some((i) => i.key === 'interval'))
  assert(assessAccess({ ...x, asOf: '2025-03-01' }).some((i) => i.key === 'interval'))
  assert.throws(() => readAccess({ ...x, asOf: '2024-02-28' }))
  assert.throws(() => readAccess({ ...x, asOf: '2024-02-30' }))
  assert.throws(() => readAccess({ ...x, accounts: [...x.accounts, x.accounts[0]] }))
  assert.throws(() => readAccess({ ...x, systems: [] }))
})
test('a single sample and even a long setting cannot establish all-source coverage', () => {
  assert(assessLogs(demoLogs, 'general').every((f) => f.status === 'checked'))
  assert(assessLogs(demoLogs, 'bank').some((f) => f.status === 'unknown'))
  const x = { ...demoLogs, months: Array(12).fill('unknown'), setting: 120, sampleAge: 12 }
  assert(assessLogs(x, 'bank').some((f) => f.key === 'retention' && f.status === 'unknown'))
  x.months.fill('full')
  x.months[8] = 'gap'
  assert(assessLogs(x, 'bank').some((f) => f.status === 'gap'))
  assert(!assessLogs(x, 'general').some((f) => f.status === 'gap'))
  assert(
    assessLogs({ ...x, fields: ['שעה'] }, 'general').some(
      (f) => f.key === 'fields' && f.status === 'gap',
    ),
  )
  assert.throws(() => readLogs({ ...x, months: ['full'] }))
  assert.throws(() => readLogs({ ...x, fields: ['fake'] }))
})
import { runCandidate, witness } from '../src/assessment.ts'
test('numeric counterexample distinguishes both directions and omits equal or unknown bounds', () => {
  assert.deepEqual(witness('12 חודשים לפחות', '6 חודשים לפחות'), {
    months: 9,
    referencePass: false,
    proposalPass: true,
  })
  assert.equal(witness('6 חודשים לפחות', '12 חודשים לפחות')!.referencePass, true)
  assert.equal(witness('6 חודשים לפחות', '6 חודשים לפחות'), null)
  assert.equal(witness('6 חודשים לפחות', 'תמיד'), null)
})
test('candidate gate denies access to inputs for invalid policy and evaluates the matching local policy', () => {
  const hash = keyFor('10.4', 'bank')
  const inputs = { logs: demoLogs, role: demoRole, access: demoAccess }
  const rejected = runCandidate('10.4', 'bank', hash, reference('10.4'), {
    ...inputs,
    get logs(): never {
      throw Error('data accessed')
    },
  })
  assert.equal(rejected.allowed, false)
  const valid = runCandidate('10.4', 'bank', hash, reference('10.4', 'bank'), inputs)
  assert(valid.allowed && valid.findings.some((x) => x.key === 'retention' && x.status === 'unknown'))
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { Analysis, buildItems } from '../src/batch.ts'
import {
  hash,
  material,
  model,
  parsePlan,
  promptHash,
  validateControls,
  type Control,
  type Plan,
} from '../src/planner.ts'
const base: Control = {
  sheet: 'A',
  id: '22',
  row: 7,
  section: 'ענן',
  topic: 'נתונים',
  risk: '1',
  level: '2',
  question: 'מי מאשר מחיקה?',
  notes: '',
  depth: 'אישור מנהל',
  evidence: 'נוהל',
  review: 'תיעוד',
}
const plan: Plan = {
  method: 'documents',
  title: 'בחינת אישורי מחיקה',
  steps: ['בדקו את הנוהל', 'השוו לאישור החתום'],
  evidence: 'אישור חתום',
  criterion: 'נמצאה חתימה',
  review: 'מי מוסמך לחתום?',
}
const engine = {
  info: async () => ({ model, digest: 'test' }),
  predict: async (c: Control) => ({
    model,
    digest: 'test',
    plan,
    promptHash,
    inputHash: hash(material(c)),
    durationMs: 10,
    inputTokens: 3,
    outputTokens: 4,
    created: 'test',
  }),
}
async function finish(batch: Analysis) {
  for (let n = 0; n < 100 && batch.view().status === 'running'; n++) await delay(10)
  await delay(20)
  assert.notEqual(batch.view().status, 'running')
}
const temp = () => mkdtemp(join(tmpdir(), 'controlpilot-test-'))
test('input is projected explicitly, never sending the row identifier or supplier answer', () => {
  const [source] = validateControls([{ ...base, answer: 'sensitive', op: 'approve' }])
  assert.deepEqual(Object.keys(material(source)), [
    'scope',
    'topic',
    'risk',
    'level',
    'question',
    'notes',
    'depth',
    'evidence',
    'reviewerGuidance',
  ])
  assert.ok(!JSON.stringify(source).includes('sensitive'))
})
test('one sheet-row pair cannot replace another. Equal numbers may describe distinct controls', () => {
  assert.throws(() => buildItems([base, base]))
  const items = buildItems([base, { ...base, sheet: 'B' }, { ...base, row: 8, depth: 'שני מנהלים' }])
  assert.equal(items[0].key, items[1].key)
  assert.notEqual(items[0].key, items[2].key)
})
test('model cannot introduce executable actions, verdicts or unknown classification', () => {
  assert.throws(() => parsePlan({ ...plan, command: 'approve' }))
  assert.throws(() => parsePlan({ ...plan, compliant: true }))
  assert.throws(() => parsePlan({ ...plan, method: 'approved' }))
  assert.throws(() => parsePlan({ ...plan, steps: ['בדיקה'] }))
  assert.throws(() => parsePlan({ ...plan, title: 'english-only' }))
})
test('identical input is inferred once and linked back to each row, including after a restart', async () => {
  const dir = await temp()
  let count = 0
  const a = new Analysis(dir, {
    ...engine,
    predict: async (c) => {
      count++
      return engine.predict(c)
    },
  })
  await a.start([base, { ...base, row: 8 }, { ...base, sheet: 'B', depth: 'אחר' }])
  await finish(a)
  assert.equal(count, 2)
  const b = new Analysis(dir, engine)
  await b.restore()
  assert.equal(b.view().items.filter((x) => x.result).length, 3)
  assert.equal(b.view().status, 'finished')
})
test('invalid inference never becomes an invented plan. Resume only retries the failed input', async () => {
  const dir = await temp()
  let count = 0
  const a = new Analysis(dir, {
    ...engine,
    predict: async (c) => {
      count++
      if (c.row === 8) throw Error('invalid output')
      return engine.predict(c)
    },
  })
  await a.start([base, { ...base, row: 8, question: 'שאלה אחרת' }])
  await finish(a)
  assert.equal(count, 4)
  assert.equal(a.view().status, 'paused')
  assert.ok(!a.view().items[1].result)
  const b = new Analysis(dir, {
    ...engine,
    predict: async (c) => {
      assert.equal(c.row, 8)
      return engine.predict(c)
    },
  })
  await b.restore()
  await b.start()
  await finish(b)
  assert.equal(b.view().status, 'finished')
})
test('interrupting a row leaves it pending and able to resume', async () => {
  const a = new Analysis(await temp(), {
    ...engine,
    predict: async (c) => {
      await delay(50)
      return engine.predict(c)
    },
  })
  await a.start([base])
  a.pause()
  await finish(a)
  assert.equal(a.view().status, 'paused')
  assert.equal(a.view().items[0].result, undefined)
  await a.start()
  await finish(a)
  assert.equal(a.view().status, 'finished')
})

import { compareText } from '../src/review.ts'
test('literal quality review surfaces additions and missing numbers; it never rewrites a plan', () => {
  const diff = compareText(
    { ...base, depth: '1. פעם ב־14 ימים' },
    { ...plan, criterion: 'בדיקה לפי ABC בכל 20 ימים' },
  )
  assert.deepEqual(diff.added, ['ABC', '20'])
  assert.deepEqual(diff.omitted, ['14'])
})

test('concurrent inference keeps out-of-order replies linked to the right source', async () => {
  const old = process.env.PLANNER_SLOTS
  try {
    process.env.PLANNER_SLOTS = '3'
    const dir = await temp()
    const a = new Analysis(dir, {
      ...engine,
      predict: async (c) => {
        await delay((12 - c.row) * 12)
        return engine.predict(c)
      },
    })
    await a.start([7, 8, 9, 10, 11].map((row) => ({ ...base, row, depth: String(row) })))
    await finish(a)
    const restored = new Analysis(dir, engine)
    await restored.restore()
    assert.equal(restored.view().items.length, 5)
    for (const i of restored.view().items) assert.equal(i.result?.inputHash, hash(material(i.source)))
  } finally {
    if (old === undefined) delete process.env.PLANNER_SLOTS
    else process.env.PLANNER_SLOTS = old
  }
})

import { withComparison } from '../src/comparison.ts'
test('comparison follows identical inputs only and preserves primary results', async () => {
  const a = new Analysis(await temp(), engine)
  await a.start([base, {...base, row: 8, depth: 'חובה לאשר מראש'}, {...base, row: 9}])
  await finish(a)
  const report = a.view()
  const prediction = { ...report.items[0].result!, model: 'second', digest: 'different' }
  const paired = withComparison(report, [prediction])
  assert.deepEqual(paired.items.map(i => !!i.comparison), [true, false, true])
  assert.equal(report.items[0].comparison, undefined)
  assert.equal(paired.items[0].result, report.items[0].result)
  for (const other of [{...prediction, promptHash:'changed'}, report.items[0].result!])
    assert(!withComparison(report, [other]).items.some(i => i.comparison))
  assert.throws(() => withComparison(report, [{...prediction, plan: {...plan, steps: []}}]))
})

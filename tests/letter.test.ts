import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkChoices, sampleBlocks, validateBlocks } from '../src/letter.ts'
import { roleFields } from '../src/assessment.ts'
import { samples } from '../web/letter-samples.ts'
import { hash } from '../src/planner.ts'
import { pdfLines, plainText } from '../web/read-letter.ts'

const { blocks, result } = samples.partial
const choices = result.choices
test('sample replays use the original nine fields and exact input fingerprints', () => {
  for (const id of ['partial', 'full', 'ambiguous'] as const) {
    const s = samples[id]
    assert.deepEqual(sampleBlocks(id), s.blocks)
    assert.equal(hash(validateBlocks(s.blocks)), s.result.inputHash)
    const rows = checkChoices(s.blocks, s.result.choices)
    assert.deepEqual(
      rows.map((r) => r.label),
      roleFields,
    )
    for (const r of rows) if (r.evidence) assert.deepEqual(r.evidence, s.blocks[r.line - 1])
  }
})
test('extra text, extra requirements, a verdict and omitted requirements are blocked', () => {
  const { authority, ...omitted } = choices
  for (const invalid of [
    omitted,
    { ...choices, certification: authority },
    { ...choices, approved: true },
    { ...choices, name: { ...choices.name, quote: 'מילים בדויות' } },
  ])
    assert.throws(() => checkChoices(blocks, invalid))
})
test('out of range, zero and contradictory citations cannot appear as evidence', () => {
  for (const line of [0, 0.5, -1, blocks.length + 1, '2'])
    assert.throws(() => checkChoices(blocks, { ...choices, name: { line, status: 'found' } }))
  assert.throws(() => checkChoices(blocks, { ...choices, name: { line: 1, status: 'missing' } }))
})
test('the model cannot authenticate signatures, validity or a blank template', () => {
  const r = checkChoices(blocks, {
    ...choices,
    signature: { line: 7, status: 'found' },
    validity: { line: 2, status: 'found' },
  })
  assert.equal(r[7].status, 'unclear')
  assert.equal(r[8].status, 'unclear')
  const blank = structuredClone(blocks)
  blank[1].text = 'שם מלא ________'
  const result = checkChoices(blank, { ...choices, name: { line: 2, status: 'found' } })
  assert.equal(result[0].status, 'unclear')
})
test('documents are bounded and source order is preserved', () => {
  assert.deepEqual(
    plainText('א\r\n\r\nב').map((b) => b.position),
    [1, 3],
  )
  for (const invalid of [
    [],
    [blocks[0], blocks[0]],
    blocks.slice().reverse(),
    [{ ...blocks[0], text: 'x'.repeat(6501) }],
  ])
    assert.throws(() => validateBlocks(invalid))
})
test('Hebrew PDF runs are read from right to left without flipping letters', () => {
  const pieces = ['לוי', ' ', 'יעל', '', 'תוקף'].map((str, i) => ({
    str,
    dir: str.trim() ? 'rtl' : 'ltr',
    transform: [0, 0, 0, 0, i * 10, i < 3 ? 1 : 20],
    hasEOL: !str,
  }))
  assert.deepEqual(pdfLines(pieces), ['יעל לוי', 'תוקף'])
})

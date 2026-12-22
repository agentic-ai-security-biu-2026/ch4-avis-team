// Compare selected report positions, one-based. Never edit the primary run.
import { readFile, writeFile, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { infer, modelInfo, promptHash, hash, material, parsePlan } from './src/planner.ts'

const dir = process.env.PLANNER_DIR || '.local'
const { items } = JSON.parse(await readFile(join(dir, 'analysis.json'), 'utf8'))
const indices = process.argv.slice(2).map(Number)
if (!indices.length || indices.some(n => !Number.isInteger(n) || !items[n-1]?.result))
  throw Error('Choose one or more completed report positions (starting at 1)')
const info = await modelInfo()
const file = join(dir, 'comparison.json')
let results = []
try {
  results = JSON.parse(await readFile(file, 'utf8'))
} catch (e) {
  if (e.code !== 'ENOENT') throw e
}
if (!Array.isArray(results) || results.some(r => r.digest !== info.digest || r.promptHash !== promptHash))
  throw Error('Different comparison model or prompt. Use a separate directory.')
for (const n of indices) {
  const {source, result, key} = items[n-1]
  if (key !== hash(material(source)) || key !== result.inputHash || result.promptHash !== promptHash)
    throw Error('Source or prompt changed')
  if (info.digest === result.digest) throw Error('Choose another model')
  const existing = results.find(r => r.inputHash === key)
  if (existing) { parsePlan(existing.plan); continue }
  for (let attempt = 0; attempt < 3; attempt++) {
    let prediction
    try {
      prediction = await infer(source, info, attempt)
    } catch (e) {
      if (attempt === 2 || e instanceof TypeError || String(e).includes('Model HTTP')) throw e
      console.warn('Retry', n, e.message)
      continue
    }
    results.push(prediction)
    await writeFile(file + '.tmp', JSON.stringify(results), {mode:0o600})
    await rename(file + '.tmp', file)
    console.log(n, prediction.durationMs, prediction.plan.method, prediction.plan.criterion)
    break
  }
}

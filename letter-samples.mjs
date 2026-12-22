import { reviewLetter } from './src/letter-model.ts'
import { sampleBlocks, checkChoices } from './src/letter.ts'
import { writeFile } from 'node:fs/promises'
const samples = process.argv.includes('--add-third')
  ? { ...(await import('./web/letter-samples.ts')).samples }
  : {}
for (const id of ['full', 'partial', 'ambiguous']) {
  if (samples[id]) continue
  const blocks = sampleBlocks(id)
  const result = await reviewLetter(blocks)
  samples[id] = { blocks, result }
  console.table(
    checkChoices(blocks, result.choices).map(({ key, line, status, modelStatus }) => ({
      key,
      line,
      status,
      modelStatus,
    })),
  )
}
await writeFile(
  'web/letter-samples.ts',
  '// Local model output for synthetic letters only.\nexport const samples = ' +
    JSON.stringify(samples, null, 2) +
    '\n',
)

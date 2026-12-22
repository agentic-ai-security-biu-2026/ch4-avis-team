import type { Report } from './batch.ts'
import { parsePlan, type Prediction } from './planner.ts'

// Stable hashes allow comparison even after the user reorders the spreadsheet.
export function withComparison(report: Report, other: Prediction[]): Report {
  const byInput = new Map(other.map((p) => [p.inputHash, p]))
  return {
    ...report,
    items: report.items.map((i) => {
      const p = byInput.get(i.key)
      if (!i.result || !p || p.promptHash !== i.result.promptHash || p.digest === i.result.digest)
        return i
      parsePlan(p.plan)
      return { ...i, comparison: p }
    }),
  }
}

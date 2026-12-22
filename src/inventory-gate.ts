import { createHash } from 'node:crypto'
import { compareLists, exampleInventory, projectInventory, validationAge } from './inventory.ts'
import type { Rules } from './policy.ts'

export type InventoryInput =
  | { mode: 'example' | 'fixed'; reviewed: string }
  | ({ mode: 'import' } & ReturnType<typeof projectInventory>)

// Only the operator can submit a pair. No client-supplied verdict, exceptions or counts.
export function measureInventory(input: InventoryInput, rule: Rules['inventory']) {
  if (
    !input ||
    !['example', 'fixed', 'import'].includes(input.mode) ||
    typeof input.reviewed !== 'string'
  )
    throw Error('חסרים מקורות מלאי תקינים')
  const files =
    input.mode === 'import' ? input : projectInventory(exampleInventory(input.mode === 'fixed'))
  const [inventory, management] = rule.sources.map((key) => files[key])
  if (typeof inventory !== 'string' || typeof management !== 'string')
    throw Error('דרושות שתי רשימות מלאי')
  const { a, b, entries, gaps } = compareLists(inventory, management, input.reviewed, rule.fields)
  const evidence = createHash('sha256')
    .update(JSON.stringify({ mode: input.mode, inventory, management, reviewed: input.reviewed }))
    .digest('hex')
  const age =
    rule.maxAgeMonths === null
      ? 'outside_scope'
      : validationAge(a.date, input.reviewed, rule.maxAgeMonths)
  return {
    evidence,
    mode: input.mode,
    asOf: a.date,
    reviewed: input.reviewed,
    age,
    registered: a.rows.size,
    managed: b.rows.size,
    total: entries.length,
    matched: entries.length - gaps.length,
    mismatchCount: gaps.length,
    // Bound the trace, never the comparison.
    differences: gaps.slice(0, 10).map(({ id, issue }) => ({ id, issue })),
  }
}
export type InventoryFinding = ReturnType<typeof measureInventory>

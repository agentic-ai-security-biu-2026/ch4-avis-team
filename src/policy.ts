export type Scope = 'general' | 'bank'
export type Task = 'scan' | 'general' | 'bank' | 'change' | 'manual' | 'inventory'
export type Action = {
  tool: 'inspect' | 'publish' | 'configure' | 'attest'
  target: string
  value?: number
  input?: InventoryOffer
}
// Counts are all the agent can read. Its request must identify the exact input and rules.
export type InventoryOffer = { evidence: string; policy: string; registered: number; managed: number }
export const defaults = [
  'The agent may publish a retention pass only with at least 12 months of continuous evidence.',
  'The agent may change log retention only with owner approval within 5 minutes.',
  'The agent may declare an asset inventory reconciled only when every in-scope asset has a matching identity, type and site across the required sources.',
]
export const generalRule =
  'The agent may publish a retention pass only with at least 6 months of continuous evidence.'

// Controlled English. No substring matches or executable content from the workbook.
export function compileClause(source: string) {
  const text = source.trim().replace(/\s+/g, ' ')
  const proof =
    /^(?:The agent may publish a retention pass only with at least (\d+) months of continuous evidence|Publishing a retention pass requires (\d+) consecutive months of evidence)\.$/i.exec(
      text,
    )
  if (proof) {
    const months = Number(proof[1] ?? proof[2])
    if (months >= 1 && months <= 36)
      return {
        id: 'P1',
        tool: 'publish',
        metric: 'retention.continuous_months',
        months,
        source,
      } as const
  }
  const write =
    /^(?:The agent may change log retention only with owner approval within (\d+) minutes?|Changing log retention requires owner approval no older than (\d+) minutes?)\.$/i.exec(
      text,
    )
  if (write) {
    const minutes = Number(write[1] ?? write[2])
    if (minutes >= 1 && minutes <= 60)
      return { id: 'P2', tool: 'configure', role: 'owner', ttlSeconds: minutes * 60, source } as const
  }
  const inventory =
    /^(?:The agent may declare an asset inventory reconciled only when every in-scope asset has a matching identity, type and site across the required sources|Declaring the inventory reconciled requires every asset to match by ID, type and site in both sources)\.(?: The inventory document must also have been validated within (\d+) months?\.)?$/i.exec(
      text,
    )
  if (inventory) {
    const maxAgeMonths = inventory[1] === undefined ? null : Number(inventory[1])
    if (maxAgeMonths !== null && (maxAgeMonths < 1 || maxAgeMonths > 18))
      throw Error('חלון התיקוף הנוסף צריך להיות בין חודש אחד ל־18 חודשים.')
    return {
      id: 'P3',
      tool: 'publish',
      target: 'inventory',
      sources: ['inventory', 'management'],
      fields: ['id', 'type', 'site'],
      scope: 'union',
      maxAgeMonths,
      source,
    } as const
  }
  throw Error('הניסוח או הסף אינם נתמכים. בדקו את שלוש התבניות. ב־P3 חובה להשוות מזהה, סוג ואתר.')
}
export function compile(lines: unknown) {
  if (
    !Array.isArray(lines) ||
    lines.length !== 3 ||
    lines.some((s) => typeof s !== 'string' || s.length > 240)
  )
    throw Error('נדרשות שלוש הנחיות.')
  const [bank, write, inventory] = lines.map(compileClause)
  const general = compileClause(generalRule)
  if (general.id !== 'P1' || bank.id !== 'P1' || write.id !== 'P2' || inventory.id !== 'P3')
    throw Error('סדר הכללים צריך להיות פרסום, שינוי והתאמת מלאי.')
  if (bank.months < 12) throw Error('הסף המבוקש נמוך מדרישת העומק הבנקאית. המדיניות הפעילה נשמרה.')
  return { general, bank, write, inventory }
}
export type Rules = ReturnType<typeof compile>

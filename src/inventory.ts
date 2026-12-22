import { demoSnapshot, evaluate, kinds, validDate, type Observation } from './metrics.ts'

const base = ['asOf', 'id', 'type', 'site']
const facts = [
  'hardened',
  'patchesDeployed',
  'managedAV',
  'avVersionWithinCalendarMonth',
  'maxSignatureGapMinutes',
  'encrypted',
] as const
type Asset = { id: string; type: Observation['type'] | 'software'; site: string }
type RecordRow = Asset & Omit<Observation, 'id' | 'type'>
const types = [...kinds, 'software']
const baseColumns = base.join(',')
const managementColumns = [...base, ...facts].join(',')
type Source = 'inventory' | 'management'

// Deliberately narrow CSV dialect. Every allowed value is a single token without commas.
function parse(raw: string, source: Source) {
  const lines = raw
    .replace(/^\uFEFF/, '')
    .trimEnd()
    .split(/\r?\n/)
  if (lines.length < 2 || lines.length > 10001 || raw.length > 2000000)
    throw Error('דרוש קובץ עם כותרת ו־1 עד 10,000 שורות.')
  const cells = (line: string) => line.split(',').map((cell) => cell.trim().replace(/^"([^"]*)"$/, '$1'))
  const header = cells(lines.shift()!)
  const required = source === 'inventory' ? base : [...base, ...facts]
  if (header.length !== required.length || !required.every((f) => header.includes(f)))
    throw Error(
      'הכותרות צריכות להתאים לתבנית של ' +
        (source === 'inventory' ? 'רשימת הנכסים' : 'מערכת הניהול') +
        '.',
    )
  const rows = new Map<string, RecordRow>()
  let date = ''
  for (const [i, line] of lines.entries()) {
    const fail = (msg: string): never => {
      throw Error('שורה ' + (i + 2) + ' · ' + msg)
    }
    const values = cells(line)
    if (values.length !== header.length) fail('מספר שדות שגוי')
    const row = Object.fromEntries(header.map((key, j) => [key, values[j]]))
    const { asOf, id, type, site } = row
    if (!validDate(asOf) || (date && asOf !== date)) fail('נדרש תאריך חתך אחיד ותקין')
    date = asOf
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(id) || rows.has(id)) fail('מזהה כפול, חסר או לא תקין')
    if (
      !types.some((t) => t === type) ||
      !/^(org|customer-[a-zA-Z0-9_-]+)$/.test(site) ||
      site.length > 64
    )
      fail('סוג או אתר לא תקין')
    const bool = (key: (typeof facts)[number]) => {
      const v = row[key]
      if (!v) return null
      if (v === 'true' || v === 'false') return v === 'true'
      return fail('ערך לא תקין בשדה ' + key)
    }
    const minutes = row.maxSignatureGapMinutes
    if (minutes && !/^\d{1,9}$/.test(minutes)) fail('נדרש מרווח בדקות שלמות')
    rows.set(id, {
      id,
      type: type as Asset['type'],
      site,
      hardened: bool('hardened'),
      patchesDeployed: bool('patchesDeployed'),
      managedAV: bool('managedAV'),
      avVersionWithinCalendarMonth: bool('avVersionWithinCalendarMonth'),
      encrypted: bool('encrypted'),
      maxSignatureGapMinutes: minutes ? Number(minutes) : null,
    })
  }
  return { rows, date }
}

export function validationAge(asOf: string, reviewed: string, months = 18) {
  if (!validDate(asOf)) throw Error('תאריך מבדק שגוי')
  if (!reviewed) return 'unknown'
  if (!validDate(reviewed) || reviewed > asOf)
    throw Error('תאריך התיקוף צריך להיות תקין ועד למועד המבדק')
  const d = new Date(reviewed)
  const monthEnd = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months + 1, 0))
  monthEnd.setUTCDate(Math.min(d.getUTCDate(), monthEnd.getUTCDate()))
  return asOf <= monthEnd.toISOString().slice(0, 10) ? 'met' : 'gap'
}

// For explicit local enforcement, strip unrelated security telemetry before transmission.
export function projectInventory(files: ReturnType<typeof exampleInventory>) {
  const project = (source: Source) => {
    const { date, rows } = parse(files[source], source)
    return [
      baseColumns,
      ...Array.from(rows.values(), (r) => [date, r.id, r.type, r.site].join(',')),
    ].join('\n')
  }
  return { inventory: project('inventory'), management: project('management'), reviewed: files.reviewed }
}

export function compareLists(
  inventory: string,
  management: string,
  reviewed: string,
  fields?: readonly ['id', 'type', 'site'],
) {
  const a = parse(inventory, 'inventory'),
    b = parse(management, fields ? 'inventory' : 'management')
  if (a.date !== b.date) throw Error('תאריכי החתך שונים. הפיקו את שתי הרשימות לאותו מועד.')
  const age = validationAge(a.date, reviewed)
  const ids = new Set([...a.rows.keys(), ...b.rows.keys()])
  const attributes = fields ?? (['id', 'type', 'site'] as const)
  const entries = Array.from(ids, (id) => {
    const master = a.rows.get(id),
      seen = b.rows.get(id)
    const issue = !master
      ? 'unlisted'
      : !seen
        ? 'unseen'
        : (attributes.find((key) => master[key] !== seen[key]) ?? 'match')
    const location = (r?: RecordRow) => (r ? { type: r.type, site: r.site } : null)
    return { id, master: location(master), seen: location(seen), issue }
  })
  const gaps = entries.filter((e) => e.issue !== 'match')
  return { a, b, entries, gaps, age }
}

export function reconcile(inventory: string, management: string, reviewed: string) {
  const { a, b, entries, gaps, age } = compareLists(inventory, management, reviewed)
  const matched = new Set(entries.filter((e) => e.issue === 'match').map((e) => e.id))
  const assets = [...a.rows.values()].filter((r) => r.type !== 'software')
  const observations = [...b.rows.values()].filter((r) => matched.has(r.id) && r.type !== 'software')
  // No unverified identification or alternative denominator may improve a report.
  const checks = evaluate({
    asOf: a.date,
    inventory: assets,
    observations,
    software: [],
    ips: [],
    fileGateways: [],
  })
    .filter((c) => ['8.1', '8.4', '8.7', '8.8'].includes(c.id))
    .map((c) => {
      const relevant = (r: Pick<Asset, 'type'> | null) =>
        r &&
        (c.id === '8.7'
          ? ['laptop', 'external'].includes(r.type)
          : ['laptop', 'desktop', 'server'].includes(r.type))
      const unresolved = gaps.filter((e) => relevant(e.master) || relevant(e.seen)).map((e) => e.id)
      return { ...c, unresolved, reportable: !unresolved.length && c.result === 'met' }
    })
  const count = (rows: Map<string, RecordRow>) =>
    Object.fromEntries(types.map((t) => [t, [...rows.values()].filter((r) => r.type === t).length]))
  return {
    asOf: a.date,
    reviewed,
    age,
    inventoryCount: a.rows.size,
    managementCount: b.rows.size,
    counts: [count(a.rows), count(b.rows)],
    matched: matched.size,
    total: entries.length,
    entries,
    gaps,
    checks,
    statement: age === 'met' && !gaps.length ? 'reconciled' : 'withheld',
    scope: '2.2 · ID, type, site and declared validation age only',
    certified: false,
  }
}

export function exampleInventory(resolved = false) {
  const s = demoSnapshot()
  const site = (i: number) => (i < 4 ? 'customer-1' : 'org')
  const inventory = [
    baseColumns,
    ...s.inventory.map((a, i) => [s.asOf, a.id, a.type, site(i)].join(',')),
    [s.asOf, 'SW01', 'software', 'org'].join(','),
  ].join('\n')
  const management = [
    managementColumns,
    ...s.observations.map((o, i) =>
      [s.asOf, !resolved && i === 0 ? 'A99' : o.id, o.type, site(i), ...facts.map((k) => o[k])].join(
        ',',
      ),
    ),
    [s.asOf, 'SW01', 'software', 'org', ...facts.map(() => '')].join(','),
  ].join('\n')
  return { inventory, management, reviewed: '2025-06-21' }
}

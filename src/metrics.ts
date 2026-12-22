// Read-only evaluation of individual supplier-questionnaire conditions.
// null is unknown. A recorded gap is distinct from incomplete evidence.
type Flag = boolean | null
export const kinds = ['laptop', 'desktop', 'server', 'external'] as const
type Asset = { id: string; type: (typeof kinds)[number] }
export type Observation = Asset & {
  hardened: Flag
  patchesDeployed: Flag
  managedAV: Flag
  avVersionWithinCalendarMonth: Flag
  maxSignatureGapMinutes: number | null
  encrypted: Flag
}
export type Snapshot = {
  asOf: string
  inventory: Asset[]
  observations: Observation[]
  software: { id: string; supportedThrough: string | null }[]
  ips: { id: string; enabled: Flag; maxSignatureGapMinutes: number | null }[]
  fileGateways: {
    id: string
    engineCount: number | null
    freshIndependentEngines6h: number | null
    cdr: Flag
    sandbox: Flag
  }[]
}
export function validDate(s: string) {
  return (
    typeof s === 'string' &&
    /^20\d\d-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
  )
}
const flag = (x: unknown) => x === null || typeof x === 'boolean'
const quantity = (x: number | null) => x === null || (Number.isSafeInteger(x) && x >= 0)
function validList(a: { id: string }[]) {
  return (
    Array.isArray(a) &&
    a.length <= 10000 &&
    a.every((x) => x && typeof x.id === 'string' && /^[a-zA-Z0-9._-]{1,64}$/.test(x.id)) &&
    new Set(a.map((x) => x.id)).size === a.length
  )
}
export function parseSnapshot(raw: unknown): Snapshot {
  const s = raw as Snapshot
  if (
    !s ||
    !validDate(s.asOf) ||
    ![s.inventory, s.observations, s.software, s.ips, s.fileGateways].every(validList) ||
    ![...s.inventory, ...s.observations].every((x) => kinds.includes(x.type)) ||
    !s.observations.every(
      (x) =>
        [x.hardened, x.patchesDeployed, x.managedAV, x.avVersionWithinCalendarMonth, x.encrypted].every(
          flag,
        ) && quantity(x.maxSignatureGapMinutes),
    ) ||
    !s.software.every((x) => x.supportedThrough === null || validDate(x.supportedThrough)) ||
    !s.ips.every((x) => flag(x.enabled) && quantity(x.maxSignatureGapMinutes)) ||
    !s.fileGateways.every(
      (x) =>
        quantity(x.engineCount) &&
        quantity(x.freshIndependentEngines6h) &&
        (x.engineCount === null ||
          x.freshIndependentEngines6h === null ||
          x.freshIndependentEngines6h <= x.engineCount) &&
        flag(x.cdr) &&
        flag(x.sandbox),
    )
  )
    throw Error('בדקו מול התבנית את התאריכים, השדות והמזהים הייחודיים. ערך לא ידוע מסומן null.')
  return s
}
type Pair = [string, Flag]
const all = (...v: Flag[]): Flag => (v.includes(false) ? false : v.includes(null) ? null : true)
const any = (...v: Flag[]): Flag => (v.includes(true) ? true : v.includes(null) ? null : false)
export function coverage(
  id: string,
  label: string,
  rule: string,
  pairs: Pair[],
  min = 100,
  strict = false,
) {
  const total = pairs.length,
    yes = pairs.filter((p) => p[1] === true).length
  const unknown = pairs.filter((p) => p[1] === null).map((p) => p[0]),
    no = pairs.filter((p) => p[1] === false).map((p) => p[0])
  const enough = (k: number) => (strict ? 100 * k > min * total : 100 * k >= min * total)
  const result: 'met' | 'gap' | 'unknown' = !total
    ? 'unknown'
    : enough(yes)
      ? 'met'
      : enough(yes + unknown.length)
        ? 'unknown'
        : 'gap'
  return { id, label, rule, total, yes, no, unknown, result }
}
export function evaluate(raw: unknown) {
  const s = parseSnapshot(raw)
  const byID = new Map(s.observations.map((r) => [r.id, r]))
  const master = new Map(s.inventory.map((r) => [r.id, r]))
  const assets = s.inventory.filter((i) => i.type !== 'external')
  const same = (a: Asset) => {
    const o = byID.get(a.id)
    return o && o.type === a.type ? o : undefined
  }
  function match(list: Asset[], check: (o: Observation) => Flag): Pair[] {
    return list.map((a) => {
      const o = same(a)
      return [a.id, o ? check(o) : null]
    })
  }
  const union = [...new Set([...master.keys(), ...byID.keys()])]
  return [
    coverage(
      '2.2',
      'התאמה בין שני מקורות מלאי',
      'אותם מזהים וסוגים בשני הכיוונים',
      union.map((id) => [id, master.has(id) && !!same(master.get(id)!)]),
    ),
    coverage(
      '8.1',
      'החלת פרופיל הקשחה',
      'מעל 85% מהתחנות והשרתים',
      match(assets, (o) => o.hardened),
      85,
      true,
    ),
    coverage(
      '8.4',
      'הגנת קצה מנוהלת',
      'כל התחנות והשרתים · גרסה בטווח חודש קלנדרי · מרווח משיכת חתימות עד 360 דקות',
      match(assets, (o) =>
        all(
          o.managedAV,
          o.avVersionWithinCalendarMonth,
          o.maxSignatureGapMinutes === null ? null : o.maxSignatureGapMinutes <= 360,
        ),
      ),
    ),
    coverage(
      '8.7',
      'הצפנת ניידים ומדיה',
      'כל הניידים בהצפנת דיסק מלאה וכל התקני האחסון החיצוניים מוצפנים',
      match(
        s.inventory.filter((a) => a.type === 'laptop' || a.type === 'external'),
        (o) => o.encrypted,
      ),
    ),
    coverage(
      '8.8',
      'פריסת עדכונים',
      'לפחות 85% מיעדי ההפצה שבדוגמה',
      match(assets, (o) => o.patchesDeployed),
      85,
    ),
    coverage(
      '8.9',
      'גרסאות בתמיכת יצרן',
      'מעל 85% מרשומות התוכנה בתמיכה בתאריך החתך',
      s.software.map((x) => [x.id, x.supportedThrough === null ? null : x.supportedThrough >= s.asOf]),
      85,
      true,
    ),
    coverage(
      '9.1',
      'עדכון חתימות IPS',
      'מערכת פעילה · עד 480 דקות בין עדכוני חתימות',
      s.ips.map((x) => [
        x.id,
        all(x.enabled, x.maxSignatureGapMinutes === null ? null : x.maxSignatureGapMinutes <= 480),
      ]),
    ),
    coverage(
      '9.3',
      'חלופות לבקרת קבצים',
      '5 מנועים עצמאיים עדכניים עד 6 שעות או לפחות 2 מנועים עם CDR או Sandbox',
      s.fileGateways.map((x) => [
        x.id,
        any(
          x.freshIndependentEngines6h === null ? null : x.freshIndependentEngines6h >= 5,
          all(x.engineCount === null ? null : x.engineCount >= 2, any(x.cdr, x.sandbox)),
        ),
      ]),
    ),
  ]
}
export function demoSnapshot(): Snapshot {
  const inventory: Asset[] = Array.from({ length: 22 }, (_, i) => ({
    id: 'A' + String(i + 1).padStart(2, '0'),
    type: i < 12 ? 'laptop' : i < 17 ? 'desktop' : i < 20 ? 'server' : 'external',
  }))
  const observations = inventory.map((a, i) => ({
    ...a,
    hardened: i < 17,
    patchesDeployed: i < 17,
    managedAV: true,
    avVersionWithinCalendarMonth: true,
    maxSignatureGapMinutes: i === 5 ? 361 : 360,
    encrypted: i === 10 ? false : i === 21 ? null : true,
  }))
  return {
    asOf: '2026-12-21',
    inventory,
    observations,
    software: Array.from({ length: 20 }, (_, i) => ({
      id: 'SW' + String(1 + i),
      supportedThrough: i < 17 ? '2027-10-01' : '2026-05-01',
    })),
    ips: [{ id: 'IPS-1', enabled: true, maxSignatureGapMinutes: 480 }],
    fileGateways: [
      { id: 'FW-1', engineCount: 2, freshIndependentEngines6h: 1, cdr: true, sandbox: false },
    ],
  }
}

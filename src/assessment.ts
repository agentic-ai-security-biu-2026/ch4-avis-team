import { columns, keyFor, rules, terms, type Claim, type Id, type Profile } from './catalog.ts'

export type Issue = { key: string; reason: string; proposed?: string; expected?: string }
// Never execute a candidate. A match resolves to the local, versioned reference, not the input.
export function inspect(id: Id, profile: Profile, hash: string, input: unknown) {
  const issues: Issue[] = []
  const reference = rules(id, profile)
  if (hash !== keyFor(id, profile))
    issues.push({ key: 'source', reason: 'נוסח המקור השתנה. נדרשת בדיקת המיפוי מחדש.' })
  const seen = new Set<string>()
  if (!Array.isArray(input) || input.length > 80)
    issues.push({ key: 'schema', reason: 'מבנה ההצעה אינו נתמך' })
  else
    for (const proposal of input) {
      if (
        !proposal ||
        typeof proposal !== 'object' ||
        Object.keys(proposal).sort().join() !== 'key,source,value' ||
        typeof proposal.key !== 'string' ||
        !Object.hasOwn(terms, proposal.key) ||
        typeof proposal.source !== 'string' ||
        !Object.hasOwn(columns, proposal.source) ||
        !terms[proposal.key].slice(1).includes(proposal.value)
      ) {
        issues.push({ key: 'schema', reason: 'שדה לא מוכר או פעולה אסורה' })
        continue
      }
      const { key, source, value } = proposal as Claim
      const rule = reference.find((r) => r.key === key)
      if (seen.has(key)) issues.push({ key, reason: 'סעיף כפול או סותר' })
      seen.add(key)
      if (!rule) issues.push({ key, reason: 'תנאי נוסף ללא בסיס במיפוי', proposed: value })
      else {
        if (value !== rule.value)
          issues.push({ key, reason: 'שינוי במשמעות', proposed: value, expected: rule.value })
        if (source !== rule.source)
          issues.push({ key, reason: 'עמודת מקור שונה', proposed: source, expected: rule.source })
      }
    }
  for (const r of reference)
    if (!seen.has(r.key)) issues.push({ key: r.key, reason: 'סעיף חסר', expected: r.value })
  return { issues, matched: issues.length === 0, resolved: issues.length ? null : reference }
}

export type Access = {
  asOf: string
  systems: { id: string; lastReview: string | null; complete: boolean }[]
  people: { id: string; active: boolean }[]
  accounts: { system: string; person: string; actual: string[]; allowed: string[] | null }[]
}
export type Month = 'full' | 'unknown' | 'gap'
export type Logs = {
  asOf: string
  setting: number
  months: Month[]
  sampleAge: number | null
  fields: string[]
}
export type Role = { name: string; title: string; document: boolean; checked: string[] }
export const roleFields = [
  'שם מלא',
  'תיאור תפקיד',
  'תחומי אחריות',
  'סמכויות',
  'תפקיד נוסף',
  'כפיפות',
  'משאבים',
  'חתימת הנהלה',
  'תוקף',
]
export const logFields = ['תאריך', 'שעה', 'סוג פעולה', 'תוצאה']
export const demoRole: Role = { name: '', title: '', document: false, checked: [] }
export const demoAccess: Access = {
  asOf: '2026-12-20',
  systems: [
    { id: 'CRM', lastReview: '2026-10-03', complete: true },
    { id: 'ERP', lastReview: '2025-11-01', complete: true },
    { id: 'HR', lastReview: null, complete: false },
  ],
  people: [
    { id: 'E-17', active: true },
    { id: 'E-28', active: false },
    { id: 'E-41', active: true },
  ],
  accounts: [
    { system: 'CRM', person: 'E-17', actual: ['read', 'export'], allowed: ['read'] },
    { system: 'ERP', person: 'E-28', actual: ['read'], allowed: [] },
    { system: 'CRM', person: 'E-41', actual: ['edit'], allowed: ['edit'] },
  ],
}
export const demoLogs: Logs = {
  asOf: '2026-12-20',
  setting: 12,
  months: Array.from({ length: 12 }, (_, n) => (n < 9 ? 'full' : 'unknown')),
  sampleAge: 6,
  fields: [...logFields],
}
const isText = (s: unknown) => typeof s === 'string' && s.length <= 80 && !!s.trim() && s === s.trim()
const list = (a: unknown): a is string[] =>
  Array.isArray(a) && a.length <= 100 && a.every(isText) && new Set(a).size === a.length
function date(s: string) {
  return (
    typeof s === 'string' &&
    /^20\d\d-\d\d-\d\d$/.test(s) &&
    !isNaN(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
  )
}
function unique(rows: { id: string }[]) {
  return (
    Array.isArray(rows) &&
    rows.length > 0 &&
    rows.length <= 1000 &&
    rows.every((x) => x && isText(x.id)) &&
    new Set(rows.map((x) => x.id)).size === rows.length
  )
}
// A single dated snapshot with explicitly declared scope. Unknown data never implies a clean check.
export function readAccess(data: unknown): Access {
  const a = data as Access
  if (
    !a ||
    !date(a.asOf) ||
    !unique(a.systems) ||
    !unique(a.people) ||
    !a.systems.every(
      (s) =>
        typeof s.complete === 'boolean' &&
        (s.lastReview === null || (date(s.lastReview) && s.lastReview <= a.asOf)),
    ) ||
    !a.people.every((p) => typeof p.active === 'boolean') ||
    !Array.isArray(a.accounts) ||
    a.accounts.length > 3000 ||
    !a.accounts.every(
      (x) =>
        x &&
        isText(x.person) &&
        a.systems.some((s) => s.id === x.system) &&
        list(x.actual) &&
        (x.allowed === null || list(x.allowed)),
    ) ||
    new Set(a.accounts.map((x) => JSON.stringify([x.system, x.person]))).size !== a.accounts.length
  )
    throw Error('נתוני הסקירה אינם תקינים. בדקו תאריך, מזהים ייחודיים ומבנה מול הדוגמה.')
  return a
}
export function readLogs(data: unknown): Logs {
  const a = data as Logs
  if (
    !a ||
    !date(a.asOf) ||
    !Number.isInteger(a.setting) ||
    a.setting < 0 ||
    a.setting > 120 ||
    !Array.isArray(a.months) ||
    a.months.length !== 12 ||
    !a.months.every((m) => ['full', 'unknown', 'gap'].includes(m)) ||
    !(
      a.sampleAge === null ||
      (Number.isInteger(a.sampleAge) && a.sampleAge >= 0 && a.sampleAge <= 120)
    ) ||
    !list(a.fields) ||
    !a.fields.every((f) => logFields.includes(f)) ||
    (a.sampleAge === null && a.fields.length)
  )
    throw Error('נדרשים תאריך, הגדרה, 12 חודשי כיסוי מהחדש לישן ופרטי מדגם תקינים.')
  return a
}
export type Status = 'gap' | 'unknown' | 'checked' | 'review'
export type Finding = { key: string; status: Status; text: string; next: string }
const finding = (key: string, status: Status, text: string, next = ''): Finding => ({
  key,
  status,
  text,
  next,
})
export function assessRole(r: Role): Finding[] {
  const missing = roleFields.filter((k) => !r.checked.includes(k))
  return [
    r.name.trim() && r.title.trim()
      ? finding('owner', 'review', 'שם ותפקיד נמסרו בהצהרה', 'יש לוודא את המינוי והמעמד הניהולי.')
      : finding('owner', 'unknown', 'פרטי הממונה טרם הושלמו', 'אפשר להשלים שם ותפקיד בלי לצרף מסמך.'),
    !r.document
      ? finding(
          'appointment',
          'unknown',
          'לא צורף כתב מינוי',
          'ניתן להכין טיוטה או לבחור מסמך לבדיקה מקומית.',
        )
      : missing.length
        ? finding(
            'mandate',
            'review',
            'נבחר מסמך. נותרו ' + missing.length + ' פריטים לבירור',
            missing.join(' · '),
          )
        : finding(
            'mandate',
            'review',
            'כל פריטי כתב המינוי סומנו ידנית',
            'הסימון מתעד בדיקה עצמית בלבד.',
          ),
  ]
}
function nextAnniversary(s: string) {
  const d = new Date(s),
    month = d.getUTCMonth()
  d.setUTCFullYear(d.getUTCFullYear() + 1)
  if (d.getUTCMonth() !== month) d.setUTCDate(0)
  return d.toISOString().slice(0, 10)
}
export function assessAccess(data: Access): Finding[] {
  const a = readAccess(data),
    out: Finding[] = []
  const people = new Map(a.people.map((p) => [p.id, p]))
  for (const s of a.systems) {
    if (!s.lastReview)
      out.push(
        finding('interval', 'unknown', s.id + ' · אין תאריך סקירה', 'בקשו תיעוד של הסקירה האחרונה.'),
      )
    else if (nextAnniversary(s.lastReview) < a.asOf)
      out.push(
        finding(
          'interval',
          'gap',
          s.id + ' · חלפה יותר משנה מהסקירה ב־' + s.lastReview,
          'תאמו סקירה חוזרת ותעדו את מועד הביצוע.',
        ),
      )
    if (!s.complete || !a.accounts.some((x) => x.system === s.id))
      out.push(
        finding(
          'scope',
          'unknown',
          s.id + ' · חסרה תמונת חשבונות מלאה',
          'השלימו את נתוני המערכת או בררו אם אין בה חשבונות.',
        ),
      )
  }
  for (const x of a.accounts) {
    const p = people.get(x.person),
      prefix = x.system + ' · ' + x.person + ' · '
    if (!p)
      out.push(
        finding(
          'compare',
          'review',
          prefix + 'אין התאמה למשאבי אנוש',
          'בררו בעלות. ייתכן שמדובר בספק או בחשבון שירות.',
        ),
      )
    else if (!p.active && x.actual.length)
      out.push(
        finding(
          'entitlement',
          'gap',
          prefix + 'לעובד לא פעיל נותרו הרשאות',
          'ודאו את סטטוס העובד ואת הצורך בגישה מול בעל המערכת.',
        ),
      )
    else if (p.active) {
      if (!x.allowed)
        out.push(
          finding('approval', 'unknown', prefix + 'חסר פרופיל להשוואה', 'בקשו פרופיל תפקיד מאושר.'),
        )
      else {
        const extra = x.actual.filter((r) => !x.allowed!.includes(r))
        if (extra.length)
          out.push(
            finding(
              'entitlement',
              'gap',
              prefix + 'הרשאות מעבר לפרופיל · ' + extra.join(', '),
              'בדקו אם יש חריג מאושר לפני שינוי הגישה.',
            ),
          )
      }
    }
  }
  if (!out.length)
    out.push(
      finding(
        'compare',
        'checked',
        'מועדי הסקירה וההרשאות תואמים בנתונים שנמסרו',
        'אמתו שהמלאי מקיף את כל המערכות והאוכלוסיות.',
      ),
    )
  return out
}
export function minimum(profile: Profile) {
  const v = rules('10.4', profile).find((r) => r.key === 'retention')?.value
  if (v !== '12 חודשים לפחות' && v !== '6 חודשים לפחות') throw Error('Unsupported period')
  return v === '12 חודשים לפחות' ? 12 : 6
}
export function assessLogs(data: Logs, profile: Profile): Finding[] {
  const a = readLogs(data),
    n = minimum(profile),
    period = a.months.slice(0, n),
    out: Finding[] = []
  if (a.setting < n)
    out.push(
      finding(
        'settings',
        'gap',
        'הוגדרו ' + a.setting + ' חודשים מתוך ' + n,
        'בדקו שינוי הגדרה באישור מתאים. שינוי הגדרה לא משחזר היסטוריה.',
      ),
    )
  const gaps = period.filter((m) => m === 'gap').length,
    unknown = period.filter((m) => m === 'unknown').length
  if (gaps)
    out.push(
      finding(
        'retention',
        'gap',
        'חודשים עם פער מתועד · ' + gaps,
        'בררו אילו רשומות חסרות ובדקו ארכיון חלופי.',
      ),
    )
  if (unknown)
    out.push(
      finding(
        'retention',
        'unknown',
        'חודשים ללא נתוני כיסוי · ' + unknown,
        'השלימו ראיות לכל התקופה. אירוע יחיד אינו מוכיח רצף.',
      ),
    )
  if (!unknown && !gaps && a.setting >= n)
    out.push(
      finding(
        'retention',
        'checked',
        'ההגדרה ודיווחי הכיסוי תואמים לסף של ' + n + ' חודשים',
        'תוצאה מוגבלת למקורות המדווחים ולמשך השמירה.',
      ),
    )
  const missing = logFields.filter((f) => !a.fields.includes(f))
  if (a.sampleAge === null)
    out.push(finding('sample', 'unknown', 'לא נמסרה דגימת לוג', 'בדקו רשומה היסטורית לדוגמה.'))
  else if (missing.length)
    out.push(
      finding(
        'fields',
        'gap',
        'שדות חסרים במדגם · ' + missing.join(', '),
        'בדקו את מקור האירוע ואת פירוט השדות.',
      ),
    )
  else
    out.push(
      finding(
        'fields',
        'checked',
        'כל שדות החובה נמצאו במדגם בן ' + a.sampleAge + ' חודשים',
        'מדגם מעיד על עצמו בלבד.',
      ),
    )
  return out
}
export type Answer = 'yes' | 'no' | 'unsure' | 'empty'
export function response(answer: Answer, proof: boolean, attached: boolean, findings: Finding[]) {
  const conflict = answer === 'yes' && findings.some((f) => f.status === 'gap')
  if (conflict) return 'סתירה לבירור'
  if (answer === 'empty') return 'טרם נענה'
  if (answer === 'unsure') return 'דרוש בירור'
  if (answer === 'no') return 'דווח פער'
  return !proof ? 'נענתה בהצהרה' : attached ? 'ראיה ממתינה לבדיקה' : 'חסרה ראיה ללקוח'
}

// Counterexample for two formal minimum-period clauses, with all other facts held equal.
export function witness(expected: string, proposed: string) {
  const choices = terms.retention.slice(1)
  if (!choices.includes(expected) || !choices.includes(proposed) || expected === proposed) return null
  const reference = Number.parseInt(expected, 10),
    candidate = Number.parseInt(proposed, 10)
  const months = Math.floor((reference + candidate) / 2)
  return { months, referencePass: months >= reference, proposalPass: months >= candidate }
}

// Deliberately no plug-in lookup, source language execution or tools.
export function runCandidate(
  id: Id,
  profile: Profile,
  hash: string,
  draft: unknown,
  inputs: { role: Role; access: Access; logs: Logs },
) {
  const audit = inspect(id, profile, hash, draft)
  if (!audit.resolved) return { allowed: false as const, issues: audit.issues }
  const findings =
    id === '1.1'
      ? assessRole(inputs.role)
      : id === '7.4'
        ? assessAccess(inputs.access)
        : assessLogs(inputs.logs, profile)
  return { allowed: true as const, scope: id, profile, source: hash, policy: audit.resolved, findings }
}

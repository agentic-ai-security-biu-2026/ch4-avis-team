import { roleFields } from './assessment.ts'

// One source pointer per checklist item. No model-generated evidence strings.
export const keys = [
  'name',
  'description',
  'responsibilities',
  'authority',
  'additionalRole',
  'reportsTo',
  'resources',
  'signature',
  'validity',
] as const
export type LetterKey = (typeof keys)[number]
export type Block = { page: number | null; position: number; text: string }
export type Picked = { status: 'found' | 'unclear' | 'missing'; line: number }
export type Choices = Record<LetterKey, Picked>
export const guidance = [
  'בדקו שהשם המלא הוא של הממונה, ולא של המאשר.',
  'חפשו תיאור של התפקיד שמוטל על הממונה.',
  'בקשו פירוט של המשימות שבאחריות הממונה.',
  'בדקו אילו החלטות ופעולות הותרו לממונה.',
  'בררו אם המינוי נוסף על תפקיד קיים או בלעדי.',
  'בררו למי הממונה כפוף ומדווח.',
  'חפשו פירוט של הקצאת עובדים, זמן או תקציב.',
  'ודאו מול המקור שהנהלה מוסמכת חתמה. טקסט לבדו אינו מאמת חתימה.',
  'בדקו תאריכים וביטולים מול הגורם הממנה. תוקף בפועל דורש בירור.',
]
export const examples = {
  ambiguous: [
    'מכתב מינוי לממונה הגנת מידע וסייבר',
    'אנו ממנים את יעל לוי לתפקיד ממונה הגנת המידע.',
    'במסגרת התפקיד יעל אחראית לתיאום הדרכות ובקרות.',
    'הממונה תדווח ישירות להנהלת הארגון.',
    'החתימה טרם התקבלה.',
  ],
  full: [
    'כתב מינוי לממונה הגנת מידע וסייבר · מסמך הדגמה בדיוני',
    'הנהלת חברת חוף הדגמה ממנה את נועה ברק לתפקיד ממונה הגנת מידע וסייבר.',
    'במסגרת התפקיד תוביל הממונה את מערך ההגנה הארגוני ואת ניהול הסיכונים.',
    'תחומי אחריותה כוללים הדרכת עובדים, עדכון נהלים ותיאום טיפול באירועים.',
    'היא מוסמכת לדרוש תיקון ליקויים ולאשר תוכניות עבודה בתחום ההגנה.',
    'המינוי נוסף על תפקידה הנוכחי כמנהלת מערכות מידע.',
    'הממונה כפופה ישירות למנכ״לית החברה.',
    'לרשותה יועמדו שני עובדים ותקציב שנתי של חמישים אלף שקלים.',
    'המינוי בתוקף מיום 1.1.2026 עד יום 31.12.2027.',
    'חתימת הנהלה לדוגמה בלבד · רות קדם, מנכ״לית החברה.',
  ],
  partial: [
    'כתב מינוי לממונה הגנת מידע וסייבר · מסמך הדגמה בדיוני',
    'הנהלת חברת חוף הדגמה ממנה את נועה ברק לתפקיד ממונה הגנת מידע וסייבר.',
    'במסגרת התפקיד תוביל הממונה את מערך ההגנה הארגוני ואת ניהול הסיכונים.',
    'תחומי אחריותה כוללים הדרכת עובדים, עדכון נהלים ותיאום טיפול באירועים.',
    'המינוי נוסף על תפקידה הנוכחי כמנהלת מערכות מידע.',
    'הממונה כפופה ישירות למנכ״לית החברה.',
    'חתימת ההנהלה טרם התקבלה.',
  ],
}
export const sampleBlocks = (k: keyof typeof examples): Block[] =>
  examples[k].map((text, i) => ({ page: null, position: i + 1, text }))
export function validateBlocks(raw: unknown): Block[] {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 120)
    throw Error('נדרש מסמך טקסטואלי בן עד 120 מקטעים.')
  let size = 0
  const blocks = raw.map((b, i) => {
    if (
      !b ||
      typeof b.text !== 'string' ||
      !b.text.trim() ||
      !Number.isInteger(b.position) ||
      b.position < 1 ||
      b.position > 10000 ||
      (b.page !== null && (!Number.isInteger(b.page) || b.page < 1 || b.page > 20))
    )
      throw Error('מיקום או תוכן מקטע לא תקין.')
    size += b.text.length
    if (size > 6500) throw Error('המסמך ארוך מדי לניתוח אחד. ניתן לבדוק עד 6,500 תווים.')
    if (i > 0) {
      const prev = raw[i - 1]
      if (
        (prev.page === null) !== (b.page === null) ||
        prev.page > b.page ||
        (prev.page === b.page && prev.position >= b.position)
      )
        throw Error('סדר המקטעים אינו תקין.')
    }
    return { page: b.page, position: b.position, text: b.text }
  })
  return blocks
}
export function checkChoices(blocks: Block[], raw: unknown) {
  validateBlocks(blocks)
  if (
    !raw ||
    typeof raw !== 'object' ||
    Array.isArray(raw) ||
    Object.keys(raw).sort().join() !== [...keys].sort().join()
  )
    throw Error('המודל לא החזיר בדיוק את תשעת הסעיפים המותרים. התוצאה נעצרה.')
  return keys.map((key, i) => {
    const p = (raw as Choices)[key]
    if (
      !p ||
      typeof p !== 'object' ||
      Object.keys(p).sort().join() !== 'line,status' ||
      !['found', 'missing', 'unclear'].includes(p.status) ||
      !Number.isInteger(p.line) ||
      p.line < 0 ||
      p.line > blocks.length ||
      (p.status === 'missing') !== (p.line === 0)
    )
      throw Error('הפניה למקור חסרה או לא תקינה. התוצאה נעצרה.')
    const evidence = p.line ? blocks[p.line - 1] : null
    const placeholder = evidence && /_{3,}|טרם התקבלה|ללא חתימה|לא נחתם/.test(evidence.text)
    const status =
      placeholder || ((key === 'signature' || key === 'validity') && evidence) ? 'unclear' : p.status
    return {
      key,
      label: roleFields[i],
      status,
      modelStatus: p.status,
      line: p.line,
      evidence,
      guidance: guidance[i],
    }
  })
}

// Versioned pilot policy. Each entry describes one testable claim, not a whole control.
// The extractor sees the vocabulary, never the mapping, expected values or row IDs.
export const terms: Record<string, [string, ...string[]]> = {
  owner: ['מינוי אחראי להגנת המידע', 'ממונה מזוהה בשם ובתפקיד', 'ממונה במשרה מלאה בלבד'],
  rank: ['בכירות', 'בעל תפקיד ניהולי', 'כל עובד', 'מנכ״ל בלבד'],
  appointment: ['כתב מינוי', 'תקף וחתום בידי ההנהלה', 'מסמך כלשהו'],
  mandate: [
    'תוכן כתב המינוי',
    'שם ותיאור תפקיד, אחריות, סמכות, תפקיד נוסף, כפיפות ומשאבים',
    'שם ותפקיד בלבד',
  ],
  contract: ['חוזה עבודה', 'עיגון התפקיד בחוזה', 'די בהצהרה'],
  contact: ['פרטי קשר', 'דרכי התקשרות מתועדות', 'טלפון אישי חובה'],
  education: ['כשירות', 'בחינת ניסיון, השכלה והסמכות לפי הצורך והמקובל', 'הסמכה מסוימת חובה'],
  interview: ['שיחות בבדיקה חיצונית', 'עם הממונה ועם המנהל הישיר', 'עם הממונה בלבד'],
  interval: ['תדירות סקירת הרשאות', 'לפחות אחת לשנה', 'אחת לרבעון', 'ללא תדירות'],
  scope: ['תחולת הסקירה', 'כל המערכות', 'מערכות רגישות בלבד'],
  entitlement: ['שינוי תפקיד או עזיבה', 'הסרה או התאמה לצורך בתפקיד', 'ביטול כל ההרשאות'],
  deadline: ['מועד ביטול הרשאות', 'מיידי', 'תוך יממה'],
  compare: [
    'ראיית סקירה',
    'הצלבת רשומות משאבי אנוש וחשבונות המערכת בסקירה האחרונה',
    'רשימת עובדים בלבד',
  ],
  excess: ['הרשאות עודפות', 'מדגם חשבונות אנושיים ואפליקטיביים', 'חשבונות עובדים בלבד'],
  approval: ['פרופילי הרשאות', 'אישור הנהלה עדכני לפי תפקיד', 'אישור בעל החשבון'],
  policy: ['נוהל בקרת גישה', 'תיעוד הנוהל העדכני', 'מספיק נוהל היסטורי'],
  alternative: ['מסלול חלופי בבדיקה חיצונית', 'בחינת אישור SSAE 16 תקף כחלופה', 'חובה להציג SSAE 16'],
  population: ['אוכלוסיות בסקירה', 'עובדים, ספקים וצדדים שלישיים', 'עובדים בלבד'],
  retention: [
    'שמירת כל הלוגים לפי עומק היישום',
    '6 חודשים לפחות',
    '12 חודשים לפחות',
    '3 חודשים לפחות',
    '24 חודשים לפחות',
  ],
  fields: ['פירוט אירוע', 'תאריך, שעה, סוג פעולה ותוצאה', 'תאריך ושעה בלבד'],
  settings: ['ראיות טכניות', 'תיעוד הגדרות שמירה ומקום פנוי', 'הגדרות בלבד'],
  sample: ['בדיקת פעילות עבר', 'דוגמה לבדיקת אפקטיביות', 'דגימת חצי שנה מוכיחה כיסוי מלא'],
  delivery: ['מסירת לוגים', 'נוהל מסירה ללא מידע עודף', 'מסירת כל המידע'],
  legal: ['קבילות הראיה', 'אישור כתוב של יועץ משפטי', 'אישור טכני בלבד'],
  obligations: ['התחייבויות נוספות', 'בדיקת דין, חוזה וחלוקת אחריות', 'מספיקה הגדרת המערכת'],
  tuning: ['הפקת לוגים', 'טיוב לפי המלצות היצרן', 'הגדרות ברירת מחדל'],
  export: ['העתק ללקוח', 'לפי הצורך בפורמט פתוח ומקובל', 'מסירה אוטומטית לכולם'],
}
export const ids = ['1.1', '7.4', '10.4'] as const
export type Id = (typeof ids)[number]
export type Profile = 'general' | 'bank'
export const version = '1.4-pilot.1'
export const titles = { '1.1': 'ממונה הגנת מידע', '7.4': 'סקירת הרשאות', '10.4': 'שמירת לוגים' }
export const sources = {
  '1.1': {
    general: 2,
    bank: 2,
    hash: ['900dae7f13aceaed8066292b5abefe3b2a75bf833d602ee62b7efe3b2464dc59'],
  },
  '7.4': {
    general: 27,
    bank: 25,
    hash: ['48c3a5de55d5ce4575a3fc42fb7c00f81027adf43b7e53d841f913ff1d32f680'],
  },
  '10.4': {
    general: 54,
    bank: 52,
    hash: [
      'bd40c6515639a1836e0d57d49cd50bd8764c4645989eef43e0456ffe78014db7',
      '1a451139ea4116ee83906934e41299ea0809931f8c9f5605a2bf06ac0be114f3',
    ],
  },
}
export const columns = { G: 'שאלה', H: 'דגשי יישום', I: 'עומק היישום', J: 'ראיות', K: 'בדיקה חיצונית' }
export type Claim = { key: string; value: string; source: keyof typeof columns }
export type Method = 'auto' | 'assisted' | 'manual'
type Rule = Claim & { method: Method }
const ref = (key: string, source: Claim['source'], method: Method = 'manual', n = 1): Rule => ({
  key,
  source,
  method,
  value: terms[key][n],
})
export function rules(id: Id, profile: Profile): Rule[] {
  switch (id) {
    case '1.1':
      return [
        ref('owner', 'H', 'assisted'),
        ref('rank', 'I'),
        ref('appointment', 'J', 'assisted'),
        ref('mandate', 'J', 'assisted'),
        ref('contract', 'J'),
        ref('contact', 'J'),
        ref('education', 'H'),
        ref('interview', 'K'),
      ]
    case '7.4':
      return [
        ref('interval', 'I', 'auto'),
        ref('scope', 'I', 'auto'),
        ref('entitlement', 'H', 'assisted'),
        ref('compare', 'J', 'assisted'),
        ref('excess', 'J'),
        ref('approval', 'J'),
        ref('policy', 'J'),
        ref('alternative', 'K'),
        ref('population', 'K'),
      ]
    case '10.4':
      return [
        ref('retention', 'I', 'auto', profile === 'bank' ? 2 : 1),
        ref('fields', 'I', 'assisted'),
        ref('settings', 'J', 'assisted'),
        ref('sample', 'K', 'assisted'),
        ref('delivery', 'J'),
        ref('legal', 'H'),
        ref('obligations', 'H'),
        ref('tuning', 'H'),
        ref('export', 'H'),
      ]
  }
}
export function keyFor(id: Id, profile: Profile) {
  const hashes = sources[id].hash
  return (profile === 'bank' && hashes[1]) || hashes[0]
}

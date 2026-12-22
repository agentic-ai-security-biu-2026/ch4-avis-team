import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = process.env.PLANNER_DIR || '.local'
const raw = JSON.parse(await readFile(join(dir, 'analysis.json'), 'utf8')).items.map((i) => i.source)
const saved = JSON.parse(await readFile('automation/results.json', 'utf8'))
const digest = createHash('sha256')
  .update(
    JSON.stringify(
      raw.map((x) => [
        x.sheet,
        x.row,
        x.id,
        x.section,
        x.risk,
        x.level,
        x.question,
        x.notes,
        x.depth,
        x.evidence,
        x.review,
      ]),
    ),
  )
  .digest('hex')
assert.equal(
  digest,
  saved.sourceDigest,
  'Unknown workbook revision. Review the source and mapping before using these results.',
)
const marks = saved.grades
const records = (await readFile('automation/mapping.txt', 'utf8'))
  .trim()
  .split('\n')
  .map((l) => l.split('|'))
const catalog = new Map(
  records.map(([id, grade, title, source, check, limit]) => [
    id,
    { grade, title, source, check, limit },
  ]),
)
assert.equal(catalog.size, 95)
assert.equal(raw.length, 186)
const general = raw.filter((x) => x.sheet === 'שאלון 1.4')
assert.equal(general.length, 95)
const pair = (x) => JSON.stringify([x.question, x.depth])
const pairs = [...new Set(raw.map(pair))]
assert.equal(pairs.length, 132)
const extra = {
  2.1: 'יש להתייחס גם להכנסת ציוד, מלאי ומחזור חיים.',
  2.2: 'השאלה הבנקאית מוסיפה את תהליך הקליטה ומחזור החיים של הציוד והתוכנה.',
  3.2: 'בדקו את צבירת השעות לאורך השנה בהתאם לנוסח הבנקאי.',
  3.3: 'נוסף יידוע הלקוח על שינוי אנשי מפתח.',
  3.4: 'הסכמת סודיות צריכה להישאר תקפה גם לאחר העזיבה.',
  4.1: 'כולל גם ניטור כניסה. יש להבחין בין רמת סיכון 1 לבין רמות 2 ו־3.',
  4.2: 'אתר התאוששות מופיע ברמת סיכון 3.',
  4.4: 'לבחון גם קיום יכולת הגנה מפני מניעת שירות.',
  5.1: 'יש להתחשב גם בדרישות הלקוח לגבי ערוצים ופרוטוקולים.',
  5.2: 'ברמה 2 מדובר באבטחה פשוטה וברמה 3 בהצפנה.',
  5.3: 'ברמות 2 ו־3 יש לבדוק אוטומציה וברמה 3 גם גיבויים.',
  7.1: 'ברמה 3 יש לבדוק מערכת ממוכנת לניהול הרשאות עודפות.',
  7.8: 'נדרש מנהל מקצועי מוגדר מראש. החסמים הפיזיים שייכים לנוסח הכללי.',
  8.1: 'גם תוכנית לסגירת פערים עם לוח זמנים.',
  8.2: 'ברמה 3 מופיע גם מסמך מדיניות.',
  8.3: 'לבדוק את גבולות התחולה של נכסי IT בסיכון גבוה.',
  8.6: 'הבודק נדרש להיות גורם חיצוני.',
  '8.10': 'ברמה 3 לבדוק מערכת אוטומטית למניעה וגילוי שיתופים.',
  9.5: 'ברמה 3 נבדקת מערכת NAC ייעודית.',
  9.6: 'בחלופת ניטור המוניטין יש הבדל בנוסח הרציפות.',
  10.1: 'להבחין בין מעקב פנימי ברמה 2 לבין מרכז בקרה ברמה 3.',
  10.4: 'השאלה מציינת חצי שנה, אך דרישת העומק מציינת שנה. דגימה בודדת לא מוכיחה רצף.',
  10.7: 'החרגה דורשת ניהול סיכונים ואישור מנכ״ל לגבי בקרה מפצה.',
  11.5: 'עומק היישום הבנקאי מציין תהליך חודשי. הכללי מציין שבועי.',
  11.6: 'ברמה 3 נדרשת הטמעת המסמך בהנהלה.',
  11.7: 'תדירות התרגילים וסוגם נקבעים לפי דרגת הסיכון.',
  12.1: 'תרגיל שנתי אינו מופיע בדרישת העומק כאן.',
  12.2: 'תרגיל אופרטיבי אחת לשנתיים ושולחני מדי שנה.',
  13.5: 'ברמה 3 נדרשת היערכות לבדיקת תלויות SBOM.',
  16.7: 'הנוסח הבנקאי דורש הפרדה, ואינו מחייב דווקא קונטיינר.',
  16.8: 'ברמה 3 נכלל עדכון חתימות אוטומטי.',
}
const data = raw.map((x) => {
  const bank = x.sheet !== 'שאלון 1.4'
  const base = general.find((y) => y.id === x.id)
  assert(base && catalog.has(x.id))
  const spec = { ...catalog.get(x.id) }
  const model = marks['q' + pairs.indexOf(pair(x))]
  assert(['A', 'B', 'C'].includes(model))
  if (bank) {
    if (x.id === '7.8') spec.limit = 'מינוי מקצועי לניהול המערכת ואישור חריגים'
    if (x.id === '10.4') spec.check = spec.check.replace('שישה חודשים', 'שנה')
    if (x.id === '11.5') spec.check = spec.check.replace('שבועיות', 'חודשיות')
    if (x.id === '12.1') spec.check = 'לבדוק גרסה עדכנית ואישור הנהלה'
    if (x.id === '16.7')
      Object.assign(spec, {
        grade: 'B',
        title: 'הפרדה בין סביבות לקוח',
        check: 'להצליב הקצאות ומדיניות בידוד לפי לקוח ולזהות חפיפות',
        limit: 'לאשר את המנגנון ואת האפקטיביות של ההפרדה',
      })
  }
  return {
    ...spec,
    id: x.id,
    section: x.section,
    row: x.row,
    bank,
    model,
    extra: bank ? extra[x.id] || '' : '',
    question: x.question,
    depth: x.depth,
    notes: x.notes,
    evidence: x.evidence,
    review: x.review,
  }
})
for (const bank of [false, true]) {
  const list = data.filter((d) => d.bank === bank)
  const ct = (a) => ['A', 'B', 'C'].map((k) => a.filter((x) => x.grade === k).length)
  console.log(
    bank,
    ct(list),
    ct(list.filter((x) => x.section === 'דרישות רוחביות')),
    'different',
    list.filter((x) => x.grade !== x.model).length,
    'both A',
    list.filter((x) => x.grade === 'A' && x.model === 'A').map((x) => x.id),
  )
}
const bundle = await build({
  entryPoints: ['automation/Map.tsx'],
  bundle: true,
  write: false,
  minify: true,
  outdir: 'dist',
  loader: { '.woff2': 'dataurl' },
  define: { 'process.env.NODE_ENV': '"production"' },
})
const body = (s) => bundle.outputFiles.find((f) => f.path.endsWith(s)).text
const html = `<!doctype html><html dir="rtl" lang="he"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; img-src data:; form-action 'none'; base-uri 'none'"><title>ControlPilot · מיכון שאלון 1.4</title><style>${body('.css')}</style></head><body><div id="root"></div><script type="application/json" id="data">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script><script>${body('.js').replaceAll('</script', '<\\/script')}</script></body></html>`
await writeFile(process.argv[2] || '../ControlPilot-automation.html', html, { mode: 0o600 })

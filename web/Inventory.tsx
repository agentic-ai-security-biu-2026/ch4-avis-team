import React, { useMemo, useState } from 'react'
import { Download, ArrowLeft, FileCheck2, ShieldAlert, ChevronLeft } from 'lucide-react'
import { exampleInventory, reconcile } from '../src/inventory.ts'
import { InventoryDecision, type GateProps } from './InventoryDecision.tsx'
import './inventory.css'

const labels: Record<string, string> = {
  laptop: 'מחשב נייד',
  desktop: 'מחשב נייח',
  server: 'שרת',
  external: 'אחסון חיצוני',
  software: 'תוכנה',
}
const reasons: Record<string, string> = {
  unlisted: 'חסר ברשימת הנכסים',
  unseen: 'חסר במערכת הניהול',
  type: 'סוג שונה',
  site: 'אתר שונה',
  match: 'תואם',
}
const fixes: Record<string, string> = {
  unlisted: 'לבדוק בעלות ולרשום את הנכס אם הוא שייך לארגון',
  unseen: 'לבדוק אם הנכס הוצא משימוש או שהדיווח ממנו חסר',
  type: 'לוודא את סוג הנכס מול בעליו ולעדכן את הרישום',
  site: 'לאמת את מיקום הנכס ולבדוק אם הועבר',
  match: 'אין פער בין הרשומות',
}
const demo = exampleInventory()
function save(name: string, content: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([content], { type: name.endsWith('.csv') ? 'text/csv' : 'application/json' }),
  )
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
function place(r: { type: string; site: string } | null) {
  return r ? (
    <>
      {labels[r.type]} · <bdi>{r.site === 'org' ? 'בארגון' : r.site}</bdi>
    </>
  ) : (
    '—'
  )
}
type Source = 'inventory' | 'management'
export function Inventory(props: GateProps) {
  const [files, setFiles] = useState(demo),
    [mode, setMode] = useState<'example' | 'fixed' | 'import'>('example')
  const [all, setAll] = useState(false),
    [search, find] = useState(''),
    [limit, more] = useState(10)
  const [error, warn] = useState('')
  const [serial, resetInputs] = useState(0)
  const revision = React.useRef({ inventory: 0, management: 0 })
  const result = useMemo(() => {
    if (!files.inventory || !files.management) return {}
    try {
      return { data: reconcile(files.inventory, files.management, files.reviewed) }
    } catch (e) {
      return { message: (e as Error).message }
    }
  }, [files])
  const r = result.data
  function choose(next: typeof mode) {
    resetInputs((i) => i + 1)
    revision.current.inventory++
    revision.current.management++
    setFiles(
      next === 'import'
        ? { inventory: '', management: '', reviewed: '' }
        : exampleInventory(next === 'fixed'),
    )
    setMode(next)
    setAll(false)
    find('')
    more(10)
    warn('')
  }
  async function load(k: Source, f?: File) {
    const token = ++revision.current[k]
    setFiles((p) => ({ ...p, [k]: '', reviewed: k === 'inventory' ? '' : p.reviewed }))
    find('')
    more(10)
    warn('')
    if (!f) return
    if (f.size > 2000000 || !f.size) {
      warn('נדרש קובץ CSV בגודל עד 2MB עם רשומות.')
      return
    }
    try {
      const raw = await f.text()
      if (token !== revision.current[k]) return
      setFiles((p) => ({ ...p, [k]: raw }))
    } catch {
      if (token === revision.current[k]) warn('קריאת הקובץ נכשלה')
    }
  }
  const rows =
    (all ? r?.entries : r?.gaps)?.filter((e) => e.id.toLowerCase().includes(search.toLowerCase())) ?? []
  return (
    <section className="assets">
      <div className="heading">
        <div>
          <div className="eyebrow">
            שאלון 1.4 <ChevronLeft /> בקרה 2.2
          </div>
          <h1>התאמת מלאי נכסים</h1>
        </div>
        <div className="actions">
          {(['example', 'fixed', 'import'] as const).map((m, i) => (
            <button key={m} aria-pressed={mode === m} disabled={props.busy} onClick={() => choose(m)}>
              {['דוגמה עם פער', 'אחרי בירור', 'ייבוא שני קבצים'][i]}
            </button>
          ))}
        </div>
      </div>
      {mode === 'import' ? (
        <div key={serial} className="box ai-import">
          <b>השוואה מקומית בדפדפן · שני קובצי CSV מאותו תאריך חתך</b>
          <p>
            השתמשו בייצוא מורשה עם מזהים בדויים. ההשוואה מתבצעת בדפדפן. הרצת הסוכן שולחת שדות נבחרים לשרת
            המקומי. להחלפת שני המקורות לחצו שוב על ייבוא.
          </p>
          <div>
            {(['inventory', 'management'] as const).map((k, i) => (
              <div key={k}>
                <label>
                  {i ? '2. ייצוא ממערכת הניהול' : '1. רשימת נכסים'}{' '}
                  <input
                    type="file"
                    disabled={props.busy}
                    accept=".csv"
                    onChange={(e) => load(k, e.target.files?.[0])}
                  />
                </label>
                <button className="link" onClick={() => save(k + '.csv', demo[k])}>
                  <Download />
                  תבנית {i ? 'ניהול' : 'מלאי'}
                </button>
              </div>
            ))}
          </div>
          <details>
            <summary>איך להכין את הייצוא?</summary>העתיקו את הכותרות מהתבנית. בכל שורה תאריך חתך בפורמט
            YYYY-MM-DD ומזהה ייחודי משותף לשני המקורות, כולל אותיות גדולות וקטנות. סוגי נכסים הם{' '}
            <bdi>laptop, desktop, server, external, software</bdi>. ציינו org או קוד אתר כגון customer-1.
            בשדות הבדיקות השתמשו ב־true או false ובמרווח משיכת חתימות בדקות שלמות. השאירו שדה ריק כשאין
            נתון. יש להשתמש במזהים קצרים באנגלית ללא רווחים או פסיקים.
          </details>
        </div>
      ) : null}
      <div className="ai-dates">
        <span>
          {mode === 'import' ? 'ייבוא מקומי' : 'נתונים להמחשה'}{' '}
          {r && (
            <>
              · מועד המבדק <bdi>{r.asOf}</bdi>
            </>
          )}
        </span>
        <label>
          תיקוף אחרון של מסמך המלאי{' '}
          <input
            type="date"
            disabled={props.busy}
            value={files.reviewed}
            onChange={(e) => setFiles({ ...files, reviewed: e.target.value })}
          />
        </label>
        {r && (
          <b className={r.age === 'met' ? 'pass' : 'hold'}>
            {r.age === 'met'
              ? 'בתוך 18 חודשים'
              : r.age === 'gap'
                ? 'עברו יותר מ־18 חודשים'
                : 'חסר תאריך תיקוף'}
          </b>
        )}
      </div>
      {(error || result.message) && <p role="alert">{error || result.message}</p>}
      {r && (
        <>
          <div className="ai-head">
            <div>
              <b>{r.inventoryCount}</b>ברשימת הנכסים
            </div>
            <div>
              <b>{r.managementCount}</b>במערכת הניהול
            </div>
            <div>
              <b>
                {r.matched} / {r.total}
              </b>
              מזהים תואמים
            </div>
            <section aria-live="polite">
              {r.statement === 'withheld' ? <ShieldAlert /> : <FileCheck2 />}
              <div>
                <strong>
                  {r.gaps.length
                    ? r.gaps.length === 1
                      ? 'מזהה אחד דורש בירור'
                      : r.gaps.length + ' מזהים דורשים בירור'
                    : r.age === 'met'
                      ? 'הרשימות תואמות והתיקוף בטווח'
                      : 'הרשימות תואמות, התיקוף דורש בירור'}
                </strong>
                <p>
                  {r.gaps.length && r.inventoryCount === r.managementCount
                    ? 'הספירה זהה. בדיקת מזהה, סוג ואתר מצאה פער.'
                    : r.statement === 'withheld'
                      ? 'הבדיקה המשולבת של הרשימות והתיקוף נשארת פתוחה.'
                      : 'המסקנה מוגבלת לשני הקבצים ולתאריך שהוזן.'}
                </p>
              </div>
            </section>
          </div>
          <InventoryDecision {...props} files={files} mode={mode} />
          <div className="box ai-list">
            <div className="ai-line">
              <h3>השוואה לפי נכס</h3>
              <input
                type="search"
                aria-label="חיפוש מזהה"
                placeholder="חיפוש מזהה"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
              <button onClick={() => setAll(!all)}>
                {all ? 'פערים בלבד' : 'כל המזהים (' + r.total + ')'}
              </button>
              <button
                className="link"
                onClick={() => save('inventory-report.json', JSON.stringify({ ...r, mode }, null, 2))}
              >
                <Download /> דוח מקומי
              </button>
            </div>
            {rows.length === 0 ? (
              <p>{search ? 'אין תוצאות בחיפוש' : 'אין פערי התאמה בין הרשימות'}</p>
            ) : (
              <div className="ai-table">
                <table>
                  <thead>
                    <tr>
                      {['מזהה', 'רשימת הנכסים', 'מערכת הניהול', 'ממצא', 'הצעד הבא'].map((t) => (
                        <th key={t}>{t}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, limit).map((e) => (
                      <tr key={e.id}>
                        <td>
                          <bdi>{e.id}</bdi>
                        </td>
                        <td>{place(e.master)}</td>
                        <td>{place(e.seen)}</td>
                        <td className={e.issue === 'match' ? 'pass' : 'hold'}>{reasons[e.issue]}</td>
                        <td>{fixes[e.issue]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <details className="ai-counts">
              <summary>כמויות לפי סוג נכס בשתי המערכות</summary>
              {Object.entries(labels).map(([k, v]) => (
                <span key={k}>
                  {v}{' '}
                  <bdi>
                    {r.counts[0][k]} / {r.counts[1][k]}
                  </bdi>
                </span>
              ))}
              <p>
                המספר הראשון הוא הכמות ברשימת הנכסים, השני במערכת הניהול. סך המזהים השונים מחושב משני
                המקורות יחד.
              </p>
            </details>
            {rows.length > limit && (
              <button className="link" onClick={() => more(limit + 50)}>
                הצגת עוד נכסים
              </button>
            )}
            {mode === 'example' && (
              <button className="link" disabled={props.busy} onClick={() => choose('fixed')}>
                הדמיית ייצוא מתוקן לאחר אימות המזהה באתר הלקוח <ArrowLeft />
              </button>
            )}
          </div>
          <h2>מה אפשר להסיק מאותו מלאי?</h2>
          <p>
            החישוב מבוסס על הנכסים הרשומים. פער בזיהוי נכס רלוונטי עוצר דיווח חיובי גם אם האחוז מספיק.
          </p>
          <div className="ai-grid">
            {r.checks.map((c) => (
              <details className="box" key={c.id}>
                <summary>
                  <span>
                    {c.id} · {c.label}
                  </span>
                  <strong dir="ltr">
                    {c.yes} / {c.total}
                  </strong>
                  <b className={c.reportable ? 'pass' : 'hold'}>
                    {c.reportable
                      ? 'התנאי המספרי מתקיים'
                      : c.unresolved.length
                        ? 'נדרש בירור מלאי'
                        : c.result === 'gap'
                          ? 'נמצא פער'
                          : 'חסר מידע'}
                  </b>
                </summary>
                <p>{c.rule}</p>
                {[
                  [c.no, 'פער שנמדד'],
                  [c.unknown, 'נתון חסר'],
                  [c.unresolved, 'זהות לבירור'],
                ].map(([ids, label]) =>
                  Array.isArray(ids) && ids.length > 0 ? (
                    <p key={String(label)}>
                      {label} · <bdi>{ids.join(', ')}</bdi>
                    </p>
                  ) : null,
                )}
              </details>
            ))}
          </div>
        </>
      )}
      <details className="ai-note">
        <summary>גבולות הבדיקה · מקור והחלטות יישום</summary>
        <p>
          שאלון ספקים 1.4, גיליון כללי, שורה 9. בעמודות G–K מופיעים היקף הרשימה, השוואת הכמויות והסוגים
          ותיקוף המסמך. חלון 18 החודשים מחושב מתאריך התיקוף המוצהר עד יום המבדק, כולל יום הגבול. התאמה
          מדויקת לפי מזהה ואתר וחסימת דיווח הן בחירות של הדמו.
        </p>
        <p>
          חומרה, מדיה ותוכנה נבדקות רק אם נכללו בייצוא. שני המקורות עלולים להשמיט את אותו נכס. יש לאמת את
          כיסוי אתרי הלקוחות, המלאי הפיזי, רישיונות פעילים, המסמך עצמו ותהליך הטיפול בחריגות. התוצאה אינה
          אישור עמידה בבקרה.
        </p>
      </details>
    </section>
  )
}

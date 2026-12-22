import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ShieldCheck,
  Search,
  Layers,
  Download,
  FileUp,
  Check,
  ArrowLeft,
  ChevronDown,
  Cpu,
  CircleHelp,
} from 'lucide-react'
import { evaluate, parseSnapshot, demoSnapshot } from '../src/metrics.ts'
import '../web/style.css'
import './map.css'
type Grade = 'A' | 'B' | 'C'
type Row = {
  id: string
  grade: Grade
  model: Grade
  section: string
  bank: boolean
  title: string
  source: string
  check: string
  limit: string
  question: string
  depth: string
  notes: string
  evidence: string
  review: string
  row: number
  extra: string
}
const all: Row[] = JSON.parse(document.getElementById('data')!.textContent!)
const labels = { A: 'מיכון גבוה', B: 'מיכון חלקי', C: 'בעיקר אנושי' }
const colors = { met: 'הסף מתקיים', gap: 'פער מדיד', unknown: 'אין מספיק מידע' }
const notes = {
  A: 'אפשר להכריע בתנאי טכני מרכזי באמצעות נתוני מערכת.',
  B: 'חלק מהבדיקה ניתן לחישוב. ההכרעה דורשת גם נוהל, הקשר או שיקול דעת.',
  C: 'העבודה העיקרית היא בדיקת מסמכים, שיחה או ביקור.',
}
const groups = ['A', 'B', 'C'] as const
const scenarios = ['קו בסיס · 17 מתוך 20', 'כיסוי מלא', 'דיווח חסר', 'נתונים מקובץ']
const autoIds = new Set(evaluate(demoSnapshot()).map((x) => x.id))
function save(name: string, value: unknown) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
  )
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
function scenario(n: number) {
  const data = demoSnapshot()
  if (n === 1) {
    data.observations = data.observations.map((o) => ({
      ...o,
      hardened: true,
      patchesDeployed: true,
      encrypted: true,
      maxSignatureGapMinutes: 360,
    }))
    data.software = data.software.map((o) => ({ ...o, supportedThrough: '2027-01-01' }))
  } else if (n === 2) {
    data.observations = data.observations
      .filter((o) => o.id !== 'A01')
      .map((o) => ({ ...o, maxSignatureGapMinutes: 360, encrypted: true }))
    data.software[0].supportedThrough = null
    data.fileGateways[0].cdr = null
  }
  return data
}
function Lab({ open }: { open: (id: string) => void }) {
  const [data, load] = useState(demoSnapshot),
    [n, set] = useState(0),
    [error, warn] = useState('')
  const results = evaluate(data)
  return (
    <div className="demo">
      <div className="intro">
        <b>שמונה בדיקות נקודתיות · {data.asOf}</b>
        <p>
          החישוב נעשה בדפדפן על דיווחים קיימים. כל תוצאה מתייחסת לתנאי שמופיע בשורה בלבד. אין חיבור
          למערכות הארגון ואין אישור עמידה בבקרה.
        </p>
      </div>
      <div className="tools">
        {scenarios.slice(0, 3).map((s, i) => (
          <button
            key={s}
            aria-pressed={i === n}
            onClick={() => {
              load(scenario(i))
              set(i)
              warn('')
            }}
          >
            {s}
          </button>
        ))}
        <button onClick={() => save('sample-facts.json', demoSnapshot())}>
          <Download /> תבנית
        </button>
        <label className="btn">
          <FileUp /> טעינת JSON
          <input
            type="file"
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                if (f.size > 2e6) throw Error('עד 2MB')
                load(parseSnapshot(JSON.parse(await f.text())))
                set(3)
                warn('')
              } catch (err) {
                warn(
                  'הקובץ לא נטען. הממצאים הקודמים מוצגים. ' +
                    (err instanceof SyntaxError ? 'מבנה JSON אינו תקין.' : (err as Error).message),
                )
              }
            }}
          />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      <p className="caption">
        {n === 3 ? 'מקור הנתונים הוא הקובץ שהעליתם.' : 'נתונים מדומים בלבד.'}{' '}
        {n === 0
          ? 'אותו שיעור של 85% עובר ב־8.8 ונכשל ב־8.1. הכיסוי מחושב לפני עיגול.'
          : n === 2
            ? 'הסרנו דיווח מבלי להסיר את הנכס מהמלאי. ב־8.8 הוא יכול לשנות את ההכרעה, וב־8.1 גם המקרה הטוב ביותר אינו מספיק.'
            : ''}
      </p>
      <div className="report box">
        {results.map((r) => (
          <div key={r.id} className="measure">
            <div>
              <button className="link" onClick={() => open(r.id)}>
                <bdi>{r.id}</bdi> {r.label} <ArrowLeft />
              </button>
              <p>{r.rule}</p>
            </div>
            <div>
              <strong dir="ltr">
                {r.yes} / {r.total}
              </strong>
              <p>{r.total ? ((100 * r.yes) / r.total).toFixed(1) + '% חיוביים' : 'אין רשומות'}</p>
            </div>
            <div>
              <b className={'chip ' + r.result}>{colors[r.result]}</b>
              <p>
                {r.no.length} חריגים · {r.unknown.length} לא ידועים
              </p>
            </div>
            {(!!r.no.length || !!r.unknown.length) && (
              <details>
                <summary>פירוט מזהים</summary>
                {r.no.length > 0 && (
                  <p>
                    חריגים · <bdi>{r.no.join(', ')}</bdi>
                  </p>
                )}
                {r.unknown.length > 0 && (
                  <p>
                    מידע חסר · <bdi>{r.unknown.join(', ')}</bdi>
                  </p>
                )}
              </details>
            )}
          </div>
        ))}
      </div>
      <div className="tools">
        <button
          onClick={() =>
            save('ControlPilot-results.json', { type: scenarios[n], asOf: data.asOf, results })
          }
        >
          <Download /> ייצוא תוצאות
        </button>
      </div>
      <details className="box readme">
        <summary>מה צריך להביא ממערכות הארגון ואיך קוראים את התוצאות?</summary>
        <p>
          הורידו את התבנית, החליפו את הערכים והשתמשו במזהים בדויים. כל מקור חייב לייצג את אותו תחום
          ותאריך חתך. הערך null פירושו שאין דיווח. אם אין אוכלוסייה, אין הכרעה.
        </p>
        <p>
          <bdi>inventory</bdi> הוא מלאי הייחוס. <bdi>observations</bdi> הוא איחוד דוחות ניהול נפרד. 2.2
          משווה מזהה וסוג בשני הכיוונים. זהו חלק המכשירים של המלאי בלבד. היעדר רשומה באחד הצדדים הוא פער
          בסנכרון, ומצב ההגנה של אותו מכשיר נשאר לא ידוע.
        </p>
        <p>
          ב־8.1, 8.4 ו־8.8 המכנה בדוגמה הוא כלל הניידים, התחנות והשרתים במלאי. יש לתקף את אוכלוסיית היעד
          ואת אמינות הדיווחים. ב־8.8 הדוגמה בוחנת הפצה מוגדרת אחת. בפריסה אמיתית יש לבחון בנפרד גם תוכנות
          וציוד נוסף. ב־8.7 נכללים ניידים ומדיה חיצונית בלבד.
        </p>
        <p>
          ב־8.9 נספרת רשומה אחת לכל פריט תוכנה שהוגדר במלאי. <bdi>supportedThrough</bdi> הוא יום התמיכה
          האחרון, כולל. דירוג התמיכה לבדו לא בודק חריגים. ב־8.4 מצב הגרסה מחושב מראש במקור לפי חודש
          קלנדרי.
        </p>
        <p>
          שדות מרווחי הזמן מתארים מרווח מרבי בדקות בחלון מדידה מלא, כולל קצוות. אין להסיק מרווח מתאריך
          עדכון אחרון יחיד. בהיעדר היסטוריה מספקת משתמשים ב־null. ב־9.3 מדווחים על מספר מנועים כולל ועל
          מספר מנועים בלתי תלויים שחתימותיהם עדכניות עד שש שעות.
        </p>
        <p>
          אם שיעור התוצאות החיוביות כבר עומד בסף, התנאי מתקיים. אם גם הוספת כל החסרים לחיוביים לא תספיק,
          יש פער. בכל מקרה ביניים נדרשים נתונים נוספים.
        </p>
      </details>
      <details className="box readme">
        <summary>עיון בקלט הנוכחי</summary>
        <pre dir="ltr">{JSON.stringify(data, null, 2)}</pre>
      </details>
    </div>
  )
}
function App() {
  const [bank, choose] = useState(false),
    [section, scope] = useState(''),
    [grade, select] = useState('A'),
    [query, search] = useState(''),
    [id, pick] = useState('8.4'),
    [test, trial] = useState(false)
  const rows = all.filter((r) => r.bank === bank)
  const list = rows.filter((r) => !section || r.section === section)
  const subset = list.filter(
    (r) =>
      (!grade ||
        grade === r.grade ||
        (grade === 'run' && autoIds.has(r.id)) ||
        (grade === 'diff' && r.model !== r.grade) ||
        (grade === 'both' && r.grade === 'A' && r.model === 'A')) &&
      [r.id, r.title, r.source, r.check, r.question, r.depth]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const x = subset.find((r) => r.id === id) || subset[0]
  const count = (g: Grade) => list.filter((r) => r.grade === g).length
  const open = (v: string) => {
    pick(v)
    select('')
    scope('')
    search('')
    trial(false)
    window.scrollTo(0, 0)
  }
  const change = (k: string) => {
    select(k)
    pick('')
    search('')
  }
  const profile = bank ? 'מודול בנקאי' : 'שאלון כללי'
  return (
    <>
      <header>
        <div className="wrap bar">
          <div className="brand" dir="ltr">
            <span>
              <ShieldCheck />
            </span>
            ControlPilot
          </div>
          <nav>
            <button className={!test ? 'active' : ''} onClick={() => trial(false)}>
              <Layers /> מפת הבקרות
            </button>
            <button
              className={test ? 'active' : ''}
              onClick={() => {
                trial(true)
                window.scrollTo(0, 0)
              }}
            >
              <Cpu /> הדגמה בקוד · 8
            </button>
          </nav>
        </div>
      </header>
      <main className="wrap">
        <div className="heading">
          <div>
            <div className="eyebrow">שרשרת אספקה · שאלון 1.4</div>
            <h1>{test ? 'בדיקות על נתוני מערכת' : 'מה אפשר לבדוק בקוד?'}</h1>
          </div>
          {!test && (
            <div className="tools">
              <select
                aria-label="גיליון"
                value={bank ? 'bank' : 'general'}
                onChange={(e) => {
                  choose(e.target.value === 'bank')
                  pick('')
                }}
              >
                <option value="general">שאלון כללי · 95</option>
                <option value="bank">מודול בנקאי · 91</option>
              </select>
              <select
                aria-label="סוג התקשרות"
                value={section}
                onChange={(e) => {
                  scope(e.target.value)
                  pick('')
                }}
              >
                <option value="">כל סוגי ההתקשרות</option>
                {[...new Set(rows.map((r) => r.section))].map((s) => (
                  <option key={s} value={s}>
                    {s} · {rows.filter((r) => r.section === s).length}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        <div hidden={!test}>
          <Lab open={open} />
        </div>
        {!test && (
          <>
            <div className="summaryCards">
              {groups.map((g) => (
                <button key={g} aria-pressed={grade === g} onClick={() => change(g)}>
                  <strong>{count(g)}</strong>
                  <div>
                    <b>{labels[g]}</b>
                    <p>{notes[g]}</p>
                  </div>
                </button>
              ))}
            </div>
            <div className="tools filters">
              <button aria-pressed={!grade} onClick={() => change('')}>
                הכול · {list.length}
              </button>
              <button aria-pressed={grade === 'both'} onClick={() => change('both')}>
                גבוה גם ב־9B · {list.filter((r) => r.model === 'A' && r.grade === 'A').length}
              </button>
              <button aria-pressed={grade === 'diff'} onClick={() => change('diff')}>
                מחלוקת עם 9B · {list.filter((r) => r.model !== r.grade).length}
              </button>
              <button aria-pressed={grade === 'run'} onClick={() => change('run')}>
                מומש בדמו · {list.filter((r) => autoIds.has(r.id)).length}
              </button>
              <label className="search">
                <Search />
                <input
                  type="search"
                  aria-label="חיפוש"
                  placeholder="חיפוש בסינון הנוכחי"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
            </div>
            <div className="mapGrid">
              <section className="box">
                <div className="sectionTitle">
                  <h3>בקרות · {subset.length}</h3>
                  <button
                    className="link"
                    onClick={() => {
                      change('')
                      scope('')
                    }}
                  >
                    ניקוי סינון
                  </button>
                </div>
                <div className="items" key={grade + section + profile + query}>
                  {subset.map((r) => (
                    <button key={r.id} aria-pressed={r === x} onClick={() => pick(r.id)}>
                      <bdi>{r.id}</bdi>
                      <span>{r.title}</span>
                      {autoIds.has(r.id) && <Cpu />}
                    </button>
                  ))}
                </div>
              </section>
              {x ? (
                <article className="box detail" key={x.id + profile}>
                  <div className="caption">
                    {profile} · {x.section} · שורה {x.row}
                  </div>
                  <h2>
                    <bdi>{x.id}</bdi> · {x.title}
                  </h2>
                  <div className="tools">
                    <b className="chip met">הערכה הנדסית · {labels[x.grade]}</b>
                    <b className={'chip ' + (x.model === x.grade ? 'other' : 'unknown')}>
                      Qwen 9B · {labels[x.model]}
                    </b>
                  </div>
                  <section className="focus">
                    <b>מה אפשר למכן</b>
                    <p>{x.check}</p>
                    <b>מאיפה נקבל נתונים</b>
                    <p>{x.source}</p>
                  </section>
                  <h3>
                    <CircleHelp /> מה נשאר לבירור
                  </h3>
                  <p>{x.limit}</p>
                  {x.extra && <p className="variant">{x.extra}</p>}
                  {autoIds.has(x.id) && (
                    <button
                      className="primary"
                      onClick={() => {
                        trial(true)
                        window.scrollTo(0, 0)
                      }}
                    >
                      <Cpu /> מעבר להדגמת התנאי בקוד
                    </button>
                  )}
                  <div className="src">
                    <b>שאלת המקור · G{x.row}</b>
                    <p>{x.question}</p>
                    <b>עומק היישום · I{x.row}</b>
                    <p>{x.depth}</p>
                  </div>
                  {[
                    ['H', 'דגשים ליישום', x.notes],
                    ['J', 'ראיות', x.evidence],
                    ['K', 'דגשים לבדיקה חיצונית', x.review],
                  ].map(([col, title, text]) => (
                    <details key={col}>
                      <summary>
                        {title} · {col + x.row}
                        <ChevronDown />
                      </summary>
                      <p>{text || 'לא צוין'}</p>
                    </details>
                  ))}
                </article>
              ) : (
                <div className="box detail">אין תוצאות בסינון הנוכחי.</div>
              )}
            </div>
            <details className="box readme">
              <summary>איך נקבע הסיווג ומה משמעות ההשוואה ל־9B?</summary>
              <p>
                הערכה הנדסית לצורך תכנון המוצר, לפי שאלה ועומק יישום ובהתחשב גם בראיות הנלוות. מיכון גבוה
                מניח נתוני מערכת נגישים, שלמים ומורשים, ומציין תנאי מרכזי שניתן להכריע בו באמצעות קוד.
                מיכון חלקי כולל חישובים ממערכות תפעוליות ועסקיות, כגון רישומי הדרכה. סיוע בקריאת מסמך
                בלבד נשאר בקטגוריה האנושית. אף סיווג אינו אישור עמידה.
              </p>
              <p>
                המודל המקומי Qwen3.5 9B קיבל רק את השאלה ואת עומק היישום. 132 זוגות ייחודיים נותחו עבור
                186 שורות. הוא לא קיבל את המיפוי ההנדסי. ההבדלים מסמנים היכן כדאי לחזור למקור. השוואת
                מספר בקרה בין גיליונות אינה מוכיחה שקילות.
              </p>
              <p>
                יש לסנן לפי סוג ההתקשרות ולבחון את רמת הסיכון הרלוונטית לפני הפעלה. מונה הבקרות אינו
                אומדן לשעות שנחסכו. הסימון ״מומש בדמו״ מתייחס לשמונה הבדיקות בקובץ זה.
              </p>
            </details>
            <div className="tools">
              <button onClick={() => save('control-map.json', subset)}>
                <Download /> ייצוא השורות המסוננות
              </button>
            </div>
          </>
        )}
        <footer>
          <span>
            <ShieldCheck /> דוח מקומי · מכיל טקסט מהשאלון · לשימוש פנימי
          </span>
        </footer>
      </main>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)

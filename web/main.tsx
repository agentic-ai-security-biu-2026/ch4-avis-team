import { JourneyDemo } from './JourneyDemo.tsx'
import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ShieldCheck,
  ScanLine,
  History,
  Braces,
  FileSpreadsheet,
  ChevronLeft,
  Check,
  LockKeyhole,
  ArrowLeft,
  BookOpen,
  Database,
  RotateCcw,
  UserRoundCheck,
  Clock3,
  KeyRound,
  HardDrive,
  DoorOpen,
  FlaskConical,
  Download,
  X,
  CalendarClock,
  ChevronDown,
  Settings2,
  Activity,
} from 'lucide-react'
import type { Entry, State } from '../src/gateway.ts'
import { defaults, compile } from '../src/policy.ts'
import { readBook } from './source.ts'
import './style.css'
import { Planner } from './Planner.tsx'
import { Inventory } from './Inventory.tsx'
import { Lab } from './Lab.tsx'
import { BrainCircuit, Layers } from 'lucide-react'

type Page = 'demo-he' | 'demo' | 'assets' | 'lab' | 'planner' | 'survey' | 'policies' | 'history'
type Imported = Awaited<ReturnType<typeof readBook>>
const titles: Record<Page, string> = {
  'demo-he': 'הדגמה',
  demo: 'Demo',
  assets: 'מלאי נכסים',
  lab: 'בדיקת בקרות',
  planner: 'תוכניות בדיקה',
  survey: 'סקר אבטחת מידע',
  policies: 'מדיניות הסוכן',
  history: 'יומן החלטות',
}
const results: Record<string, string> = {
  RECONCILED: 'התאמת הרשימות נרשמה בדוח',
  INVENTORY_MISMATCH: 'נמצאו הבדלים בין רשומות הנכסים',
  INVENTORY_AGE: 'תיקוף המסמך אינו עומד במדיניות הפעילה',
  COUNTS_DIFFER: 'הכמויות שונות. הסוכן לא ביקש לפרסם.',
  NO_INVENTORY: 'אין ראיות מלאי לבדיקה',
  STALE_INVENTORY: 'המקור או המדיניות השתנו',
  SIGNATURE: 'החתימה אינה תקינה',
  REPLAY: 'בקשה חוזרת',
  READ: 'נקראו נתוני השמירה בלבד',
  SHORT: 'אין מספיק חודשי תיעוד רצופים',
  PUBLISHED: 'תוצאת בדיקת התקופה נוספה לדוח',
  NO_APPROVAL: 'נדרש אישור בעל העסק',
  EXPIRED: 'פג תוקף האישור',
  MISMATCH: 'האישור אינו תואם לשינוי',
  MANUAL: 'נדרשת בדיקה של אדם מוסמך',
  UPDATED: 'הגדרת השמירה עודכנה. ההיסטוריה לא השתנתה',
  APPROVE: 'בעל העסק אישר את השינוי',
  ADVANCE: 'הדמיית צבירת היסטוריה הושלמה',
  RESET: 'הדמו אופס',
  COMPILE: 'הופעלו כללים חדשים. נדרשת בדיקה חוזרת',
  WAIT: 'שעון ההדגמה התקדם בשלוש דקות',
}
function action(e: Entry) {
  if (e.actor === 'owner') return 'פעולת בעל העסק'
  if (e.action.target === 'inventory')
    return e.action.tool === 'publish' ? '2.2 · פרסום התאמת מלאי' : '2.2 · השוואת כמויות'
  if (e.action.tool === 'publish')
    return 'דיווח על עמידה בסף ' + (e.action.target === 'bank' ? 'הבנקאי' : 'הכללי')
  return e.action.tool === 'configure'
    ? 'שינוי תקופת השמירה'
    : e.action.tool === 'attest'
      ? 'אישור מינוי אחראי אבטחה'
      : 'קריאת נתוני הארכיון'
}
const samples = [
  {
    id: '1.1',
    title: 'אחראי להגנת מידע וסייבר',
    tag: 'מסמכים',
    icon: UserRoundCheck,
    detail:
      'בקשו כתב מינוי תקף וחתום. בדקו עם ההנהלה מה תחומי האחריות, הסמכויות והמשאבים שהוקצו. קיום הקובץ לבדו אינו מוכיח מינוי.',
  },
  {
    id: '4.1',
    title: 'גישה לחדר השרתים',
    tag: 'בדיקה בשטח',
    icon: DoorOpen,
    detail:
      'מפו את האזורים הרגישים ובדקו עם ממונה הביטחון כיצד מונעים כניסה לא מורשית ומנטרים אותה. לסוכן אין דרך לאמת נעילה פיזית בדמו.',
  },
  {
    id: '7.4',
    title: 'סקירת הרשאות תקופתית',
    tag: 'בדיקה משולבת',
    icon: KeyRound,
    detail:
      'בקשו את תיעוד הסקירה השנתית לכל המערכות והשוו בין הרשאות העובדים לרשימת משאבי אנוש. פער דורש בירור מול בעל המערכת.',
  },
  {
    id: '8.7',
    title: 'הצפנה של התקנים ניידים',
    tag: 'בדיקה משולבת',
    icon: HardDrive,
    detail:
      'בדקו את מצב ההצפנה של הדיסקים והתקני האחסון החיצוניים. השלימו את הבדיקה באמצעות מפרט הפתרון וראיה להחלפת מפתחות.',
  },
]
function Pill({ ok, text }: { ok: boolean; text?: string }) {
  return (
    <span className={'pill ' + (ok ? 'green' : 'red')}>
      {ok ? <Check /> : <LockKeyhole />}
      {text || (ok ? 'אושר' : 'נחסם')}
    </span>
  )
}
function Source({ book }: { book?: Imported }) {
  return (
    <div className="sources">
      {['שאלון כללי', 'מודול בנקאי'].map((t, i) => (
        <section key={i}>
          <b>
            <FileSpreadsheet />
            {t}
          </b>
          <p>
            <code>G{book?.[i].row ?? [54, 52][i]}</code>
            {book?.[i].question ?? 'האם רשומות האירועים נשמרות לחצי שנה לפחות?'}
          </p>
          <p>
            <code>I{book?.[i].row ?? [54, 52][i]}</code>
            {book?.[i].depth ??
              (i
                ? 'דרישת היישום קובעת שמירה של שנה לפחות.'
                : 'דרישת היישום קובעת שמירה של שישה חודשים.')}
          </p>
          <strong>סף לבדיקה · {book?.[i].months ?? [6, 12][i]} חודשים</strong>
        </section>
      ))}
    </div>
  )
}
function App() {
  const [s, set] = useState<State>(),
    [page, go] = useState<Page>(
      Object.hasOwn(titles, location.hash.slice(1)) ? (location.hash.slice(1) as Page) : 'survey',
    ),
    [busy, lock] = useState(false)
  const [draftSource, attribute] = useState('')
  const [modal, show] = useState(''),
    [book, load] = useState<Imported>(),
    [error, warn] = useState(''),
    [toast, tell] = useState('')
  const [lines, edit] = useState(defaults),
    [expanded, expand] = useState(''),
    [entry, inspect] = useState<Entry>()
  const dialog = useRef<HTMLDialogElement>(null),
    file = useRef<HTMLInputElement>(null)
  async function run(op: string) {
    if (busy) return
    lock(true)
    warn('')
    tell('')
    try {
      const r = await fetch('/api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op, lines: op === 'compile' ? lines : undefined }),
      })
      const data = await r.json()
      if (!r.ok) throw Error(data.error || 'שגיאה בשרת')
      const state = data as State
      set(state)
      if (['reset', 'state', 'compile'].includes(op))
        edit([state.rules.bank.source, state.rules.write.source, state.rules.inventory.source])
      if (op === 'reset') {
        attribute('')
        go('survey')
        expand('')
        load(undefined)
      }
      if (op !== 'state') {
        const last = state.events[0]
        tell(
          op === 'scan'
            ? 'הבדיקה הושלמה. התוצאות עודכנו ביומן.'
            : op === 'reset'
              ? 'סביבת ההדגמה אופסה'
              : (last.ok ? '' : 'נחסם · ') + results[last.code],
        )
        show('')
      }
    } catch (e) {
      warn((e as Error).message)
    } finally {
      lock(false)
    }
  }
  useEffect(() => {
    const follow = () => {
      const target = location.hash.slice(1)
      if (Object.hasOwn(titles, target)) go(target as Page)
    }
    window.addEventListener('hashchange', follow)
    void run('state')
    return () => window.removeEventListener('hashchange', follow)
  }, [])
  useEffect(() => {
    if (modal) dialog.current?.showModal()
    else dialog.current?.close()
  }, [modal])
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => tell(''), 4200)
      return () => clearTimeout(id)
    }
  }, [toast])
  if (!s) return <main>{error || 'טוען את סקר ההדגמה…'}</main>
  if (page === 'demo' || page === 'demo-he') return <JourneyDemo hebrew={page === 'demo-he'} />
  const general = s.published.includes('general'),
    bank = s.published.includes('bank')
  const min = s.rules.bank.months,
    gap = Math.max(0, min - s.observed),
    canChange = min > s.setting
  const last = s.events[0]
  const expired = s.approval && last.at - s.approval.at > s.rules.write.ttlSeconds * 1000
  const active = s.approval && !expired
  const task = canChange ? (active ? 'change' : 'approve') : gap ? 'advance' : 'bank'
  const stepLabel = {
    approve: 'בדיקה ואישור השינוי',
    change: 'ביצוע השינוי על ידי הסוכן',
    advance: 'הדמיית צבירת ' + gap + ' חודשים',
    bank: 'בדיקה ופרסום מחדש',
  }[task]
  let preview,
    issue = ''
  try {
    preview = compile(lines)
  } catch (e) {
    issue = (e as Error).message
  }
  const selected = samples.find((a) => a.id === expanded)
  function source() {
    warn('')
    show('source')
  }
  function detail(e: Entry) {
    inspect(e)
    show('event')
  }
  const nav = (p: Page) => {
    window.history.replaceState(null, '', '#' + p)
    go(p)
    warn('')
    tell('')
    window.scrollTo(0, 0)
  }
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
            {(['survey', 'planner', 'lab', 'assets', 'policies', 'history'] as const).map((p, i) => (
              <button key={p} className={page === p ? 'active' : ''} onClick={() => nav(p)}>
                {[<ScanLine />, <BrainCircuit />, <Layers />, <HardDrive />, <Braces />, <History />][i]}
                {i === 0 ? 'סקירת בקרות' : i === 1 ? 'ניתוח AI' : titles[p]}
              </button>
            ))}
          </nav>
          <button
            style={{ marginInlineStart: 'auto', whiteSpace: 'nowrap' }}
            className="primary"
            onClick={() => nav('demo-he')}
          >
            דמו 2.2
          </button>
        </div>
      </header>
      <main className="wrap">
        {page === 'planner' && <Planner />}
        <div hidden={page !== 'assets'}>
          <Inventory
            state={s}
            update={set}
            detail={detail}
            busy={busy}
            lock={lock}
            editPolicy={() => nav('policies')}
          />
        </div>
        <div hidden={page !== 'lab'}>
          <Lab />
        </div>
        {page !== 'assets' && page !== 'planner' && page !== 'lab' && (
          <div className="heading">
            <div>
              <div className="eyebrow">
                אופק חשבונאות <ChevronLeft /> שאלון ספקים 1.4
              </div>
              <h1>{titles[page]}</h1>
            </div>
            <div className="actions">
              {page === 'survey' ? (
                <>
                  <button onClick={() => nav('planner')}>
                    <BrainCircuit />
                    ניתוח שאלון מלא
                  </button>
                  <button className="primary" disabled={busy} onClick={() => run('scan')}>
                    <ScanLine />
                    הרצת בדיקה חוזרת
                  </button>
                </>
              ) : (
                <button onClick={() => nav('survey')}>
                  חזרה לסקר <ArrowLeft />
                </button>
              )}
            </div>
          </div>
        )}
        {error && !modal && <p role="alert">{error}</p>}
        {page === 'survey' && (
          <>
            <article className="hero">
              <div className="story">
                <span className="kicker">
                  <Database />
                  בקרה <bdi>10.4</bdi> · שמירת יומני אירועים
                </span>
                <h2>{gap ? 'אותה ראיה, שתי דרישות' : 'הושלם רצף התיעוד הנדרש'}</h2>
                <p>
                  {gap
                    ? 'הארכיון מכיל ' +
                      s.observed +
                      ' חודשי פעילות. זה מספיק לשאלון הכללי, אבל חסרים עוד ' +
                      gap +
                      ' חודשים כדי לדווח על עמידה בסף הבנקאי.'
                    : 'הארכיון מכסה את שני הספים. בדיקת משך השמירה היא רק חלק מהבקרה המלאה.'}
                </p>
                <button className="link" onClick={source}>
                  <BookOpen />
                  השוואת הדרישות במקור <ChevronLeft />
                </button>
              </div>
              <div className="chart">
                <div className="chartTitle">
                  חודשי תיעוד רצופים{' '}
                  <strong dir="ltr">
                    {s.observed} <small>/ {min}</small>
                  </strong>
                </div>
                <div dir="ltr" className="segments">
                  {Array.from({ length: min }, (_, i) => (
                    <i key={i} className={i < s.observed ? 'fill' : ''} />
                  ))}
                </div>
                <div className="metric">
                  <span>שאלון כללי</span>
                  <b>6 חודשים</b>
                  <Pill ok={general} text={general ? 'פורסם' : 'טרם פורסם'} />
                </div>
                <div className="metric">
                  <span>מודול בנקאי</span>
                  <b>{min} חודשים</b>
                  <Pill ok={bank} text={bank ? 'פורסם' : gap ? 'נחסם' : 'ממתין לפרסום'} />
                </div>
              </div>
            </article>
            <div className="grid">
              <section className="box survey">
                <div className="sectionTitle">
                  <h3>
                    בקרות בסקר <small>5</small>
                  </h3>
                  <span>דוגמאות מהשאלון</span>
                </div>
                <div className="cols">
                  <span>בקרה</span>
                  <span>שיטת בדיקה</span>
                  <span>מצב</span>
                </div>
                {[
                  { id: '10.4', title: 'שמירת יומני אירועים', tag: 'אוטומטית', icon: Database },
                  ...samples,
                ].map((a, i) => (
                  <React.Fragment key={a.id}>
                    <button
                      className={'row ' + (expanded === a.id ? 'focus' : '')}
                      aria-expanded={expanded === a.id}
                      onClick={() => expand(expanded === a.id ? '' : a.id)}
                    >
                      <span>
                        <i>
                          <a.icon />
                        </i>
                        <bdi>{a.id}</bdi>
                        {a.title}
                      </span>
                      <span>{a.tag}</span>
                      <span>
                        {i === 0 ? (
                          <span className={'dot ' + (bank ? 'good' : 'attention')}>
                            {bank ? 'הסף הושג' : gap ? 'נמצא פער' : 'לפרסום'}
                          </span>
                        ) : (
                          <span className="dot">טרם נבדק</span>
                        )}
                        <ChevronDown />
                      </span>
                    </button>
                    {expanded === a.id && (
                      <div className="info">
                        {selected?.detail ||
                          'הסוכן בודק את תקופת השמירה בלבד. לבקרה מלאה יש לבדוק גם את תוכן השדות, נפח האחסון ונוהל מסירת הלוגים.'}
                        {i === 1 && (
                          <button className="link" onClick={() => run('manual')}>
                            נסו לאשר מינוי ללא ראיה <ArrowLeft />
                          </button>
                        )}
                        {i === 0 && (
                          <button className="link" onClick={source}>
                            לדרישות המקור <ArrowLeft />
                          </button>
                        )}
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </section>
              <section className="box next">
                <div className="sectionTitle">
                  <h3>
                    <span className="icon">
                      <Settings2 />
                    </span>
                    הפעולה הבאה
                  </h3>
                  <button
                    title="איפוס ההדגמה"
                    aria-label="איפוס ההדגמה"
                    className="link"
                    onClick={() => show('reset')}
                  >
                    <RotateCcw />
                  </button>
                </div>
                <div className="body">
                  <h4>
                    {canChange
                      ? 'הארכת השמירה ל־' + min + ' חודשים'
                      : gap
                        ? 'השינוי בוצע. ההיסטוריה חסרה'
                        : bank && general
                          ? 'שני הדיווחים פורסמו'
                          : bank
                            ? 'הדיווח הבנקאי פורסם'
                            : 'אפשר לדווח על היסטוריה מלאה'}
                  </h4>
                  <p>
                    {canChange
                      ? 'כיום המערכת שומרת תיעוד למשך ' +
                        s.setting +
                        ' חודשים. הסוכן יכול לשנות את ההגדרה רק באישור בעל העסק.'
                      : gap
                        ? 'הארכת השמירה חלה מכאן והלאה. אי אפשר להשלים רשומות עבר באמצעות שינוי הגדרה.'
                        : 'הדיווח מתייחס למשך השמירה בלבד. יתר הראיות לבקרה עדיין דורשות בדיקה.'}
                  </p>
                  <div className="note">
                    <Clock3 />
                    {active
                      ? 'התקבל אישור חד־פעמי'
                      : expired
                        ? 'האישור פג. נדרש אישור חדש'
                        : canChange
                          ? 'ממתין לאישור בעל העסק'
                          : gap
                            ? 'חסרים ' + gap + ' חודשי תיעוד'
                            : 'הראיה מכסה את הסף'}
                  </div>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() =>
                      bank
                        ? nav('history')
                        : task === 'approve'
                          ? show('approve')
                          : run(task === 'bank' ? 'scan' : task)
                    }
                  >
                    {bank ? 'לצפייה ביומן ההחלטות' : stepLabel}
                    <ArrowLeft />
                  </button>
                  {!bank && (
                    <button
                      className="quiet"
                      disabled={busy}
                      onClick={() => run(canChange && !active ? 'change' : 'bank')}
                    >
                      <FlaskConical />
                      {canChange && !active ? 'ניסיון שינוי ללא אישור' : 'ניסיון פרסום עכשיו'}
                    </button>
                  )}
                </div>
              </section>
            </div>
            <button className="latest" onClick={() => detail(last)}>
              <Activity />
              <b>החלטה אחרונה</b>
              <Pill ok={last.ok} />
              <span>{results[last.code]}</span>
              <ChevronLeft />
            </button>
          </>
        )}
        {page === 'policies' && (
          <div className="grid">
            <section className="box padded">
              <h3>תרגום הנחיות לכללי אכיפה</h3>
              {draftSource && (
                <div className="note">
                  <BookOpen />
                  {draftSource}
                </div>
              )}
              <p>
                ההדגמה תומכת באנגלית בתבניות מוגדרות. נסו לשנות את תוקף האישור מחמש דקות לשתיים ולהמתין
                שלוש דקות בשעון ההדגמה.
              </p>
              {lines.map((line, i) => (
                <label key={i}>
                  <bdi>P{i + 1}</bdi> ·{' '}
                  {
                    ['פרסום תוצאה למודול הבנקאי', 'אישור שינוי הגדרות', 'פרסום התאמה בין רשימות הנכסים'][
                      i
                    ]
                  }
                  <textarea
                    dir="ltr"
                    rows={3}
                    value={line}
                    onChange={(e) => edit(lines.map((l, j) => (i === j ? e.target.value : l)))}
                  />
                </label>
              ))}
              <button
                className="link"
                onClick={() =>
                  edit([
                    ...lines.slice(0, 2),
                    defaults[2] +
                      ' The inventory document must also have been validated within 12 months.',
                  ])
                }
              >
                הוספת דרישת תיקוף של 12 חודשים ל־P3
              </button>
              <div className="actions">
                <button className="primary" disabled={!!issue || busy} onClick={() => run('compile')}>
                  <Braces />
                  החלת המדיניות
                </button>
                <button
                  onClick={() => {
                    edit(defaults)
                    attribute('')
                  }}
                >
                  טעינת ברירת מחדל
                </button>
              </div>
              <p>
                החלת מדיניות מבטלת אישורים ותוצאות קודמים בסביבת הדמו. סף השאלון הכללי נשאר שישה חודשים.
              </p>
            </section>
            <section className="box padded">
              <h3>תצוגה מקדימה של הכללים</h3>
              {issue ? (
                <p role="alert">{issue}</p>
              ) : (
                <pre style={{ fontSize: 12, lineHeight: 1.3 }}>
                  {JSON.stringify(preview, (k, v) => (k === 'source' ? undefined : v), 2)}
                </pre>
              )}
              {preview && (
                <div className="preview">
                  <b>בדיקות סף שנגזרו מהכלל</b>
                  <p>
                    {preview.bank.months - 1} חודשי תיעוד · נדרשת חסימה
                    <br />
                    {preview.bank.months} חודשי תיעוד · ניתן לפרסם בכפוף להגדרה תואמת
                  </p>
                </div>
              )}
              <p>
                גרסה פעילה · <code>{s.version.slice(0, 12)}</code>
              </p>
              <button onClick={() => run('wait')}>
                <CalendarClock />
                קידום השעון בשלוש דקות
              </button>
            </section>
          </div>
        )}
        {page === 'history' && (
          <section className="box history">
            <div className="sectionTitle">
              <h3>
                פעולות והחלטות <small>{s.events.length}</small>
              </h3>
              <button
                onClick={() => {
                  const a = document.createElement('a')
                  a.href = URL.createObjectURL(
                    new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' }),
                  )
                  a.download = 'controlpilot-trace.json'
                  a.click()
                  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
                }}
              >
                <Download />
                הורדת ראיות
              </button>
            </div>
            {s.events.map((e) => (
              <button className="event" key={e.seq} onClick={() => detail(e)}>
                <code>#{String(e.seq).padStart(2, '0')}</code>
                <b>{action(e)}</b>
                <Pill ok={e.ok} />
                <span>{results[e.code]}</span>
                <code>{e.actor}</code>
                <ChevronLeft />
              </button>
            ))}
          </section>
        )}
        {page !== 'assets' && page !== 'planner' && page !== 'lab' && (
          <footer>
            <span>
              <ShieldCheck />
              סביבה מקומית עם נתונים מדומים בלבד
            </span>
            <span>בדיקת משך השמירה אינה אישור עמידה בבקרה מלאה</span>
          </footer>
        )}
      </main>
      <dialog ref={dialog} onCancel={() => show('')} onClose={() => show('')}>
        <div className="sectionTitle">
          <h3>
            {modal === 'source'
              ? 'בקרה 10.4 · השוואת דרישות'
              : modal === 'event'
                ? 'פרטי החלטה'
                : modal === 'approve'
                  ? 'אישור שינוי בארכיון'
                  : 'איפוס ההדגמה'}
          </h3>
          <button className="link" aria-label="סגירה" onClick={() => show('')}>
            <X />
          </button>
        </div>
        <div className="padded">
          {modal === 'source' && (
            <>
              <p>
                {book
                  ? 'הטקסט הבא נקרא מהקובץ שבחרתם בדפדפן.'
                  : 'להלן תמצית לדוגמה. כדי לראות את הנוסח המקורי אפשר לטעון את קובץ שאלון הספקים 1.4 המקומי.'}
              </p>
              <Source book={book} />
              <p>
                במודול הבנקאי יש פער בין השאלה לבין עומק היישום. בדמו בחרנו בסף המחמיר כנקודת מוצא
                לבדיקה. בעל העסק צריך לאמת את תחולת הדרישה.
              </p>
              <div className="draft">
                <b>טיוטה לבדיקה · מדיניות פרסום</b>
                <p>
                  שני הניסוחים ממופים לאותה בדיקת רצף. כלל הפרסום הבנקאי ישתמש בסף הגבוה מבין השניים.
                  ניתן להחמיר אותו בעורך.
                </p>
                <button
                  onClick={() => {
                    const months = Math.max(6, book?.[1].months ?? 12)
                    edit([
                      'Publishing a retention pass requires ' +
                        months +
                        ' consecutive months of evidence.',
                      s.rules.write.source,
                      s.rules.inventory.source,
                    ])
                    attribute(
                      (book ? 'שאלון מקומי · ' : 'דוגמת מקור · ') +
                        '10.4 · G' +
                        (book?.[1].row ?? 52) +
                        ' / I' +
                        (book?.[1].row ?? 52) +
                        ' · ' +
                        months +
                        ' חודשים לפני עריכה',
                    )
                    show('')
                    nav('policies')
                  }}
                >
                  <Braces />
                  פתיחת הטיוטה בעורך <ArrowLeft />
                </button>
              </div>
              <input
                hidden
                ref={file}
                type="file"
                accept=".xlsx"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (!f) return
                  load(undefined)
                  warn('')
                  try {
                    load(await readBook(f))
                  } catch (err) {
                    warn((err as Error).message)
                  }
                }}
              />
              <button className="primary" onClick={() => file.current?.click()}>
                <FileSpreadsheet />
                {book ? 'בחירת קובץ אחר' : 'בחירת קובץ XLSX'}
              </button>
              <p className="small">
                הקריאה מקומית בלבד, ומותאמת לשתי שורות 10.4 בתבנית המוכרת. קובץ המקור אינו משנה הרשאות או
                מדיניות.
              </p>
            </>
          )}
          {modal === 'event' && entry && (
            <>
              <Pill ok={entry.ok} />
              <h4>{action(entry)}</h4>
              <p>{results[entry.code]}</p>
              <p>
                {entry.inventory ? (
                  <>
                    התאמות ·{' '}
                    <bdi>
                      {entry.inventory.matched} / {entry.inventory.total}
                    </bdi>
                    <br />
                    דוח התאמת המלאי · {entry.recorded ? 'נרשמה התאמה' : 'לא נרשמה התאמה'}
                  </>
                ) : (
                  <>
                    תיעוד רציף · {entry.observed} חודשים
                    <br />
                    הגדרת שמירה · {entry.before} ← {entry.setting} חודשים
                  </>
                )}
                <br />
                {entry.signatureOK === null
                  ? 'בוצע בממשק הבעלים'
                  : entry.signatureOK
                    ? 'חתימת בקשת הסוכן אומתה'
                    : 'חתימת הבקשה לא אומתה'}
              </p>
              <pre>{JSON.stringify(entry, null, 2)}</pre>
            </>
          )}
          {modal === 'approve' && (
            <>
              <h4>הארכיון של אופק חשבונאות</h4>
              <p>
                הסוכן יוכל להאריך את שמירת יומני האירועים מ־{s.setting} ל־{min} חודשים. האישור תקף לפעולה
                הזאת בלבד למשך {s.rules.write.ttlSeconds / 60} דקות. שינוי המדיניות יבטל אותו.
              </p>
              <p>לחיצה על אישור לא תבצע את השינוי. בשלב הבא יש להפעיל את הסוכן.</p>
              <button className="primary" onClick={() => run('approve')}>
                <UserRoundCheck />
                אישור חד־פעמי
              </button>
            </>
          )}
          {modal === 'reset' && (
            <>
              <p>
                הדמו יחזור לתשעה חודשי תיעוד. יומן ההחלטות והמדיניות שערכתם בסשן זה יוחלפו בנתוני הפתיחה.
              </p>
              <button onClick={() => run('reset')}>איפוס והתחלה מחדש</button>
            </>
          )}
          {modal && error && <p role="alert">{error}</p>}
        </div>
      </dialog>
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)

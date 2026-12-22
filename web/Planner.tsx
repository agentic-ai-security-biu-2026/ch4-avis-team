import { compareText } from '../src/review.ts'
import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  ChevronLeft,
  Check,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  Pause,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  BookOpen,
  Files,
} from 'lucide-react'
import type { Report, Item } from '../src/batch.ts'
import type { Control, Method, Prediction } from '../src/planner.ts'
import { readQuestionnaire } from './questionnaire.ts'
import './planner.css'

const categories: Record<Method, string> = {
  technical: 'טכנית',
  hybrid: 'משולבת',
  documents: 'מסמכים',
  physical: 'בדיקה בשטח',
  human: 'תשאול',
}
const status = {
  empty: 'ממתין לשאלון',
  running: 'המודל מנתח',
  paused: 'הניתוח מושהה',
  finished: 'הניתוח הושלם',
  failed: 'הניתוח נעצר',
}
const labels: Partial<Record<keyof Control, string>> = {
  section: 'סוג ההתקשרות',
  topic: 'נושא',
  risk: 'רמת סיכון',
  level: 'עומק לפי דירוג',
  notes: 'דגשים ליישום',
  depth: 'עומק היישום',
  evidence: 'ראיות נדרשות',
  review: 'דגשים לבדיקה חיצונית',
}
function method(i: Item) {
  return i.result?.plan.method || 'pending'
}
function exportReport(data: Report) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  a.download = 'ControlPilot-plans.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1500)
}
async function request(op: string, params: Record<string, unknown> = {}) {
  const res = await fetch('/planner', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ op, ...params }),
  })
  if (res.status === 403) throw Error('שירות המודל לא פעיל בשרת זה. פתחו את הגרסה המעודכנת.')
  const data = await res.json()
  if (!res.ok) throw Error(data.error)
  return data
}
function Entry({
  item,
  current,
  rerun,
  busy,
  peer,
}: {
  item: Item
  current: boolean
  rerun?: () => void
  busy: boolean
  peer?: Item
}) {
  const { source: c, result: r } = item
  const p = r?.plan
  return (
    <div className="cp-entry">
      <div className="cp-overline">
        <bdi>{c.id}</bdi> · {c.sheet} · שורה {c.row}
      </div>
      <h2>{item.comparison ? c.topic : p?.title || c.topic}</h2>
      <div className="cp-source">
        <strong>
          <BookOpen />
          שאלת המקור
        </strong>
        <p>{c.question}</p>
        {item.comparison && c.depth && <><strong>עומק היישום במקור</strong><p>{c.depth}</p></>}
        <details>
          <summary>{item.comparison ? 'דגשים וראיות במקור' : 'דגשים, עומק היישום וראיות במקור'}</summary>
          {Object.entries(labels).filter(([k]) => !item.comparison || k !== "depth").map(([k, label]) => (
            <div key={k}>
              <b>{label}</b>
              <p>{c[k as keyof Control] || 'לא צוין'}</p>
            </div>
          ))}
        </details>
      </div>
      {peer && (
        <details className="cp-compare">
          <summary>אותה שאלה, נוסח עומק שונה · השוואה בין הגיליונות</summary>
          <p>השוואת טקסט בלבד. הבדל בניסוח לא תמיד משנה את הדרישה.</p>
          {[item, peer].map((i) => (
            <div className="cp-finding" key={i.source.sheet}>
              <strong>
                {i.source.sheet} · שורה {i.source.row}
              </strong>
              <p>{i.source.depth || 'לא צוין'}</p>
              <b>קריטריון שהציע המודל</b>
              <p>{i.result?.plan.criterion ?? 'טרם התקבל'}</p>
            </div>
          ))}
        </details>
      )}
      {item.error && <p role="alert">{item.error}</p>}
      {r ? (
        <div className={item.comparison ? 'cp-pair' : undefined}>
          <Proposal c={c} r={r} busy={busy} rerun={rerun} paired={!!item.comparison} />
          {item.comparison && <Proposal c={c} r={item.comparison} busy={false} paired />}
        </div>
      ) : (
        <p>{current ? 'המודל קורא את הבקרה כעת.' : item.error ? 'לא נשמרה תוכנית.' : 'עדיין אין תשובה מהמודל.'}</p>
      )}
    </div>
  )
}

function Proposal({ c, r, busy, rerun, paired }: {
  c: Control
  r: Prediction
  busy: boolean
  rerun?: () => void
  paired: boolean
}) {
  const p = r.plan
  const diff = compareText(c, p)
  return (
    <div>
      {paired && <h3 className="cp-model"><bdi>{r.model}</bdi>{p.title}</h3>}
      {paired && <div className="cp-finding"><strong>קריטריון שהציע המודל</strong><p>{p.criterion}</p></div>}
      {(diff.added.length > 0 || diff.omitted.length > 0) && (
        <div className="cp-warning">
          <strong>כדאי להשוות למקור</strong>
          {diff.added.length > 0 && (
            <p>
              מספרים או ראשי תיבות שנוספו בהצעה · <bdi>{diff.added.join(' · ')}</bdi>
            </p>
          )}
          {diff.omitted.length > 0 && (
            <p>
              מספרים בשאלה או בעומק היישום שלא הופיעו בהצעה · <bdi>{diff.omitted.join(' · ')}</bdi>
            </p>
          )}
          <small>ההשוואה מילולית. המודל עשוי להמיר יחידות או לנסח את המספר במילים.</small>
        </div>
      )}

      <div className="cp-title">
        <h3>
          <BrainCircuit />
          תוכנית מוצעת
        </h3>
        <span className={'cp-tag ' + p.method}>{categories[p.method]}</span>
      </div>
      <ol>
        {p.steps.map((text, i) => (
          <li key={i}>
            <b>{i + 1}</b>
            <span>{text}</span>
          </li>
        ))}
      </ol>
      <div className="cp-finding">
        <strong>מה לבקש מהעסק</strong>
        <p>{p.evidence}</p>
      </div>
      {!paired && <div className="cp-finding">
        <strong>איך להעריך את הממצאים</strong>
        <p>{p.criterion}</p>
      </div>}
      <div className="cp-warning">
        <strong>מה נשאר לבירור</strong>
        <p>{p.review}</p>
      </div>
      <div className="cp-bottom">
        <span dir="ltr">
          {r.model} · {(r.durationMs / 1000).toFixed(1)}s
        </span>
        {rerun && (
          <button disabled={busy} onClick={rerun}>
            <RefreshCw />
            ניתוח מחדש
          </button>
        )}
      </div>
      <details>
        <summary>פרטי ההרצה</summary>
        <pre>{JSON.stringify({ ...r, plan: undefined }, null, 2)}</pre>
      </details>
    </div>
  )
}

export function Planner({ archive }: { archive?: Report }) {
  const [report, update] = useState<Report | undefined>(archive)
  const [error, warn] = useState(''),
    [working, setWorking] = useState(false)
  const [filter, setFilter] = useState('all'),
    [sheet, setSheet] = useState(''),
    [query, search] = useState('')
  const [selection, select] = useState(''),
    [upload, stage] = useState<Control[]>()
  const [connected, connect] = useState<boolean>()
  const file = useRef<HTMLInputElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    panel = useRef<HTMLDivElement>(null)
  const running = report?.status === 'running'
  const revision = useRef(0),
    ticket = useRef(0)
  async function sync(op = 'state', params: Record<string, unknown> = {}) {
    const id = ++ticket.current
    if (op !== 'state') setWorking(true)
    try {
      const r = await request(op, { ...params, revision: revision.current })
      if (id !== ticket.current) return
      if (!r.unchanged) {
        revision.current = r.revision
        update(r)
      }
      if (op !== 'state') {
        stage(undefined)
        warn('')
        connect(true)
      }
    } catch (e) {
      warn((e as Error).message)
    } finally {
      if (op !== 'state') setWorking(false)
    }
  }
  useEffect(() => {
    if (archive) return
    void sync()
    void request('probe')
      .then((v) => connect(!v.offline))
      .catch(() => connect(false))
  }, [])
  useEffect(() => {
    if (archive || working || !running) return
    const interval = setInterval(() => void sync(), 2200)
    return () => clearInterval(interval)
  }, [working, running])
  useEffect(() => {
    if (upload) dialog.current?.showModal()
    else dialog.current?.close()
  }, [upload])
  const rows = report?.items ?? [],
    sheets = [...new Set(rows.map((i) => i.source.sheet))]
  const ready = rows.filter((i) => i.result).length,
    unique = new Set(rows.map((i) => i.key)).size
  const inSheet = rows.filter((i) => !sheet || i.source.sheet === sheet)
  const counterparts = new Map(
    rows.map((i) => [
      i,
      rows.find(
        (other) =>
          other.source.sheet !== i.source.sheet &&
          other.source.question === i.source.question &&
          other.source.depth !== i.source.depth,
      ),
    ]),
  )
  const pairedRows = rows.filter(i => i.comparison)
  const pairedInputs = new Set(pairedRows.map(i => i.key)).size
  const options = ['all', ...Object.keys(categories), 'pending', 'variants', 'review']
  if (pairedInputs) options.splice(1, 0, 'comparison')
  const flags = new Set(
    rows.filter((i) => {
      if (!i.result) return false
      const diff = compareText(i.source, i.result.plan)
      return diff.added.length || diff.omitted.length
    }),
  )
  const matches = (k: string, i: Item) =>
    k === 'all' ||
    (k === 'comparison' && !!i.comparison) ||
    (k === 'review' ? flags.has(i) : k === 'variants' ? !!counterparts.get(i) : method(i) === k)
  const counts = Object.fromEntries(options.map((k) => [k, inSheet.filter((i) => matches(k, i)).length]))
  const id = (i: Item) => i.source.sheet + '#' + i.source.row
  const visible = inSheet.filter(
    (i) =>
      matches(filter, i) &&
      [i.source.id, i.source.topic, i.source.question, i.result?.plan.title]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const selected = visible.find((i) => id(i) === selection) ?? visible[0]
  const index = visible.indexOf(selected)
  const choose = (i: Item) => {
    select(id(i))
    panel.current?.scrollTo(0, 0)
    if (innerWidth < 830) panel.current?.scrollIntoView({ behavior: 'smooth' })
  }
  const reset = () => {
    search('')
    setSheet('')
    setFilter('all')
    select('')
  }
  const pick = (
    <button className="primary" disabled={running || working} onClick={() => file.current?.click()}>
      <FileSpreadsheet />
      טעינת שאלון מלא
    </button>
  )
  return (
    <div className="cp">
      <div className="heading">
        <div>
          <div className="eyebrow">
            ControlPilot <ChevronLeft /> {archive ? 'דוח מקומי שמור' : 'סוכן תכנון מקומי'}
          </div>
          <h1>תוכניות בדיקה</h1>
        </div>
        <div className="actions">
          {!!ready && report && (
            <button onClick={() => exportReport(report)}>
              <Download />
              ייצוא JSON
            </button>
          )}
          {archive ? null : running ? (
            <button disabled={working} onClick={() => sync('pause')}>
              <Pause />
              השהיה
            </button>
          ) : (
            <>
              {ready < rows.length && (
                <button disabled={working} onClick={() => sync('resume')}>
                  <Play />
                  המשך
                </button>
              )}
              {pick}
            </>
          )}
        </div>
      </div>
      <input
        hidden
        type="file"
        ref={file}
        accept=".xlsx"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          warn('')
          try {
            stage(await readQuestionnaire(f))
          } catch (err) {
            warn((err as Error).message)
          }
        }}
      />
      {error && (
        <p role="alert">
          {error}{' '}
          {window.location.port === '4317' && (
            <a href="http://127.0.0.1:4318/#planner">לפתיחת ניתוח השאלון</a>
          )}
        </p>
      )}
      {report?.error && <p role="alert">{report.error}</p>}
      <section className="cp-summary">
        <div className="cp-title">
          <strong>
            {running ? <LoaderCircle className="cp-spin" /> : <BrainCircuit />}
            {report ? status[report.status] : 'טוען…'}
          </strong>
          <bdi>{report?.model}</bdi>
        </div>
        {rows.length > 0 ? (
          <>
            <div className="cp-progress">
              <b>
                {ready} מתוך {rows.length} שורות
              </b>
              <progress value={ready} max={rows.length} />
              <span>{Math.round((ready * 100) / rows.length)}%</span>
            </div>
            <p>
              {sheets.length} גיליונות · {unique} נוסחי קלט ייחודיים · {rows.length - unique} שורות
              נוספות קיבלו תוכנית של קלט זהה. התוכניות הן טיוטות לבדיקה אנושית.
            </p>
            {pairedInputs > 0 && <p>השוואת מודלים זמינה עבור {pairedInputs} נוסחים ייחודיים ב־{pairedRows.length} שורות. מסנני הסיווג וההשוואה למקור מתייחסים למודל הראשי.</p>}
          </>
        ) : (
          <p>
            בחרו שאלון ספקים 1.4 כדי שהמודל יקרא את הדרישות בכל גיליון ויציע שיטת אימות, שלבי בדיקה
            וראיות. שום בדיקה אינה מתבצעת בארגון.
          </p>
        )}
        {connected === false && (
          <p>
            המודל המקומי אינו מחובר. אפשר לעיין בתוצאות שמורות. לניתוח חדש יש להפעיל את שירות ההסקה המקומי עם המודל
            המוצג.
          </p>
        )}
      </section>
      {rows.length > 0 && (
        <>
          <div className="cp-controls">
            <div className="cp-search">
              <Search />
              <input
                aria-label="חיפוש בקרה"
                placeholder="חיפוש לפי מספר, נושא או שאלה"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </div>
            <select
              aria-label="בחירת גיליון"
              value={sheet}
              onChange={(e) => {
                setSheet(e.target.value)
                setFilter('all')
              }}
            >
              <option value="">כל הגיליונות</option>
              {sheets.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="cp-filters">
            {options.map((k) => (
              <button key={k} aria-pressed={filter === k} onClick={() => {
                setFilter(k)
                select('')
                panel.current?.scrollTo(0, 0)
              }}>
                {k === 'all'
                  ? 'הכול'
                  : k === 'comparison' ? 'השוואת מודלים' : k === 'pending'
                    ? 'ללא תוכנית'
                    : k === 'variants'
                      ? 'הבדלי עומק'
                      : k === 'review'
                        ? 'להשוואה למקור'
                        : categories[k as Method]}{' '}
                <b>{counts[k]}</b>
              </button>
            ))}
          </div>
          <div className="cp-layout">
            <section className="box cp-list">
              <div className="cp-title">
                <h3>
                  בקרות <small>{visible.length}</small>
                </h3>
                <button className="link" onClick={reset}>
                  ניקוי סינון
                </button>
              </div>
              <div className="cp-scroll">
                {!visible.length && <p>אין בקרות שמתאימות לסינון.</p>}
                {visible.map((i) => (
                  <button
                    key={id(i)}
                    aria-pressed={i === selected}
                    className="cp-row"
                    onClick={() => choose(i)}
                  >
                    <span className="cp-title">
                      <bdi>{i.source.id || '—'}</bdi>
                      <span>
                        {i.source.sheet} · {i.source.row}
                      </span>
                    </span>
                    <strong>{i.result?.plan.title || i.source.question}</strong>
                    <span className={'cp-tag ' + method(i)}>
                      {i.result
                        ? categories[i.result.plan.method]
                        : i.error
                          ? 'לבדיקה ידנית'
                          : report?.active?.includes(i.key)
                            ? 'בניתוח'
                            : 'ממתין'}
                    </span>
                  </button>
                ))}
              </div>
            </section>
            <section className="box cp-detail" ref={panel}>
              {selected && (
                <>
                  <div className="cp-title cp-nav">
                    <span>
                      בקרה {index + 1} מתוך {visible.length}
                    </span>
                    <div className="actions">
                      <button
                        aria-label="הקודמת"
                        disabled={index === 0}
                        onClick={() => choose(visible[index - 1])}
                      >
                        <ArrowRight />
                      </button>
                      <button
                        aria-label="הבאה"
                        disabled={index === visible.length - 1}
                        onClick={() => choose(visible[index + 1])}
                      >
                        <ArrowLeft />
                      </button>
                    </div>
                  </div>
                  <Entry
                    key={id(selected)}
                    item={selected}
                    busy={working || !!running}
                    current={!!report?.active?.includes(selected.key)}
                    peer={counterparts.get(selected)}
                    rerun={archive ? undefined : () => sync('retry', { key: selected.key })}
                  />
                </>
              )}
            </section>
          </div>
        </>
      )}
      <footer>
        <span>
          <ShieldCheck />
          תכנון בלבד · המודל אינו מורשה לבצע פעולות או לאשר עמידה בבקרה
        </span>
      </footer>
      <dialog ref={dialog} onCancel={() => stage(undefined)}>
        <div className="padded">
          <h3>
            <Files />
            ניתוח השאלון במחשב זה
          </h3>
          {upload &&
            [...new Set(upload.map((c) => c.sheet))].map((n) => (
              <p key={n}>
                {n} · {upload.filter((c) => c.sheet === n).length} שורות
              </p>
            ))}
          <p>
            המודל יקבל את נוסח הבקרה וההנחיות בלי מזהה הבקרה ובלי עמודת התשובות. המקורות והתוצאות נשמרים
            מקומית בשרת הדמו המשותף לדפדפנים במחשב. ניתוח חדש יחליף את הדוח הקודם.
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <button
              className="primary"
              disabled={working}
              onClick={() => {
                reset()
                void sync('start', { rows: upload })
              }}
            >
              <Check />
              התחלת ניתוח
            </button>
            <button
              onClick={() => {
                stage(undefined)
                warn('')
              }}
            >
              ביטול
            </button>
          </div>
        </div>
      </dialog>
    </div>
  )
}

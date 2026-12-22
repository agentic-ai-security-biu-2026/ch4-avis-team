import React, { useState } from 'react'
import {
  UserRoundCheck,
  KeyRound,
  Database,
  FileCheck2,
  Download,
  Upload,
  RotateCcw,
  ScanLine,
  GitCompareArrows,
  ShieldCheck,
  ChevronLeft,
  AlertTriangle,
  ChevronDown,
  CheckCircle2,
  CircleHelp,
  ClipboardList,
} from 'lucide-react'
import {
  assessAccess,
  assessLogs,
  assessRole,
  demoAccess,
  demoLogs,
  demoRole,
  minimum,
  readAccess,
  readLogs,
  response,
  roleFields,
  type Access,
  type Answer,
  type Logs,
  type Role,
  type Finding,
} from '../src/assessment.ts'
import { type Id, type Profile, ids, rules, sources, titles, version, terms } from '../src/catalog.ts'
import { LetterReview } from './LetterReview.tsx'
import { Mapping } from './Mapping.tsx'
import './lab.css'

const info = {
  '1.1': {
    icon: UserRoundCheck,
    q: 'האם מונה אחראי להגנת מידע וסייבר?',
    proof: 'כתב מינוי',
    note: 'המעמד הניהולי, חוזה העבודה, פרטי הקשר, הכשירות והשיחות עם הממונה ועם מנהלו מצריכים בדיקה נפרדת.',
  },
  '7.4': {
    icon: KeyRound,
    q: 'האם אתם סוקרים הרשאות בכל המערכות לפחות אחת לשנה?',
    proof: 'תיעוד הסקירה האחרונה',
    note: 'נדרשת בחינת היקף המלאי, גורמי צד ג׳, אישורי ההנהלה והנוהל. אישור SSAE 16 תקף עשוי לשמש מסלול חלופי לפי דגשי הבדיקה בשאלון. יש להעבירו לבדיקת אדם.',
  },
  '10.4': {
    icon: Database,
    q: 'האם אתם שומרים את כל רשומות הלוג לתקופה הנדרשת?',
    proof: 'תיעוד הגדרות וכיסוי',
    note: 'יש לבדוק גם אמינות ושלמות מקורות, מקום פנוי, התחייבויות חוזיות, נוהל מסירה, טיוב ואישור משפטי. בדיקת התקופה לבדה אינה אישור לבקרה כולה.',
  },
}
const answers: Record<Answer, string> = {
  empty: 'טרם נענה',
  yes: 'כן, יש לנו',
  no: 'עדיין לא',
  unsure: 'צריך לבדוק',
}
const status = { checked: 'התאמה בנתונים', gap: 'פער', unknown: 'חסר מידע', review: 'לבירור' }
function save(name: string, value: unknown) {
  const text = typeof value === 'string'
  const url = URL.createObjectURL(
    new Blob([text ? value : JSON.stringify(value, null, 2)], {
      type: text ? 'text/plain;charset=utf-8' : 'application/json',
    }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}
function Findings({ items }: { items: Finding[] }) {
  return (
    <div className="lab-findings" aria-live="polite">
      {items.map((f, n) => {
        const Icon =
          f.status === 'checked' ? CheckCircle2 : f.status === 'gap' ? AlertTriangle : CircleHelp
        return (
          <div className={'lab-result ' + f.status} key={n}>
            <Icon />
            <div>
              <b>{f.text}</b>
              <p>{f.next}</p>
            </div>
            <small>{status[f.status]}</small>
          </div>
        )
      })}
    </div>
  )
}
function Snapshot({ id, apply }: { id: '7.4' | '10.4'; apply: (x: unknown) => void }) {
  const [error, warn] = useState('')
  return (
    <>
      <div className="lab-line">
        <label className="lab-button">
          <Upload /> טעינת נתוני JSON
          <input
            className="lab-hidden"
            type="file"
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                if (f.size > 1_000_000) throw Error('גודל מרבי 1MB')
                apply(JSON.parse(await f.text()))
                warn('')
              } catch (err) {
                warn(err instanceof SyntaxError ? 'קובץ JSON אינו תקין' : (err as Error).message)
              }
            }}
          />
        </label>
        <button
          className="link"
          onClick={() => save('sample-' + id + '.json', id === '7.4' ? demoAccess : demoLogs)}
        >
          <Download /> תבנית לדוגמה
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </>
  )
}
function Letter({ role, update }: { role: Role; update: (r: Role) => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [revision, bump] = useState(0)
  const draft = [
    'טיוטה לבדיקת הנהלה · ללא תוקף וללא חתימה',
    'כתב מינוי לאחראי הגנת מידע וסייבר',
    'שם מלא · ' + (role.name || '________'),
    'תפקיד · ' + (role.title || '________'),
    'תיאור התפקיד · ________',
    'האם המינוי בנוסף לתפקיד קיים? ________',
    'תחומי אחריות · ________',
    'סמכויות · ________',
    'כפיפות ארגונית · ________',
    'משאבים מוקצים · ________',
    'מועד תחילה ותוקף · ________',
    'שם ותפקיד המאשר מטעם ההנהלה · ________',
    'חתימה ותאריך · ________',
  ].join('\n\n')
  return (
    <>
      <div className="lab-duo">
        <label>
          שם הממונה
          <input
            type="text"
            maxLength={100}
            value={role.name}
            onChange={(e) => update({ ...role, name: e.target.value, checked: [] })}
          />
        </label>
        <label>
          תפקיד בארגון
          <input
            type="text"
            maxLength={100}
            value={role.title}
            onChange={(e) => update({ ...role, title: e.target.value, checked: [] })}
          />
        </label>
      </div>
      <div className="lab-line">
        <label className="lab-button">
          <FileCheck2 /> בחירת כתב מינוי
          <input
            className="lab-hidden"
            type="file"
            accept=".pdf,.docx,.txt"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              setFile(f)
              bump((n) => n + 1)
              update({ ...role, document: f.size > 0, checked: [] })
            }}
          />
        </label>
        <button className="link" onClick={() => save('appointment-draft.txt', draft)}>
          <Download /> הורדת טיוטה למילוי
        </button>
      </div>
      <p className="lab-muted">לבחירתכם · TXT, DOCX או PDF טקסטואלי עד 4MB. המסמך נשאר במחשב.</p>
      {file && (
        <div className="lab-line">
          <bdi>{file.name}</bdi>
          <button
            className="link"
            onClick={() => {
              setFile(null)
              bump((n) => n + 1)
              update({ ...role, document: false, checked: [] })
            }}
          >
            הסרה
          </button>
        </div>
      )}
      <LetterReview key={revision} file={file} />
      {role.document && (
        <div className="lab-check">
          <b>אילו פרטים בדקתם במסמך?</b>
          {roleFields.map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={role.checked.includes(k)}
                onChange={(e) =>
                  update({
                    ...role,
                    checked: e.target.checked
                      ? [...role.checked, k]
                      : role.checked.filter((c) => c !== k),
                  })
                }
              />
              {k}
            </label>
          ))}
        </div>
      )}
    </>
  )
}
function AccessReview({
  data,
  update,
  origin,
}: {
  data: Access
  update: (a: Access, origin: string) => void
  origin: string
}) {
  const a = data
  return (
    <>
      <div className="lab-line">
        <b>
          {a.systems.length} מערכות · {a.accounts.length} חשבונות
        </b>
        <small>
          {origin} · {a.asOf}
        </small>
      </div>
      <p className="lab-muted">
        השוואת רשימת כוח האדם, הרשאות בפועל ופרופילי תפקיד נכון לתאריך הקובץ. החישוב מתעדכן מיד.
      </p>
      <details>
        <summary>מערכות ותאריכי סקירה</summary>
        {a.systems.map((s) => (
          <div key={s.id} className="lab-line">
            <bdi>{s.id}</bdi>
            <bdi>{s.lastReview || 'חסר תאריך'}</bdi>
            <span>{s.complete ? 'דווח כיסוי מלא' : 'דווח כיסוי חלקי'}</span>
          </div>
        ))}
        <pre dir="ltr">{JSON.stringify(a, null, 2)}</pre>
      </details>
      <div className="lab-line">
        <button
          onClick={() =>
            update(
              {
                ...demoAccess,
                systems: demoAccess.systems.map((s) => ({
                  ...s,
                  lastReview: demoAccess.asOf,
                  complete: true,
                })),
                accounts: [
                  { system: 'CRM', person: 'E-17', actual: ['read'], allowed: ['read'] },
                  { system: 'ERP', person: 'E-28', actual: [], allowed: [] },
                  { system: 'HR', person: 'E-41', actual: ['edit'], allowed: ['edit'] },
                ],
              },
              'תרחיש מתוקן',
            )
          }
        >
          הדמיית תיקון הפערים
        </button>
        <button className="link" onClick={() => update(demoAccess, 'נתוני הדגמה')}>
          שחזור נתוני הדגמה
        </button>
      </div>
      <Snapshot id="7.4" apply={(x) => update(readAccess(x), 'קובץ מקומי')} />
    </>
  )
}
function LogReview({
  data,
  profile,
  origin,
  update,
}: {
  data: Logs
  profile: Profile
  origin: string
  update: (a: Logs, o: string) => void
}) {
  const n = minimum(profile)
  return (
    <>
      <div className="lab-line">
        <b>כיסוי רשומות מדווח</b>
        <small>
          {origin} · {data.asOf}
        </small>
      </div>
      <div className="lab-periods">
        {(['general', 'bank'] as const).map((p) => {
          const count = minimum(p),
            full = data.months.slice(0, count).filter((m) => m === 'full').length
          return (
            <div key={p} className={p === profile ? 'selected' : ''}>
              <span>{p === 'bank' ? 'בנקאי' : 'כללי'}</span>
              <b dir="ltr">
                {full} / {count}
              </b>{' '}
              חודשים
            </div>
          )
        })}
      </div>
      <div className="lab-months" dir="ltr">
        {[...data.months].reverse().map((m, i) => (
          <button
            key={i}
            className={m + (12 - i > n ? ' outside' : '')}
            aria-label={'חודש ' + (12 - i) + ' לאחור'}
            title="החלפת מצב חודש בהדמיה"
            onClick={() => {
              const months = [...data.months]
              months[11 - i] = m === 'full' ? 'gap' : m === 'gap' ? 'unknown' : 'full'
              update({ ...data, months }, 'הדמיה בעריכה')
            }}
          >
            {12 - i}
          </button>
        ))}
      </div>
      <small>חודשים לאחור · ירוק מלא · אפור לא ידוע · אדום פער. לחצו על חודש לשינוי בהדמיה.</small>
      <div className="lab-line">
        <label>
          הגדרה בחודשים{' '}
          <input
            type="number"
            min={0}
            max={120}
            value={data.setting}
            onChange={(e) => {
              const v = +e.target.value
              if (Number.isInteger(v) && v >= 0 && v <= 120)
                update({ ...data, setting: v }, 'הדמיה בעריכה')
            }}
          />
        </label>
        <button onClick={() => update({ ...demoLogs, months: Array(12).fill('unknown') }, 'מדגם בלבד')}>
          מדגם בלבד
        </button>
        <button onClick={() => update({ ...demoLogs, months: Array(12).fill('full') }, 'הדמיית שנה')}>
          שנה מלאה
        </button>
        <button className="link" onClick={() => update(demoLogs, 'נתוני הדגמה')}>
          איפוס
        </button>
      </div>
      <Snapshot id="10.4" apply={(x) => update(readLogs(x), 'קובץ מקומי')} />
    </>
  )
}

export function Lab() {
  const [id, choose] = useState<Id>('1.1'),
    [profile, select] = useState<Profile>('general'),
    [mode, view] = useState<'work' | 'map'>('work')
  const [role, assign] = useState(demoRole),
    [access, users] = useState(demoAccess),
    [logs, archive] = useState(demoLogs)
  const [accessSource, setAccess] = useState('נתוני הדגמה'),
    [logsSource, setLogs] = useState('נתוני הדגמה')
  const [responses, answer] = useState<Record<string, Answer>>({}),
    [requests, request] = useState<Record<string, boolean>>({})
  const [confirmed, reset] = useState(false)
  const [visited, visit] = useState<string[]>([])
  const results = {
    '1.1': assessRole(role),
    '7.4': assessAccess(access),
    '10.4': assessLogs(logs, profile),
  }
  const scope = (k: Id) => (k === '10.4' ? k + profile : k)
  const proof = (k: Id) => !!requests[k + profile]
  const value = (k: Id) => responses[scope(k)] || 'empty'
  const state = (k: Id) =>
    response(
      value(k),
      proof(k),
      k === '1.1'
        ? role.document
        : k === '7.4'
          ? accessSource === 'קובץ מקומי'
          : logsSource === 'קובץ מקומי',
      results[k],
    )
  const report = () =>
    save('ControlPilot-' + profile + '.json', {
      version,
      profile,
      created: new Date().toISOString(),
      demo: true,
      controls: ids.map((k) => ({
        id: k,
        row: sources[k][profile],
        answer: value(k),
        customerEvidenceRequest: proof(k) ? info[k].proof : null,
        status: state(k),
        scopeNote: info[k].note,
        findings: results[k],
        source: k === '1.1' ? 'דיווח עצמי' : k === '7.4' ? accessSource : logsSource,
        asOf: k === '1.1' ? null : k === '7.4' ? access.asOf : logs.asOf,
        mapping: rules(k, profile),
      })),
    })
  return (
    <div className="lab">
      <div className="heading">
        <div>
          <div className="eyebrow">
            שאלון ספקים 1.4 <ChevronLeft /> סביבת הדגמה
          </div>
          <h1>בדיקת בקרות</h1>
        </div>
        <div className="actions">
          <button
            className="lab-reset"
            title="איפוס ההדגמה"
            aria-label="איפוס ההדגמה"
            onClick={() => reset(!confirmed)}
          >
            <RotateCcw />
          </button>
          <button onClick={report}>
            <Download /> ייצוא ממצאים
          </button>
          <select
            aria-label="פרופיל הדרישות"
            value={profile}
            onChange={(e) => {
              const p = e.target.value as Profile
              select(p)
              if (mode === 'map') visit((keys) => [...new Set([...keys, id + p])])
            }}
          >
            <option value="general">שאלון כללי</option>
            <option value="bank">מודול בנקאי</option>
          </select>
        </div>
      </div>
      {confirmed && (
        <div className="lab-line lab-call">
          לאפס את כל נתוני העבודה והעריכות בלשונית?
          <button onClick={() => location.reload()}>איפוס</button>
          <button onClick={() => reset(false)}>ביטול</button>
        </div>
      )}
      <div className="lab-cards">
        {ids.map((k) => {
          const Icon = info[k].icon
          return (
            <button
              key={k}
              aria-pressed={k === id}
              onClick={() => {
                choose(k)
                if (mode === 'map') visit((keys) => [...new Set([...keys, k + profile])])
              }}
            >
              <span className="lab-icon">
                <Icon />
              </span>
              <span>
                <small>
                  בקרה <bdi>{k}</bdi>
                </small>
                <b>{titles[k]}</b>
              </span>
              <span className="lab-card-state">{state(k)}</span>
            </button>
          )
        })}
      </div>
      <div className="lab-tabs">
        <button aria-pressed={mode === 'work'} onClick={() => view('work')}>
          <ScanLine /> בדיקה ומענה
        </button>
        <button
          aria-pressed={mode === 'map'}
          onClick={() => {
            view('map')
            visit((keys) => [...new Set([...keys, id + profile])])
          }}
        >
          <GitCompareArrows /> פיקוח על המודל
        </button>
      </div>
      <div className="lab-grid">
        <section className="box">
          <div className="lab-panel" hidden={mode !== 'work'}>
            <div className="lab-line">
              <h3>
                <ScanLine />
                {id === '1.1' ? 'פרטי המינוי' : id === '7.4' ? 'הצלבת הרשאות' : 'שמירה בפועל מול הדרישה'}
              </h3>
              <bdi>{id}</bdi>
            </div>
            <div hidden={id !== '1.1'}>
              <Letter role={role} update={assign} />
            </div>
            {id === '7.4' && (
              <AccessReview
                data={access}
                origin={accessSource}
                update={(a, o) => {
                  users(a)
                  setAccess(o)
                }}
              />
            )}
            {id === '10.4' && (
              <LogReview
                data={logs}
                origin={logsSource}
                profile={profile}
                update={(a, o) => {
                  archive(a)
                  setLogs(o)
                }}
              />
            )}
            <h3 className="lab-sub">
              <ClipboardList /> ממצאים וצעדים להמשך
            </h3>
            <Findings items={results[id]} />
            <p className="lab-note">{info[id].note}</p>
          </div>
          <div className="lab-panel" hidden={mode !== 'map'}>
            <h3>
              <GitCompareArrows /> הצעת המודל מול המיפוי הידני
            </h3>
            {ids.map((k) =>
              (['general', 'bank'] as const).map(
                (p) =>
                  visited.includes(k + p) && (
                    <div key={k + p} hidden={id !== k || profile !== p}>
                      <Mapping id={k} profile={p} inputs={{ role, access, logs }} />
                    </div>
                  ),
              ),
            )}
          </div>
        </section>
        <aside>
          <section className="box lab-panel">
            <div className="lab-line">
              <h3>מענה הספק</h3>
              <small>הצהרה עצמית</small>
            </div>
            <p>
              {info[id].q} {id === '10.4' && <b>מינימום {minimum(profile)} חודשים.</b>}
            </p>
            <div className="lab-answers">
              {(['yes', 'no', 'unsure'] as const).map((v) => (
                <button
                  key={v}
                  aria-pressed={value(id) === v}
                  onClick={() => answer({ ...responses, [scope(id)]: value(id) === v ? 'empty' : v })}
                >
                  {answers[v]}
                </button>
              ))}
            </div>
            <label className="lab-switch">
              <input
                type="checkbox"
                checked={proof(id)}
                onChange={(e) => request({ ...requests, [id + profile]: e.target.checked })}
              />{' '}
              הלקוח מבקש {info[id].proof}
            </label>
            <div className="lab-call">
              <ShieldCheck />
              <div>
                <strong>{state(id)}</strong>
                <p>סטטוס המענה בלבד. אין אישור עמידה בבקרה או שיתוף עם לקוח.</p>
              </div>
            </div>
          </section>
          <section className="box lab-panel">
            <h3>
              מפת הדרישות <small>{rules(id, profile).length} סעיפים</small>
            </h3>
            <p className="lab-muted">
              טיוטת ייחוס · {profile === 'general' ? 'כללי' : 'בנקאי'} · שורה {sources[id][profile]}
            </p>
            {rules(id, profile).map((r) => (
              <details key={r.key}>
                <summary>
                  <span>
                    <bdi>{r.source + sources[id][profile]}</bdi> {terms[r.key][0]}
                  </span>
                  <small>{{ auto: 'חישוב', assisted: 'סיוע', manual: 'אנושי' }[r.method]}</small>
                  <ChevronDown />
                </summary>
                <p>{r.value}</p>
              </details>
            ))}
          </section>
        </aside>
      </div>
      <footer>
        נתוני ההדגמה והעריכות בזיכרון הלשונית בלבד. טעינת נתונים מתבצעת מקומית. רענון מאפס את העבודה.
      </footer>
    </div>
  )
}

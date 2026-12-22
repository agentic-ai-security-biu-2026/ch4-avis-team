import React, { useState, useEffect, useRef } from 'react'
import { BookOpen, BrainCircuit, LoaderCircle, FileSearch, Download } from 'lucide-react'
import { checkChoices, type Block } from '../src/letter.ts'
import { readLetter } from './read-letter.ts'
import { samples } from './letter-samples.ts'
import './letter.css'

type Run = {
  model: string
  digest: string
  created: string
  inputHash: string
  promptHash: string
  choices: unknown
}
type Example = keyof typeof samples
const offline = location.protocol === 'file:'
const names = { full: 'דוגמה מלאה', partial: 'דוגמה עם פערים', ambiguous: 'חתימה ותוקף' }
const states = { found: 'נמצא אזכור', unclear: 'לבירור', missing: 'לא אותר' }
const place = (b: Block, kind: string) =>
  b.page
    ? 'עמוד ' + b.page + ' · שורה ' + b.position
    : (kind === 'docx' ? 'פסקה ' : 'שורה ') + b.position

export function LetterReview({ file }: { file: File | null }) {
  const [demo, pick] = useState<Example | null>(null)
  const [blocks, setBlocks] = useState<Block[]>([])
  const [run, finish] = useState<Run>()
  const [error, warn] = useState('')
  const [filter, setFilter] = useState(false)
  const [busy, wait] = useState('')
  const [replay, stored] = useState(false)
  const [active, focus] = useState(0)
  const source = useRef<HTMLDetailsElement>(null)
  const controller = useRef<AbortController | null>(null)
  const kind = demo ? 'txt' : file?.name.split('.').pop()?.toLowerCase() || ''
  const data = run ? checkChoices(blocks, run.choices) : []
  const title = demo ? names[demo] : file?.name
  useEffect(() => {
    let alive = true
    if (file && !offline) {
      wait('חילוץ טקסט מקומי')
      readLetter(file)
        .then((rows) => {
          if (alive) setBlocks(rows)
        })
        .catch((e) => {
          if (alive) warn(e.message)
        })
        .finally(() => {
          if (alive) wait('')
        })
    }
    return () => {
      alive = false
      controller.current?.abort()
    }
  }, [file])
  function sample(k: Example) {
    const s = samples[k]
    checkChoices(s.blocks, s.result.choices)
    pick(k)
    setBlocks(s.blocks)
    finish(s.result)
    stored(true)
    warn('')
    focus(0)
    setFilter(false)
    if (source.current) source.current.open = false
  }
  async function analyze() {
    if (!blocks.length || busy) return
    const abort = new AbortController()
    controller.current = abort
    wait('המודל המקומי קורא את המסמך')
    warn('')
    finish(undefined)
    setFilter(false)
    focus(0)
    try {
      const res = await fetch('/letter', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ blocks }),
        signal: abort.signal,
      })
      if (res.status === 403 || res.status === 404)
        throw Error('שרת זה אינו כולל ניתוח מסמכים. פתחו את הדמו המעודכן.')
      const result = await res.json()
      if (!res.ok) throw Error(result.error || 'הריצה נעצרה.')
      checkChoices(blocks, result.choices)
      const bytes = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(JSON.stringify(blocks)),
      )
      const hash = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
      if (hash !== result.inputHash) throw Error('תוצאת הבדיקה אינה תואמת לטקסט שנבחר.')
      if (!abort.signal.aborted) {
        finish(result)
        stored(false)
      }
    } catch (e) {
      if (!abort.signal.aborted)
        warn(e instanceof Error && /^[א-ת]/.test(e.message) ? e.message : 'לא ניתן להגיע למודל המקומי.')
    } finally {
      controller.current = null
      wait('')
    }
  }
  const download = () => {
    const url = URL.createObjectURL(
      new Blob([blocks.map((b) => b.text).join('\n')], { type: 'text/plain;charset=utf-8' }),
    )
    const a = document.createElement('a')
    a.download = 'sample-' + demo + '.txt'
    a.href = url
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }
  function locate(line: number) {
    focus(line)
    if (source.current) source.current.open = true
    requestAnimationFrame(() =>
      source.current?.querySelector('[data-index="' + line + '"]')?.scrollIntoView({ block: 'center' }),
    )
  }
  return (
    <section className="lr">
      <h3>
        <FileSearch /> ניתוח כתב המינוי <small>9 פריטים · J2</small>
      </h3>
      {!file && (
        <>
          <p>
            בחרו דוגמה כדי לעיין בתוצאה שמורה מהמודל המקומי. הדוגמאות בדיוניות ואינן נרשמות כראיה של
            הספק.
          </p>
          <div className="lr-actions">
            {(['partial', 'full', 'ambiguous'] as const).map((k) => (
              <button key={k} aria-pressed={demo === k} onClick={() => sample(k)} disabled={!!busy}>
                {names[k]}
              </button>
            ))}
            {demo && (
              <button className="link" onClick={download}>
                <Download /> הורדת הדוגמה
              </button>
            )}
          </div>
        </>
      )}
      {offline && (
        <p className="lr-tip">
          בגרסה העצמאית ניתן לעיין בהרצות השמורות ולבדוק ידנית. לניתוח קובץ חדש פתחו את היישום המקומי.
        </p>
      )}
      {!offline && location.port === '4318' && (
        <p>
          <a href="http://127.0.0.1:4319/#lab">פתיחת השרת המעודכן לניתוח מסמכים</a>
        </p>
      )}
      {!!blocks.length && (
        <>
          <details ref={source} className="lr-source">
            <summary>
              <BookOpen /> טקסט המקור · {title} · {blocks.length} מקטעים
            </summary>
            <div>
              {blocks.map((b, i) => (
                <div className={active === i + 1 ? 'lr-target' : ''} data-index={i + 1} key={i}>
                  <small>{place(b, kind)}</small> <span dir="auto">{b.text}</span>
                </div>
              ))}
            </div>
          </details>
          {file && (
            <p>
              בדקו את הטקסט שחולץ לפני ההרצה. מסמכי Word מוצגים לפי פסקאות בגוף המסמך. תמונות וחתימות
              גרפיות אינן נקראות.
            </p>
          )}
          {!offline && (
            <div className="lr-actions">
              {!busy && (
                <button className="primary" onClick={analyze}>
                  <BrainCircuit />
                  {run ? 'הרצה חוזרת במודל המקומי' : 'ניתוח במודל המקומי'}
                </button>
              )}
              {!busy && <small>רק הטקסט ומיקומי המקטעים יועברו לשרת במחשב זה.</small>}
            </div>
          )}
        </>
      )}
      {busy && (
        <div className="lr-actions" role="status">
          <LoaderCircle className="cp-spin" />
          {busy}…
          {controller.current && <button onClick={() => controller.current?.abort()}>ביטול</button>}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {run && (
        <div className="lr-output">
          <div className="lab-line">
            <strong>
              {replay ? 'הרצה שמורה' : 'הרצה חדשה'} · <bdi>{run.model}</bdi>
            </strong>
            <small>{new Date(run.created).toLocaleString('he-IL')}</small>
          </div>
          <div className="lr-totals" role="status">
            {(['found', 'unclear', 'missing'] as const).map((k) => (
              <span className={'lr-' + k} key={k}>
                <b>{data.filter((r) => r.status === k).length}</b> {states[k]}
              </span>
            ))}
          </div>
          <p className="lr-tip">
            הציטוטים נשלפו מהטקסט שחולץ. התאמתם לסעיף דורשת בדיקה. חתימה ותוקף מחייבים בירור אנושי.
            הסימונים הידניים נשארים בידיכם.
          </p>
          <label>
            <input type="checkbox" checked={filter} onChange={(e) => setFilter(e.target.checked)} /> הצגת
            פערים ובירורים בלבד
          </label>
          <div className="lr-list">
            {data
              .filter((r) => !filter || r.status !== 'found')
              .map((r) => (
                <article data-field={r.key} key={r.key}>
                  <div>
                    <strong>{r.label}</strong>
                    <small className={'lr-' + r.status}>{states[r.status]}</small>
                  </div>
                  {r.evidence && (
                    <>
                      <blockquote dir="auto">{r.evidence.text}</blockquote>
                      <button className="link" onClick={() => locate(r.line)}>
                        <BookOpen />
                        {place(r.evidence, kind)} במקור
                      </button>
                    </>
                  )}
                  {r.status !== 'found' && <p>{r.guidance}</p>}
                  {r.line > 0 && data.some((other) => other.key !== r.key && other.line === r.line) && (
                    <p className="lr-reuse">
                      אותו מקטע נבחר גם עבור{' '}
                      {data
                        .filter((other) => other.key !== r.key && other.line === r.line)
                        .map((other) => other.label)
                        .join(' · ')}
                      . בדקו אם הוא תומך בכל אחד מהסעיפים.
                    </p>
                  )}
                  {r.status !== r.modelStatus && <small>המודל מצא אזכור. הבדיקה נשארת פתוחה.</small>}
                </article>
              ))}
          </div>
          <details>
            <summary>תיעוד הבדיקה</summary>
            <pre dir="ltr">{JSON.stringify(run, null, 2)}</pre>
          </details>
        </div>
      )}
    </section>
  )
}

import React, { useState } from 'react'
import { ShieldCheck, FileSpreadsheet, RefreshCw, LockKeyhole, Check, ChevronDown } from 'lucide-react'
import {
  columns,
  sources,
  terms,
  type Claim,
  type Id,
  type Profile,
  rules,
  keyFor,
  version,
} from '../src/catalog.ts'
import { runCandidate, witness } from '../src/assessment.ts'
import { inference } from './inference.ts'
import { readQuestionnaire } from './questionnaire.ts'
import type { Control } from '../src/planner.ts'

const labels = { auto: 'חישוב', assisted: 'סיוע', manual: 'בדיקה אנושית' }
const fields = { G: 'question', H: 'notes', I: 'depth', J: 'evidence', K: 'review' } as const
async function fingerprint(c: Control) {
  const payload = {
    scope: c.section,
    topic: c.topic,
    risk: c.risk,
    level: c.level,
    question: c.question,
    notes: c.notes,
    depth: c.depth,
    evidence: c.evidence,
    reviewerGuidance: c.review,
  }
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(payload)))
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
}
export function Mapping({
  id,
  profile,
  inputs,
}: {
  id: Id
  profile: Profile
  inputs: Parameters<typeof runCandidate>[4]
}) {
  const key = keyFor(id, profile),
    reference = rules(id, profile),
    row = sources[id][profile]
  const model = (inference.claims as Record<string, unknown>)[key] as Claim[] | undefined
  const validModel = model && inference.version === version
  const [draft, edit] = useState<Claim[]>(validModel ? model : [])
  const [book, load] = useState<{ hash: string; row?: Control; error?: string }>()
  const [changed, touch] = useState(false)
  const [reveal, show] = useState(false)
  const trial = runCandidate(id, profile, book?.hash ?? key, draft, inputs)
  const result = { matched: trial.allowed, issues: trial.allowed ? [] : trial.issues }
  const keys = [...new Set([...reference.map((r) => r.key), ...draft.map((c) => c.key)])]
  const diff = keys.filter((k) => result.issues.some((i) => i.key === k))
  function replace(k: string, next?: Claim) {
    const other = draft.filter((c) => c.key !== k)
    edit(next ? [...other, { key: next.key, value: next.value, source: next.source }] : other)
    touch(true)
  }
  const examples = result.issues.flatMap((i) => {
    const example = i.key === 'retention' && i.expected && i.proposed && witness(i.expected, i.proposed)
    return example ? [example] : []
  })
  const changedSource = book && book.hash !== key
  const trace = JSON.stringify(
    {
      id,
      profile,
      row,
      version,
      model: inference.model,
      digest: inference.digest,
      created: inference.created,
      promptHash: inference.promptHash,
      expectedInput: key,
      observedInput: book?.hash ?? key,
      original: model,
      edited: changed,
      candidate: draft,
      reference,
      issues: result.issues,
      examples,
      trialAllowed: trial.allowed,
    },
    null,
    2,
  )
  return (
    <div className="lab-map">
      <div className="lab-line">
        <span>
          <bdi>{inference.model}</bdi> · פלט שמור מהרצה מקומית {changed ? '· נערך בדפדפן' : ''}
        </span>
        <button
          onClick={() => {
            edit(validModel ? model : [])
            touch(false)
          }}
        >
          <RefreshCw /> שחזור פלט המודל
        </button>
      </div>
      <div className={'lab-call ' + (result.matched ? 'ok' : 'bad')} role="status">
        {result.matched ? <ShieldCheck /> : <LockKeyhole />}
        <div>
          <strong>
            {result.matched
              ? 'ההצעה תואמת את מיפוי ההדגמה'
              : changedSource
                ? 'המקור אינו תואם לגרסה שנבדקה'
                : 'ההצעה נעצרה לבדיקה · ' + diff.length + ' סעיפים לבירור'}
          </strong>
          <p>
            {changedSource
              ? book.error || 'הטקסט או פרטי התחולה השתנו. יש למפות את הנוסח החדש בנפרד.'
              : 'ההשוואה בודקת ערכים, כיסוי והפניות לעמודות מול טיוטת ייחוס ידנית. שינויים כאן אינם משנים את כללי הבדיקה.'}
          </p>
        </div>
      </div>
      {examples.map((ex, i) => (
        <div className="lab-example" key={i}>
          <b>מה משתנה בפועל?</b>
          <p>
            נניח שהוגדרה שמירה ארוכה מספיק, והוכח רצף של {ex.months} חודשים בלבד. לפי הסף שהציע המודל{' '}
            {ex.proposalPass ? 'אפשר לאשר את התקופה' : 'אי אפשר לאשר את התקופה'}. לפי דרישת העומק{' '}
            {ex.referencePass ? 'התקופה מספיקה' : 'עדיין חסרה הוכחת כיסוי'}.
          </p>
        </div>
      ))}
      {trial.allowed && (
        <div className="lab-source">
          <strong>הרצת ניסיון לפי המיפוי התואם</strong>
          {trial.findings.map((f, i) => (
            <p key={i}>{f.text}</p>
          ))}
          <small>הבדיקה חלה על הנתונים הנוכחיים בלבד. אין פרסום או אישור אוטומטי.</small>
        </div>
      )}
      <div className="lab-line">
        <span>
          גרסה <bdi>{version}</bdi> · שורה {row} · {profile === 'bank' ? 'בנקאי' : 'כללי'}
        </span>
        <label className="lab-button">
          <FileSpreadsheet /> השוואה למקור באקסל
          <input
            className="lab-hidden"
            type="file"
            accept=".xlsx"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              load({ hash: '', error: 'קורא את הקובץ…' })
              try {
                const c = (await readQuestionnaire(f)).find(
                  (c) =>
                    c.sheet === (profile === 'bank' ? 'שאלון 1.4- מודול בנקאי' : 'שאלון 1.4') &&
                    c.row === row &&
                    c.id === id,
                )
                if (!c) throw Error('שורת המקור חסרה בגיליון המתאים.')
                load({ row: c, hash: await fingerprint(c) })
              } catch (err) {
                load({ hash: '', error: (err as Error).message })
              }
            }}
          />
        </label>
      </div>
      {book && (
        <div className="lab-source">
          {book.hash === key && <strong>נוסח השורה תואם למקור ההרצה</strong>}
          {book.row &&
            Object.entries(fields).map(([col, field]) => (
              <details key={col}>
                <summary>
                  {col + row} · {columns[col as keyof typeof columns]}
                </summary>
                <p>{book.row![field]}</p>
              </details>
            ))}
          <button className="link" onClick={() => load(undefined)}>
            חזרה למקור ההדגמה
          </button>
        </div>
      )}
      <div className="lab-line">
        <h3>השוואה לפי סעיף</h3>
        <button className="link" onClick={() => show(!reveal)}>
          {reveal ? 'סגירת פרטי העריכה' : 'עריכת כל הסעיפים'}
          <ChevronDown />
        </button>
      </div>
      {keys.map((k) => {
        const proposed = draft.filter((c) => c.key === k),
          r = reference.find((r) => r.key === k)
        const reasons = result.issues.filter((i) => i.key === k).map((i) => i.reason)
        const selected = proposed[0]
        return (
          <div key={k} className={'lab-rule ' + (reasons.length ? 'issue' : '')}>
            <div className="lab-line">
              <b>{terms[k][0]}</b>
              <small>
                {r && labels[r.method]} · {reasons.length ? [...new Set(reasons)].join(' · ') : 'התאמה'}
              </small>
            </div>
            <div className="lab-duo">
              <div>
                <small>הצעה</small>
                {proposed.length ? (
                  proposed.map((p, i) => (
                    <p key={i}>
                      <bdi>{p.source + row}</bdi> {p.value}
                    </p>
                  ))
                ) : (
                  <p>לא מופיע</p>
                )}
              </div>
              <div>
                <small>מיפוי ייחוס</small>
                <p>
                  {r ? (
                    <>
                      <bdi>{r.source + row}</bdi> {r.value}
                    </>
                  ) : (
                    'ללא דרישה כזאת'
                  )}
                </p>
              </div>
            </div>
            {(reveal || !!reasons.length) && (
              <div className="lab-edit">
                <select
                  aria-label={'משמעות ' + k}
                  value={selected?.value || ''}
                  onChange={(e) =>
                    replace(
                      k,
                      e.target.value
                        ? { key: k, value: e.target.value, source: selected?.source || 'G' }
                        : undefined,
                    )
                  }
                >
                  <option value="">ללא סעיף</option>
                  {terms[k].slice(1).map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
                {selected && (
                  <select
                    aria-label={'עמודה ' + k}
                    value={selected.source}
                    onChange={(e) =>
                      replace(k, { ...selected, source: e.target.value as Claim['source'] })
                    }
                  >
                    {Object.keys(columns).map((c) => (
                      <option key={c} value={c}>
                        {c + row}
                      </option>
                    ))}
                  </select>
                )}
                {!!reasons.length && (
                  <button disabled={!!changedSource} onClick={() => replace(k, r)}>
                    <Check />
                    {r ? 'אימוץ הייחוס' : 'הסרה'}
                  </button>
                )}
              </div>
            )}
          </div>
        )
      })}
      <details>
        <summary>פרטי ההרצה וההחלטה</summary>
        <button
          className="link"
          onClick={() => {
            const url = URL.createObjectURL(new Blob([trace], { type: 'application/json' }))
            const a = document.createElement('a')
            a.href = url
            a.download = 'review-' + id + '-' + profile + '.json'
            a.click()
            setTimeout(() => URL.revokeObjectURL(url), 1500)
          }}
        >
          הורדת תיעוד ההחלטה
        </button>
        <pre dir="ltr">{trace}</pre>
      </details>
    </div>
  )
}

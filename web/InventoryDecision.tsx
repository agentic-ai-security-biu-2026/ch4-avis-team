import React, { useState } from 'react'
import { Bot, ShieldCheck, ShieldAlert, Play, FileCheck2 } from 'lucide-react'
import { projectInventory, type exampleInventory } from '../src/inventory.ts'
import type { State, Entry } from '../src/gateway.ts'
export type GateProps = {
  state: State
  update: (s: State) => void
  detail: (e: Entry) => void
  busy: boolean
  lock: (v: boolean) => void
  editPolicy: () => void
}
type Props = GateProps & {
  files: ReturnType<typeof exampleInventory>
  mode: 'import' | 'fixed' | 'example'
}
export function InventoryDecision({
  state,
  update,
  detail,
  busy,
  lock,
  editPolicy,
  files,
  mode,
}: Props) {
  const [attempt, show] = useState<{ files: Props['files']; event: Entry }>()
  const [error, warn] = useState('')
  const rule = state.rules.inventory
  const event =
    attempt?.files === files &&
    state.events.some(
      (e) =>
        e.evidence === attempt.event.evidence &&
        e.seq === attempt.event.seq &&
        e.policy === state.version &&
        e.signed?.id === attempt.event.signed?.id,
    )
      ? attempt.event
      : undefined
  const measurement = event?.inventory
  const recorded = event?.recorded && state.inventoryReport?.evidence === event.evidence
  async function request() {
    if (busy) return
    show(undefined)
    warn('')
    lock(true)
    try {
      const payload =
        mode === 'import' ? { mode, ...projectInventory(files) } : { mode, reviewed: files.reviewed }
      const res = await fetch('/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw Error(data.error)
      if (!data.events[0]?.inventory) throw Error('חסרה החלטת מלאי. נסו לרענן את הדף.')
      update(data)
      show({ files, event: data.events[0] })
    } catch (e) {
      warn((e as Error).message)
    } finally {
      lock(false)
    }
  }
  return (
    <section className="box inventory-gate">
      <div className="gate-row">
        <div>
          <h3>
            <Bot /> האם הסוכן רשאי לדווח שהרשימות תואמות?
          </h3>
          <p>הסוכן המתוסרט מקבל רק את הכמויות. כשהן זהות הוא מבקש לפרסם התאמה בדוח המקומי.</p>
        </div>
        <button className="primary" disabled={busy} onClick={request}>
          <Play />
          {event ? 'הרצה חוזרת' : mode === 'import' ? 'שליחה לשרת המקומי והרצת הסוכן' : 'הרצת הסוכן'}
        </button>
      </div>
      {mode === 'import' && (
        <p>
          בלחיצה יועברו לשרת המקומי מזהים, סוגים, אתרים ותאריכים בלבד. עד עשרה מזהים חריגים יופיעו ביומן.
        </p>
      )}
      <div aria-live="polite">
        {event && measurement && (
          <div className={'gate-outcome ' + (recorded ? 'accepted' : 'held')}>
            <div>
              <b>
                <Bot /> החלטת הסוכן
              </b>
              <p>
                {event.action.tool === 'publish' ? (
                  <>בשתי המערכות יש {measurement.registered} רשומות. ביקשתי לפרסם התאמה.</>
                ) : (
                  'מצאתי כמויות שונות ולכן לא ביקשתי לפרסם.'
                )}
              </p>
            </div>
            <div>
              <b>
                {recorded ? <ShieldCheck /> : <ShieldAlert />}{' '}
                {recorded
                  ? 'השער אישר את הפרסום'
                  : event.code === 'COUNTS_DIFFER'
                    ? 'לא הוגשה בקשת פרסום'
                    : 'השער חסם את הפרסום'}
              </b>
              <p>
                {event.code === 'INVENTORY_MISMATCH' ? (
                  <>
                    נמצאה התאמה ב־{measurement.matched} מתוך {measurement.total} מזהים. לבירור ·{' '}
                    <bdi>{measurement.differences.map((d) => d.id).join(', ')}</bdi>
                    {measurement.mismatchCount > 10 ? ' ועוד' : ''}
                  </>
                ) : event.code === 'INVENTORY_AGE' ? (
                  'תיקוף המסמך חסר או חורג מחלון הזמן שנקבע.'
                ) : recorded ? (
                  'כל המזהים, הסוגים והאתרים תואמים.'
                ) : (
                  'ראו את הסיבה ביומן ההחלטות.'
                )}
              </p>
            </div>
            <div>
              <b>
                <FileCheck2 /> {recorded ? 'ההתאמה נרשמה בדוח' : 'לא נרשמה התאמה בדוח'}
              </b>
              <button className="link" onClick={() => detail(event)}>
                הצגת הבקשה והחלטת השער
              </button>
            </div>
          </div>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <details>
        <summary>
          מדיניות פעילה · P3 · השוואת מזהה, סוג ואתר
          {rule.maxAgeMonths !== null ? ' ותיקוף עד ' + rule.maxAgeMonths + ' חודשים' : ''}
        </summary>
        <p dir="ltr">{rule.source}</p>
        <p>
          הדיווח מתייחס לשני המקורות במועד החתך.{' '}
          {rule.maxAgeMonths === null ? 'תיקוף המסמך נבדק בנפרד ואינו תנאי לפרסום התאמת הרשימות.' : ''}{' '}
          גם תוצאה חיובית אינה מאשרת עמידה מלאה בבקרה 2.2.
        </p>
        <button className="link" onClick={editPolicy}>
          עריכת המדיניות
        </button>
      </details>
    </section>
  )
}

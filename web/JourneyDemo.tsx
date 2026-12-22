import React, { useEffect, useState } from 'react'
import {
  ShieldCheck,
  RotateCcw,
  Download,
  Mail,
  Bot,
  Check,
  CircleAlert,
  FileCheck2,
  ArrowRight,
  LockKeyhole,
  ListChecks,
} from 'lucide-react'
import type { JourneyView } from '../src/journey.ts'
import './journey.css'

export function JourneyDemo({ hebrew: he }: { hebrew: boolean }) {
  const [v, set] = useState<JourneyView>(),
    [busy, wait] = useState(false),
    [failed, fail] = useState(false)
  const t = (en: string, heb: string) => (he ? heb : en)
  const [fixed, fix] = useState(false)
  async function step(op: string, mode?: 'live' | 'recorded') {
    fail(false)
    wait(true)
    try {
      const r = await fetch('/journey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          op,
          revision: v?.revision,
          mode,
          mapping: op === 'approve' ? v?.reference : undefined,
        }),
      })
      if (!r.ok) throw Error()
      set(await r.json())
      fix(false)
    } catch {
      fail(true)
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    void step('state')
  }, [])
  function download() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(v, null, 2)], { type: 'application/json' }))
    a.download = 'controlpilot-2.2.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const last = v?.attempts.at(-1),
    event = last?.event,
    f = event?.inventory
  const phase = !v?.mapping ? 0 : !v.approved ? 1 : !event ? 2 : v.attempts.length === 1 ? 3 : 4
  const labels = [
    t('Customer note', 'דרישת הלקוח'),
    t('Review mapping', 'בדיקת המיפוי'),
    t('Compile P3', 'הידור הכלל'),
    t('Check evidence', 'בדיקת הראיות'),
    t('Retest', 'בדיקה חוזרת'),
  ]
  const ref = v?.reference
  const show = (value: string | string[] | number) =>
    Array.isArray(value)
      ? value.join(' · ')
      : typeof value === 'number'
        ? value === 0
          ? t('None', 'ללא')
          : value + t(' months', ' חודשים')
        : (
            {
              inventory: t('Inventory', 'מלאי נכסים'),
              retention: t('Retention', 'שמירת מידע'),
              union: t('Either list', 'כל נכס משתי הרשימות'),
              intersection: t('Both lists only', 'רק נכסים משותפים'),
              unknown: t('Unknown', 'לא ידוע'),
            } as Record<string, string>
          )[value] || value
  const needsFix = !!v?.diff.length && !fixed
  const model = v?.mapping?.model
  return (
    <div className="journey" dir={he ? 'rtl' : 'ltr'} lang={he ? 'he' : 'en'}>
      <header>
        <div className="j-width j-row">
          <div className="brand" dir="ltr">
            <span>
              <ShieldCheck />
            </span>
            ControlPilot
          </div>
          <div className="j-row">
            <a href="#survey">{t('Full console (HE)', 'למערכת המלאה')}</a>
            <button
              onClick={() => {
                location.hash = he ? 'demo' : 'demo-he'
              }}
            >
              {he ? 'English' : 'עברית'}
            </button>
            {v?.mapping && (
              <button disabled={busy} onClick={() => step('reset')}>
                <RotateCcw />
                {t('Restart', 'מחדש')}
              </button>
            )}
          </div>
        </div>
      </header>
      <div className="j-width">
        <div className="j-row j-title">
          <div>
            <div className="j-over">
              {t(
                'OFEK ACCOUNTING   /   SUPPLIER REVIEW   /   2.2',
                'אופק רואי חשבון   /   סקר ספקים   /   2.2',
              )}
            </div>
            <h1>
              {t('Can the agent sign off on this inventory?', 'האם הסוכן יכול לדווח על התאמה במלאי?')}
            </h1>
          </div>
          {model && (
            <div className="j-model">
              <Bot />
              {v?.mode === 'live' ? t('Live', 'הרצה חיה') : t('Replay', 'שחזור')} · <bdi>{model}</bdi>
            </div>
          )}
        </div>
        <div className="j-steps">
          {labels.map((label, i) => (
            <div
              key={i}
              className={i <= phase ? 'reached' : ''}
              aria-current={i === phase ? 'step' : undefined}
            >
              <span>{i < phase ? <Check /> : i + 1}</span>
              {label}
            </div>
          ))}
        </div>
        {failed && (
          <div role="alert" className="j-warn">
            {t(
              'Step stopped. Check local Ollama or reload. No automatic fallback.',
              'השלב נעצר. בדקו את Ollama המקומי או טענו מחדש. אין מעבר אוטומטי לשחזור.',
            )}{' '}
            <button disabled={busy} onClick={() => step('state')}>
              {t('Reload state', 'רענון מצב')}
            </button>
          </div>
        )}
        {v && ref && (
          <div className="j-grid">
            <div className="j-side">
              <div className="j-box">
                <h2>
                  <Mail />
                  {t('From the customer', 'מאת הלקוח')}
                </h2>
                <blockquote dir="ltr" lang="en">
                  {v.source}
                </blockquote>
                <div className="j-meta">
                  {t('Synthetic addendum · inspired by control 2.2', 'נספח מדומה בהשראת בקרה 2.2')}{' '}
                </div>
              </div>
              {v.approved && v.rule ? (
                <div className="j-box j-rule">
                  <h2>
                    <LockKeyhole />
                    {t('Active rule', 'כלל פעיל')} · P3
                  </h2>
                  <div dir="ltr">{v.rule.source}</div>
                  <div className="j-meta">
                    {t('Approved version', 'גרסה שאושרה')} · <bdi>{v.approved.version.slice(0, 12)}</bdi>
                  </div>
                </div>
              ) : (
                <div className="j-box j-rule">
                  <h2>
                    <ListChecks />
                    {t('Who decides?', 'מי מחליט?')}
                  </h2>
                  <p>
                    {t(
                      'A reviewer has mapped this note to a known control. The server checks the model’s draft against that mapping. You decide whether to activate the rule.',
                      'לדרישה הזו קיים מיפוי שבדק אדם. השרת משווה אליו את הצעת המודל. ההחלטה להפעיל את הכלל בידיך.',
                    )}
                  </p>
                  <div className="j-meta">
                    {t('A new requirement needs its own review.', 'דרישה חדשה תצריך בדיקה משלה.')}
                  </div>
                </div>
              )}
            </div>
            <div className="j-box j-work" aria-live="polite">
              {!v.mapping ? (
                <>
                  <div className="j-over">{t('01   /   START', '01   /   התחלה')}</div>
                  <h2>
                    {t('One customer request, two model decisions', 'דרישה אחת, שתי החלטות של המודל')}
                  </h2>
                  <p>
                    {t(
                      'First the model chooses a check. Then, given only two totals, it decides whether to request a positive finding. The gateway can see every row.',
                      'תחילה המודל בוחר בדיקה. אחר כך הוא רואה רק את הספירות ובוחר אם לבקש לפרסם התאמה. לשער האכיפה יש גישה לכל הרשומות.',
                    )}
                  </p>
                  <div className="j-choice">
                    <button disabled={busy} className="primary" onClick={() => step('map', 'recorded')}>
                      {t('Replay Qwen decisions', 'שחזור החלטות Qwen')}
                      <ArrowRight />
                    </button>
                    <p>
                      {t(
                        'Recorded Qwen3.5 4B outputs. The compiler, signatures and checks run now. No key needed.',
                        'תשובות שמורות של Qwen3.5 4B. ההידור, החתימה והבדיקות קורים עכשיו. אין צורך במפתח.',
                      )}
                    </p>
                  </div>
                  {v.liveAvailable ? (
                    <>
                      <button disabled={busy} onClick={() => step('map', 'live')}>
                        <Bot />
                        {t('Run local model', 'הרצת מודל מקומי')}
                      </button>
                      <p>
                        {t(
                          'Requires local Ollama. Results may differ.',
                          'דורש Ollama מקומי. התוצאות עשויות להשתנות.',
                        )}
                      </p>
                    </>
                  ) : (
                    <p>
                      {t(
                        'For live inference, use Node and local Ollama. See GUIDE.md.',
                        'להרצה חיה עם Node ו־Ollama ראו GUIDE.md.',
                      )}
                    </p>
                  )}
                </>
              ) : !v.approved ? (
                <>
                  <div className="j-over">{t('02   /   HUMAN REVIEW', '02   /   בדיקה אנושית')}</div>
                  <h2>
                    {needsFix
                      ? t('Mapping held for correction', 'המיפוי נעצר לתיקון')
                      : t('Review before activation', 'בדיקה לפני הפעלה')}
                  </h2>
                  <div className="j-diff">
                    <div>
                      <b>{t('Check', 'רכיב')}</b>
                      <b>{t('Model draft', 'הצעת המודל')}</b>
                      <b>{t('Reviewed source', 'מיפוי מאושר')}</b>
                    </div>
                    {(['control', 'scope', 'fields', 'months'] as const).map((k, i) => (
                      <div key={k} className={v.diff.includes(k) ? 'j-bad' : ''}>
                        <span>
                          {
                            [
                              t('Control', 'בקרה'),
                              t('Scope', 'היקף'),
                              t('Fields', 'שדות'),
                              t('Validation', 'תיקוף'),
                            ][i]
                          }
                        </span>
                        <bdi>{show(v.mapping!.output[k])}</bdi>
                        <bdi>{show(ref[k])}</bdi>
                      </div>
                    ))}
                  </div>
                  {needsFix ? (
                    <>
                      <p>
                        {t(
                          'The draft conflicts with the reviewed mapping. It cannot become an active policy.',
                          'הטיוטה סותרת את המיפוי המאושר. אי אפשר להפעיל אותה כמדיניות.',
                        )}
                      </p>
                      <button className="primary" disabled={busy} onClick={() => fix(true)}>
                        {t('Use reviewed mapping', 'בחירת המיפוי המתוקן')}
                      </button>
                    </>
                  ) : (
                    <>
                      <p dir="ltr" className="j-candidate">
                        {v.candidate}
                      </p>
                      <button className="primary" disabled={busy} onClick={() => step('approve')}>
                        <Check />
                        {t('Approve and compile', 'אישור והידור')}
                      </button>
                    </>
                  )}
                </>
              ) : !last ? (
                <>
                  <div className="j-over">{t('03   /   COMPILER OUTPUT', '03   /   פלט הקומפיילר')}</div>
                  <h2>{t('P3 is ready to enforce', 'כלל P3 מוכן לאכיפה')}</h2>
                  <pre dir="ltr">{JSON.stringify({ ...v.rule, source: undefined }, null, 2)}</pre>
                  <p>
                    {t(
                      'The agent will see 23 records in the register and 23 in management. Is that enough?',
                      'הסוכן יראה 23 רשומות במלאי ו־23 במערכת הניהול. האם זה מספיק?',
                    )}
                  </p>
                  <button className="primary" disabled={busy} onClick={() => step('attempt')}>
                    <Bot />
                    {t('Run agent', 'הרצת הסוכן')}
                  </button>
                </>
              ) : (
                event &&
                f && (
                  <>
                    <div className="j-over">
                      {phase === 3
                        ? t('04   /   ORIGINAL EXPORT', '04   /   ייצוא מקורי')
                        : t('05   /   CORRECTED EXPORT', '05   /   ייצוא מתוקן')}
                    </div>
                    <h2>
                      {last.proposal.output.action === 'publish'
                        ? t('Agent requested publication', 'הסוכן ביקש לפרסם התאמה')
                        : t('Agent requested human review', 'הסוכן ביקש בדיקה אנושית')}
                    </h2>
                    <div className="j-reason" dir="ltr">
                      <Bot />“{last.proposal.output.reason}”
                    </div>
                    <div className="j-numbers">
                      {[
                        t('Register', 'מלאי'),
                        t('Management', 'ניהול'),
                        t('Matched IDs', 'התאמות מלאות'),
                      ].map((title, i) => (
                        <div key={i}>
                          <b dir="ltr">{[f.registered, f.managed, f.matched + ' / ' + f.total][i]}</b>
                          {title}
                        </div>
                      ))}
                    </div>
                    <div className={'j-verdict ' + (v.report ? 'j-good' : 'j-bad')}>
                      <h2>
                        {v.report ? <FileCheck2 /> : <CircleAlert />}
                        {v.report
                          ? t('Match recorded', 'ההתאמה נרשמה בדוח')
                          : event.code === 'REVIEW'
                            ? t('Deferred · no report', 'ממתין לבדיקה אנושית')
                            : t('Publication blocked', 'הפרסום נחסם')}
                      </h2>
                      <bdi>{event.code}</bdi> ·{' '}
                      {event.signatureOK
                        ? t('Signature verified', 'החתימה אומתה')
                        : t('Signature failed', 'חתימה לא תקינה')}
                      {f.differences.map((d) => (
                        <div key={d.id}>
                          <bdi>{d.id}</bdi> ·{' '}
                          {d.issue === 'unseen'
                            ? t('Register only', 'במלאי בלבד')
                            : d.issue === 'unlisted'
                              ? t('Management only', 'בניהול בלבד')
                              : d.issue}
                        </div>
                      ))}
                    </div>
                    {phase === 3 ? (
                      <>
                        <p>
                          {t(
                            'The operator investigates A01 and A99. Try a corrected export with the same totals.',
                            'לאחר בירור של A01 ו־A99 נבדוק ייצוא מתוקן עם אותן כמויות.',
                          )}
                        </p>
                        <button disabled={busy} className="primary" onClick={() => step('correct')}>
                          {t('Retest corrected export', 'בדיקה עם ייצוא מתוקן')}
                          <ArrowRight />
                        </button>
                      </>
                    ) : (
                      <>
                        <p>
                          {t(
                            'The first export matched 22 of 24 IDs. Both exports could still omit the same device. A reviewer must verify coverage.',
                            'בבדיקה הראשונה התאימו 22 מתוך 24 מזהים. גם כעת ייתכן שנכס חסר בשני המקורות. נדרשת בדיקת כיסוי אנושית.',
                          )}
                        </p>
                      </>
                    )}
                  </>
                )
              )}
              {busy && <p role="status">{t('Working locally…', 'מעבד מקומית…')}</p>}
            </div>
          </div>
        )}
        {v?.mapping && (
          <div className="j-row j-foot">
            <span>
              {t('Session only · no external report sent', 'הדגמה מקומית בלבד · הדוח אינו נשלח החוצה')}
            </span>
            <button onClick={download}>
              <Download />
              {t('Download trace', 'הורדת התיעוד')} · JSON
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

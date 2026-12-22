import { readFile, writeFile, mkdir, rename } from 'node:fs/promises'
import { join } from 'node:path'
import {
  hash,
  infer,
  material,
  model,
  modelInfo,
  parsePlan,
  promptHash,
  validateControls,
  type Control,
  type Prediction,
} from './planner.ts'

export type Item = { source: Control; key: string; result?: Prediction; comparison?: Prediction; error?: string }
export type Report = {
  items: Item[]
  model: string
  digest: string
  promptHash: string
  status: 'empty' | 'running' | 'paused' | 'finished' | 'failed'
  active?: string[]
  error?: string
  revision: number
}
export function buildItems(data: unknown): Item[] {
  return validateControls(data).map((source) => ({ source, key: hash(material(source)) }))
}
type Engine = { info: typeof modelInfo; predict: typeof infer }
export class Analysis {
  private dir: string
  private engine: Engine
  private cancel?: AbortController
  private data: Report = {
    model,
    digest: '',
    promptHash,
    items: [],
    status: 'empty',
    revision: Date.now(),
  }
  constructor(dir: string, engine: Engine = { info: modelInfo, predict: infer }) {
    this.dir = dir
    this.engine = engine
  }
  view() {
    return this.data
  }
  private async save() {
    this.data.revision++
    await mkdir(this.dir, { recursive: true, mode: 0o700 })
    const file = join(this.dir, 'analysis.json')
    await writeFile(file + '.tmp', JSON.stringify(this.data), { mode: 0o600 })
    await rename(file + '.tmp', file)
  }
  async restore() {
    let raw: string
    try {
      raw = await readFile(join(this.dir, 'analysis.json'), 'utf8')
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return
      throw e
    }
    const prev: Report = JSON.parse(raw)
    if (prev.model !== model || prev.promptHash !== promptHash) return
    const items = buildItems(prev.items.map((i) => i.source))
    for (const [idx, item] of items.entries()) {
      const prediction = prev.items[idx].result
      if (
        prediction?.inputHash === item.key &&
        prediction.promptHash === promptHash &&
        prediction.digest === prev.digest
      ) {
        parsePlan(prediction.plan)
        item.result = prediction
      }
    }
    this.data = {
      ...this.data,
      items,
      digest: prev.digest,
      status: items.every((i) => i.result) ? 'finished' : 'paused',
    }
  }
  pause() {
    this.cancel?.abort()
  }
  async start(rows?: unknown, retryKey?: string) {
    if (this.cancel) throw Error('כבר מתבצע ניתוח. עצרו אותו לפני החלפת קובץ.')
    const items = rows === undefined ? this.data.items : buildItems(rows)
    if (!items.length) throw Error('יש לטעון שאלון')
    if (retryKey && !items.some((i) => i.key === retryKey)) throw Error('לא נמצאה שורה')
    const cancel = (this.cancel = new AbortController())
    try {
      const info = await this.engine.info()
      if (this.data.digest && info.digest !== this.data.digest && rows === undefined)
        throw Error('המודל השתנה. התחילו ניתוח חדש.')
      this.data = {
        ...this.data,
        ...info,
        items,
        status: 'running',
        error: undefined,
        active: undefined,
      }
      for (const item of items) if (!retryKey || retryKey === item.key) item.error = undefined
      await this.save()
      void this.process(cancel, info, retryKey)
    } catch (e) {
      this.cancel = undefined
      throw e
    }
  }
  private async process(token: AbortController, info: { model: string; digest: string }, only?: string) {
    try {
      const groups = new Map<string, Item[]>()
      for (const item of this.data.items) {
        if (only ? only !== item.key : !!item.result) continue
        const group = groups.get(item.key) || []
        group.push(item)
        groups.set(item.key, group)
      }
      const queue = groups.entries()
      const slots = Math.max(1, Math.min(4, Number.parseInt(process.env.PLANNER_SLOTS || '1') || 1))
      this.data.active = []
      // Serialize checkpoints, while the local model may process independent source rows together.
      let checkpoint = Promise.resolve()
      const worker = async () => {
        for (const [key, group] of queue) {
          if (token.signal.aborted) break
          this.data.active!.push(key)
          this.data.revision++
          for (let attempt = 0; attempt < 3 && !token.signal.aborted; attempt++) {
            try {
              const result = await this.engine.predict(group[0].source, info, attempt, token.signal)
              if (token.signal.aborted) break
              for (const item of group) {
                item.result = result
                item.error = undefined
              }
              break
            } catch (e) {
              if (token.signal.aborted) break
              if (e instanceof TypeError || String(e).includes('Model HTTP')) throw e
              if (attempt === 2)
                for (const item of group)
                  item.error = 'לא התקבלה תוכנית תקינה לאחר שלושה ניסיונות. נדרשת בדיקה ידנית.'
            }
          }
          this.data.active = this.data.active?.filter((k) => k !== key)
          checkpoint = checkpoint.then(() => this.save())
          await checkpoint
        }
      }
      let failure: unknown
      await Promise.all(
        Array.from({ length: slots }, () =>
          worker().catch((e) => {
            failure = e
            token.abort()
          }),
        ),
      )
      if (failure) throw failure
      this.data.status =
        token.signal.aborted || this.data.items.some((i) => !i.result) ? 'paused' : 'finished'
    } catch (e) {
      this.data.status = 'failed'
      this.data.error = 'הניתוח נעצר. בדקו את שירות המודל המקומי והמשיכו מהרשומה האחרונה.'
      console.error('Analysis failed:', e instanceof Error ? e.message : 'unknown')
    } finally {
      this.data.active = undefined
      try {
        await this.save()
      } catch {
        this.data.status = 'failed'
        this.data.error = 'שמירת ההתקדמות נכשלה'
      }
      this.cancel = undefined
    }
  }
}

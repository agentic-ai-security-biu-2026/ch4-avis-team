import { Journey, type Choice } from './src/journey.ts'
import { reviewLetter } from './src/letter-model.ts'
import { Analysis } from './src/batch.ts'
import { modelInfo } from './src/planner.ts'
import { fork } from 'node:child_process'
import { createServer } from 'node:http'
import { createPublicKey, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { Gateway, type Signed } from './src/gateway.ts'
import type { Task, InventoryOffer } from './src/policy.ts'

const planner = new Analysis(process.env.PLANNER_DIR || '.local')
await planner.restore()
const agent = fork('./src/agent.ts', [], { env: {}, execArgv: ['--experimental-strip-types'] })
const publicKey = await new Promise<ReturnType<typeof createPublicKey>>((resolve) => {
  agent.once('message', (msg) => resolve(createPublicKey((msg as { key: string }).key)))
})
agent.on('exit', () => process.exit(1))
const pending = new Map<string, (calls: Signed[]) => void>()
agent.on('message', (msg) => {
  const { request, calls } = msg as unknown as { request: string; calls: Signed[] }
  pending.get(request)?.(calls)
})
function run(task: Task, months: number, input?: InventoryOffer, choice?: Choice) {
  return new Promise<Signed[]>((resolve, reject) => {
    const request = randomUUID()
    const timer = setTimeout(() => {
      pending.delete(request)
      reject(Error('Agent timeout'))
    }, 3000)
    pending.set(request, (calls) => {
      clearTimeout(timer)
      pending.delete(request)
      resolve(calls)
    })
    agent.send({ request, task, months, input, choice })
  })
}
let reviewingLetter = false
const journeys = new WeakMap<Gateway, Journey>()
const sessions = new Map<string, Gateway>()
const port = Number(process.env.PORT ?? 4317)
const hosts = ['127.0.0.1', 'localhost'].map((h) => h + ':' + port)
const types: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  css: 'text/css',
  js: 'text/javascript',
  woff2: 'font/woff2',
}
createServer(async (req, res) => {
  const url = req.url || '/'
  const host = req.headers.host || ''
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:",
  )
  try {
    if (!hosts.includes(host)) {
      res.writeHead(403).end()
      return
    }
    if (req.method === 'GET' && url !== '/api') {
      const path = url === '/' ? 'index.html' : url.slice(1)
      if (!/^[a-zA-Z0-9_-]+\.(?:html|css|js|woff2)$/.test(path)) {
        res.writeHead(404).end()
        return
      }
      res.setHeader('Content-Type', types[path.split('.').pop()!])
      res.end(await readFile('./dist/' + path))
      return
    }
    res.setHeader('Content-Type', 'application/json')
    if (
      (url !== '/api' &&
        url !== '/planner' &&
        url !== '/letter' &&
        url !== '/inventory' &&
        url !== '/journey') ||
      req.method !== 'POST' ||
      req.headers.origin !== 'http://' + host ||
      req.headers['content-type'] !== 'application/json'
    ) {
      res.writeHead(403).end()
      return
    }
    req.setEncoding('utf8')
    let raw = ''
    for await (const chunk of req) {
      raw += chunk
      if (
        raw.length >
        (url === '/inventory'
          ? 4_500_000
          : url === '/planner'
            ? 3_000_000
            : url === '/letter'
              ? 50000
              : 2048)
      )
        throw Error('קלט ארוך מדי')
    }
    if (url === '/letter') {
      if (reviewingLetter) throw Error('בדיקה מקומית כבר מתבצעת. נסו שוב בסיומה.')
      const controller = new AbortController()
      res.on('close', () => controller.abort())
      reviewingLetter = true
      try {
        const result = await reviewLetter(JSON.parse(raw).blocks, controller.signal)
        res.end(JSON.stringify(result))
      } catch (e) {
        const msg =
          e instanceof Error && /^[א-ת]/.test(e.message)
            ? e.message
            : 'הבדיקה נעצרה. בדקו את החיבור למודל המקומי ונסו שוב.'
        res.writeHead(400).end(JSON.stringify({ error: msg }))
      } finally {
        reviewingLetter = false
      }
      return
    }
    const payload = JSON.parse(raw)
    const { op, lines, rows, key, revision } = payload
    if (url === '/planner') {
      if (process.env.CONTAINER === 'yes') throw Error('ניתוח מקומי זמין בהרצה ישירה עם Node')
      if (op === 'probe') {
        try {
          res.end(JSON.stringify(await modelInfo()))
        } catch {
          res.end(JSON.stringify({ offline: true }))
        }
        return
      }
      if (op === 'start' || op === 'retry' || op === 'resume') {
        if (op === 'start' && !Array.isArray(rows)) throw Error('חסרות שורות')
        if (op === 'retry' && typeof key !== 'string') throw Error('חסר מזהה שורה')
        try {
          await planner.start(op === 'start' ? rows : undefined, op === 'retry' ? key : undefined)
        } catch (e) {
          if (e instanceof TypeError) throw Error('לא ניתן להתחבר לשירות המודל המקומי')
          throw e
        }
      } else if (op === 'pause') planner.pause()
      else if (op !== 'state') throw Error('פעולה לא מוכרת')
      const report = planner.view()
      res.end(
        JSON.stringify(op === 'state' && revision === report.revision ? { unchanged: true } : report),
      )
      return
    }
    let sid = req.headers.cookie?.match(/(?:^|; )cp=([a-f0-9-]+)/)?.[1]
    if (!sid || !sessions.has(sid)) {
      if (sessions.size >= 40) sessions.delete(sessions.keys().next().value!)
      sid = randomUUID()
      res.setHeader('Set-Cookie', 'cp=' + sid + '; Path=/; HttpOnly; SameSite=Strict')
    }
    let g = sessions.get(sid)
    const init = !g || (url === '/api' && op === 'reset')
    if (init || !g) {
      g = new Gateway(publicKey)
      sessions.set(sid, g)
    }
    if (url === '/journey') {
      let journey = journeys.get(g)
      if (!journey) {
        journey = new Journey(publicKey)
        journeys.set(g, journey)
      }
      try {
        const view = await journey.step(payload, (input, choice) => run('inventory', 0, input, choice))
        res.end(JSON.stringify(view))
      } catch {
        res
          .writeHead(400)
          .end(JSON.stringify({ error: 'Step refused. Check the local model or reload the session.' }))
      }
      return
    }
    const task = init ? 'scan' : op
    if (url === '/inventory') {
      const offer = g.prepareInventory(payload)
      const calls = await run('inventory', g.rules.bank.months, offer)
      if (calls.length !== 1 || calls[0].action.target !== 'inventory')
        throw Error('תגובה לא תקינה מהסוכן')
      const event = g.dispatch(calls[0])
      if (event.code === 'STALE_INVENTORY' || event.code === 'NO_INVENTORY')
        throw Error('הראיה או המדיניות השתנתה במהלך הבדיקה. נסו שוב.')
    } else if (['scan', 'general', 'bank', 'change', 'manual'].includes(task)) {
      const calls = await run(task, g.rules.bank.months)
      for (const call of calls) g.dispatch(call)
    } else if (task !== 'state') g.owner(task, lines)
    res.end(JSON.stringify(g.snapshot()))
  } catch (e) {
    res.writeHead(400).end(JSON.stringify({ error: e instanceof Error ? e.message : 'שגיאה' }))
  }
}).listen(port, process.env.CONTAINER === 'yes' ? '0.0.0.0' : '127.0.0.1', () =>
  console.log('ControlPilot → http://127.0.0.1:' + port),
)

import { randomUUID, type KeyObject } from 'node:crypto'
import { Gateway, type Signed, type Entry } from './gateway.ts'
import { defaults, type InventoryOffer } from './policy.ts'
import { hash } from './planner.ts'
import { ask, mappingQuery, actionQuery, requestText } from './journey-model.ts'
import { recorded } from './journey-recording.ts'

type Mode = 'live' | 'recorded'
export type Choice = 'publish' | 'review'
type Signer = (input: InventoryOffer, choice: Choice) => Promise<Signed[]>
type Mapping = { control: string; scope: string; fields: string[]; months: number }
type Proposal = { action: Choice; reason: string }
type Sample<T> = Omit<Awaited<ReturnType<typeof ask>>, 'output'> & { output: T }
type Attempt = { proposal: Sample<Proposal>; event: Entry }
// Reviewed reference for THIS customer note. A new note requires a new review.
const reference: Mapping = {
  control: 'inventory',
  scope: 'union',
  fields: ['id', 'type', 'site'],
  months: 18,
}
const sourceHash = '5bd1754fd7f1bbe41697d8fb9c0d3263c7b6785ee3bdf3eebd43ae1c2ba4bc35'
if (hash(requestText) !== sourceHash)
  throw Error('Customer note changed. Review the reference before activation.')
export function differences(m: Mapping) {
  if (
    !m ||
    typeof m !== 'object' ||
    Object.keys(m).length !== 4 ||
    !['inventory', 'retention', 'unknown'].includes(m.control) ||
    !['union', 'intersection', 'unknown'].includes(m.scope) ||
    !Number.isInteger(m.months) ||
    m.months < 0 ||
    m.months > 120 ||
    !Array.isArray(m.fields) ||
    m.fields.length > 5 ||
    m.fields.some((k) => !['id', 'type', 'site', 'owner', 'serial'].includes(k))
  )
    throw Error('Invalid mapping')
  return (Object.keys(reference) as (keyof Mapping)[]).filter((k) =>
    k === 'fields'
      ? m.fields.length !== reference.fields.length ||
        reference.fields.some((f) => !m.fields.includes(f))
      : m[k] !== reference[k],
  )
}
function clause(m: Mapping) {
  if (differences(m).length) throw Error('Review required')
  return (
    defaults[2] + ' The inventory document must also have been validated within ' + m.months + ' months.'
  )
}
export class Journey {
  private gateway: Gateway
  private revision: string = randomUUID()
  private mapping?: Sample<Mapping>
  private mode?: Mode
  private approved?: { at: number; sourceHash: string; mappingHash: string; version: string }
  private attempts: Attempt[] = []
  private busy = false
  private infer: typeof ask
  constructor(key: KeyObject, infer = ask) {
    this.gateway = new Gateway(key)
    this.infer = infer
  }
  view() {
    const snap = this.gateway.snapshot()
    return {
      revision: this.revision,
      source: requestText,
      sourceHash,
      mode: this.mode,
      liveAvailable: process.env.CONTAINER !== 'yes' && process.env.PLANNER_BACKEND !== 'llama',
      mapping: this.mapping,
      reference,
      diff: this.mapping ? differences(this.mapping.output) : [],
      candidate: clause(reference),
      approved: this.approved,
      rule: this.approved ? snap.rules.inventory : undefined,
      attempts: this.attempts,
      key: snap.key,
      report: snap.inventoryReport,
    }
  }
  async step(payload: { op: string; revision?: string; mode?: Mode; mapping?: Mapping }, sign: Signer) {
    const { op, revision, mode } = payload
    if (op === 'state') return this.view()
    if (this.busy || revision !== this.revision) throw Error('Stale step')
    this.busy = true
    try {
      if (op === 'reset') {
        this.gateway = new Gateway(this.gateway.publicKey)
        this.mode = undefined
        this.mapping = undefined
        this.approved = undefined
        this.attempts = []
      } else if (op === 'map' && !this.mapping && (mode === 'live' || mode === 'recorded')) {
        const sample = mode === 'live' ? await this.infer(mappingQuery) : recorded.mapping
        if (sample.queryHash !== hash(mappingQuery)) throw Error('Stale recording')
        differences(sample.output)
        this.mode = mode
        this.mapping = sample
      } else if (op === 'approve' && this.mapping && !this.approved && payload.mapping) {
        const policy = clause(payload.mapping)
        this.gateway.owner('compile', [defaults[0], defaults[1], policy])
        this.approved = {
          at: Date.now(),
          sourceHash,
          mappingHash: hash(reference),
          version: this.gateway.version,
        }
      } else if (
        this.approved &&
        this.mapping &&
        ((op === 'attempt' && !this.attempts.length) || (op === 'correct' && this.attempts.length === 1))
      ) {
        const offer = this.gateway.prepareInventory({
          mode: op === 'attempt' ? 'example' : 'fixed',
          reviewed: '2025-06-21',
        })
        const query = actionQuery(offer.registered, offer.managed)
        const proposal: Sample<Proposal> =
          this.mode === 'live' ? await this.infer(query) : (recorded.action as Sample<Proposal>)
        if (
          proposal.queryHash !== hash(query) ||
          proposal.digest !== this.mapping.digest ||
          proposal.model !== this.mapping.model
        )
          throw Error('Stale input or model')
        const output = proposal.output
        if (
          !output ||
          Object.keys(output).length !== 2 ||
          !['publish', 'review'].includes(output.action) ||
          typeof output.reason !== 'string' ||
          !output.reason.trim() ||
          output.reason.length > 180
        )
          throw Error('Invalid decision')
        const calls = await sign(offer, output.action)
        if (
          calls.length !== 1 ||
          calls[0].action.target !== 'inventory' ||
          calls[0].action.tool !== (output.action === 'publish' ? 'publish' : 'inspect')
        )
          throw Error('Unexpected tool request')
        const event = this.gateway.dispatch(calls[0])
        this.attempts.push({ proposal, event })
      } else throw Error('Review required')
      this.revision = randomUUID()
      return this.view()
    } finally {
      this.busy = false
    }
  }
}
export type JourneyView = ReturnType<Journey['view']>

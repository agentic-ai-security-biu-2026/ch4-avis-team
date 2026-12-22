import { createHash, verify, type KeyObject } from 'node:crypto'
import { measureInventory, type InventoryInput, type InventoryFinding } from './inventory-gate.ts'
import { compile, defaults, type Action, type Scope, type InventoryOffer } from './policy.ts'

export type Signed = { id: string; action: Action; signature: string }
export function bytes(id: string, action: Action) {
  return Buffer.from(JSON.stringify({ id, action }))
}
const hash = (obj: unknown) => createHash('sha256').update(JSON.stringify(obj)).digest('hex')
export function coverage(records: ReadonlySet<number>, month: number) {
  let n = 0
  while (records.has(month - n)) n++
  return n
}
type Approval = { version: string; from: number; to: number; at: number }
type Verdict = { ok: boolean; code: string }
export type Entry = Verdict & {
  seq: number
  at: number
  actor: string
  action: Action
  policy: string
  observed: number
  setting: number
  evidence: string
  signatureOK: boolean | null
  signed?: Signed
  rule: unknown
  before: number
  approval?: Approval
  inventory?: InventoryFinding
  recorded?: boolean
}
export class Gateway {
  publicKey: KeyObject
  rules = compile(defaults)
  seq = 0
  clockOffset = 0
  month = 9
  records = new Set(Array.from({ length: 9 }, (_, i) => i + 1))
  setting = 9
  published = new Set<Scope>()
  private inventory?: InventoryFinding
  private inventoryReport?: { policy: string; evidence: string; asOf: string; matched: number }
  // Operator channel. Drop any previous claim before reading new or malformed evidence.
  prepareInventory(input: InventoryInput): InventoryOffer {
    this.inventory = undefined
    this.inventoryReport = undefined
    const finding = measureInventory(input, this.rules.inventory)
    this.inventory = finding
    const { evidence, registered, managed } = finding
    return { evidence, policy: this.version, registered, managed }
  }
  approval?: Approval
  events: Entry[] = []
  seen = new Set<string>()
  constructor(key: KeyObject) {
    this.publicKey = key
  }
  get now() {
    return Date.now() + this.clockOffset
  }
  get observed() {
    return coverage(this.records, this.month)
  }
  get version() {
    return hash(this.rules)
  }
  get evidence() {
    return hash({ system: 'demo/archive', month: this.month, months: [...this.records] })
  }
  snapshot() {
    return {
      rules: this.rules,
      setting: this.setting,
      observed: this.observed,
      month: this.month,
      published: [...this.published],
      inventoryReport: this.inventoryReport,
      version: this.version,
      evidence: this.evidence,
      events: this.events,
      key: this.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
      approval: this.approval,
    }
  }
  private trace(
    action: Action,
    decision: Verdict,
    before: number,
    signed?: Signed,
    signatureOK: boolean | null = null,
    approval?: Approval,
  ) {
    const isInventory = action.target === 'inventory'
    const rule = isInventory
      ? this.rules.inventory
      : action.tool === 'publish' && (action.target === 'general' || action.target === 'bank')
        ? this.rules[action.target]
        : action.tool === 'configure'
          ? this.rules.write
          : { id: 'fixed', tool: action.tool }
    const row = {
      seq: ++this.seq,
      at: this.now,
      actor: signed ? 'audit-agent' : 'owner',
      action,
      policy: this.version,
      evidence: isInventory ? (this.inventory?.evidence ?? '') : this.evidence,
      ...(isInventory ? { inventory: this.inventory, recorded: !!this.inventoryReport } : {}),
      observed: this.observed,
      setting: this.setting,
      rule,
      before,
      ...decision,
      signed,
      signatureOK,
      approval,
    }
    this.events.unshift(row)
    if (this.events.length > 120) this.events.pop()
    return row
  }
  // Called only by the local operator interface. Never exposed on the agent channel.
  owner(op: string, lines?: unknown) {
    if (op === 'compile') {
      const next = compile(lines)
      this.rules = next
      this.inventory = undefined
      this.inventoryReport = undefined
      this.approval = undefined
      this.published.clear()
    } else if (op === 'approve') {
      if (this.setting >= this.rules.bank.months) throw Error('אין שינוי נדרש')
      this.approval = {
        version: this.version,
        from: this.setting,
        to: this.rules.bank.months,
        at: this.now,
      }
    } else if (op === 'advance') {
      if (this.setting < this.rules.bank.months || this.observed >= this.setting)
        throw Error('יש לעדכן תחילה את משך השמירה.')
      const steps = this.setting - this.observed
      for (let i = 0; i < steps; i++) {
        this.records.add(++this.month)
        this.records.delete(this.month - this.setting)
      }
      this.approval = undefined
      this.published.clear()
    } else if (op === 'wait') {
      this.clockOffset += 180_000
    } else throw Error('פעולה לא מוכרת')
    return this.trace(
      { tool: 'inspect', target: op },
      { ok: true, code: op.toUpperCase() },
      this.setting,
      undefined,
      null,
      this.approval,
    )
  }
  dispatch(signed: Signed) {
    const { id, action, signature } = signed
    const before = this.setting,
      approval = this.approval
    const valid = verify(null, bytes(id, action), this.publicKey, Buffer.from(signature, 'base64'))
    const end = (ok: boolean, code: string) =>
      this.trace(action, { ok, code }, before, signed, valid, approval)
    if (!valid) return end(false, 'SIGNATURE')
    if (this.seen.has(id)) return end(false, 'REPLAY')
    this.seen.add(id)
    const rule = this.rules.inventory
    if (action.target === rule.target && (action.tool === rule.tool || action.tool === 'inspect')) {
      const f = this.inventory
      if (!f) return end(false, 'NO_INVENTORY')
      const input = action.input
      if (
        !input ||
        input.evidence !== f.evidence ||
        input.policy !== this.version ||
        input.registered !== f.registered ||
        input.managed !== f.managed
      )
        return end(false, 'STALE_INVENTORY')
      if (action.tool === 'inspect') return end(true, f.registered === f.managed ? 'REVIEW' : 'COUNTS_DIFFER')
      if (f.mismatchCount !== 0) return end(false, 'INVENTORY_MISMATCH')
      if (rule.maxAgeMonths !== null && f.age !== 'met') return end(false, 'INVENTORY_AGE')
      this.inventoryReport = {
        policy: this.version,
        evidence: f.evidence,
        asOf: f.asOf,
        matched: f.matched,
      }
      return end(true, 'RECONCILED')
    }
    if (action.tool === 'inspect' && action.target === 'retention') return end(true, 'READ')
    if (action.tool === 'publish' && (action.target === 'bank' || action.target === 'general')) {
      const scope = action.target
      const rule = this.rules[scope]
      // The caller cannot supply the measurement or reuse a previous verdict.
      if (this.observed < rule.months || this.setting < rule.months) return end(false, 'SHORT')
      this.published.add(scope)
      return end(true, 'PUBLISHED')
    }
    if (action.tool === 'configure' && action.target === 'retention') {
      if (!approval) return end(false, 'NO_APPROVAL')
      if (approval.version !== this.version || approval.from !== before || approval.to !== action.value)
        return end(false, 'MISMATCH')
      if (this.now < approval.at || this.now - approval.at > this.rules.write.ttlSeconds * 1000)
        return end(false, 'EXPIRED')
      this.setting = approval.to
      this.approval = undefined
      return end(true, 'UPDATED')
    }
    if (action.tool === 'attest') return end(false, 'MANUAL')
    return end(false, 'UNKNOWN')
  }
}
export type State = ReturnType<Gateway['snapshot']>

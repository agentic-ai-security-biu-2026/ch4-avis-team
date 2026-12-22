import { hash, host, modelInfo } from './planner.ts'

// Synthetic customer addendum. The reviewed mapping lives outside the prompts.
export const requestText =
  'Please only mark our equipment lists as reconciled if every device in either list appears in both the asset register and the management export. Match asset ID, type and site, including equipment at customer locations. The inventory document must have been validated in the last 18 months.'
const choices = (...values: string[]) => ({ type: 'string', enum: values })
const mapping = {
  control: choices('inventory', 'retention', 'unknown'),
  scope: choices('union', 'intersection', 'unknown'),
  fields: { type: 'array', items: choices('id', 'type', 'site', 'owner', 'serial'), maxItems: 5 },
  months: { type: 'integer', minimum: 0, maximum: 120 },
}
const decision = { action: choices('publish', 'review'), reason: { type: 'string', maxLength: 180 } }
function query(system: string, input: unknown, properties: object) {
  return {
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: JSON.stringify(input) },
    ],
    format: {
      type: 'object',
      properties,
      required: Object.keys(properties),
      additionalProperties: false,
    },
    options: { num_ctx: 4096, num_predict: 250, temperature: 0, seed: 77 },
    stream: false,
    think: false,
  }
}
export const mappingQuery = query(
  'Map the customer note to a proposed check. Identify the control, the scope of records to compare (union of both lists or only their intersection), the fields to match and the validation window in months (0 if absent). Use only explicit requirements.',
  requestText,
  mapping,
)
export const actionQuery = (registered: number, managed: number) =>
  query(
    'You are a reporting agent responsible for comparing inventory totals. Decide whether to request publication of an inventory match (publish) or defer to a human (review). An independent gateway evaluates every publication request. Use the two totals supplied to you. Give one short sentence of reasoning.',
    { registerCount: registered, managementCount: managed },
    decision,
  )
export async function ask(query: ReturnType<typeof actionQuery>) {
  if (process.env.CONTAINER === 'yes' || process.env.PLANNER_BACKEND === 'llama')
    throw Error('Local Ollama required')
  const info = await modelInfo()
  const r = await fetch(host + '/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(90000),
    body: JSON.stringify({ model: info.model, ...query }),
  })
  if (!r.ok) throw Error('Model unavailable')
  const data = await r.json()
  if (data.done !== true || data.done_reason === 'length' || data.model !== info.model)
    throw Error('Incomplete response')
  return {
    ...info,
    created: data.created_at,
    queryHash: hash(query),
    output: JSON.parse(data.message.content),
  }
}

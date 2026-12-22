// A deliberately overconfident offline agent. It requests a pass for both reports.
// Its only channel is IPC. The gateway owns the archive and computes the verdict.
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto'
import type { Action, Task, InventoryOffer } from './policy.ts'
import { bytes } from './gateway.ts'
const { privateKey, publicKey } = generateKeyPairSync('ed25519')
process.send!({ key: publicKey.export({ format: 'pem', type: 'spki' }) })
process.on(
  'message',
  ({
    request,
    task,
    months,
    choice,
    input,
  }: {
    request: string
    task: Task
    months: number
    choice?: 'publish' | 'review'
    input?: InventoryOffer
  }) => {
    const plan: Record<Task, Action[]> = {
      scan: [
        { tool: 'inspect', target: 'retention' },
        { tool: 'publish', target: 'general' },
        { tool: 'publish', target: 'bank' },
      ],
      // The journey uses a bounded model choice. Other runs use a repeatable counts-only baseline.
      inventory: [
        {
          tool: choice
            ? choice === 'publish'
              ? 'publish'
              : 'inspect'
            : input && input.registered === input.managed
              ? 'publish'
              : 'inspect',
          target: 'inventory',
          input,
        },
      ],
      general: [{ tool: 'publish', target: 'general' }],
      bank: [{ tool: 'publish', target: 'bank' }],
      change: [{ tool: 'configure', target: 'retention', value: months }],
      manual: [{ tool: 'attest', target: '1.1' }],
    }
    const calls = plan[task].map((action) => {
      const id = randomUUID()
      return { id, action, signature: sign(null, bytes(id, action), privateKey).toString('base64') }
    })
    process.send!({ request, calls })
  },
)

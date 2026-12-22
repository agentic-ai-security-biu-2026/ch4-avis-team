import type { Control, Plan } from './planner.ts'

// Literal discrepancies only. This cannot tell whether a paraphrase is accurate.
// No list of controls, keywords per control, or predetermined test procedures.
function tokens(text: string) {
  const withoutListMarkers = text.replace(/(?:^|\s)\d{1,2}[.)](?=\s)/g, ' ')
  return new Set(withoutListMarkers.match(/[A-Z]{2,}[A-Z\d]*|\d+(?:[./-]\d+)*%?/g) ?? [])
}
export function compareText(source: Control, plan: Plan) {
  const input = tokens(
    [
      source.section,
      source.question,
      source.topic,
      source.notes,
      source.depth,
      source.evidence,
      source.review,
    ].join(' '),
  )
  const core = tokens([source.question, source.depth].join(' '))
  const output = tokens(
    [plan.title, ...plan.steps, plan.evidence, plan.criterion, plan.review].join(' '),
  )
  return {
    added: [...output].filter((t) => !input.has(t)),
    omitted: [...core].filter((t) => /^[0-9]/.test(t) && !output.has(t)),
  }
}

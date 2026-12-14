// A question's short name and simple line drawing, for recognising it at a glance.
import type { RecordOf } from './model.ts'
import { ofType } from './store.ts'

const cards = new Map(ofType('card').map((c) => [c.about, c]))
export const cardOf = (questionId: string) => cards.get(questionId)

/** Colour and thickness are set in style.css, the same for every sketch. */
export function Sketch({ of }: { of: RecordOf<'card'> | undefined }) {
  if (!of?.sketch) return null
  return (
    <svg className="sketch" viewBox="0 0 100 100" role="img" aria-label={of.sketch.alt}>
      {of.sketch.lines.map((d) => <path key={d} d={d} />)}
    </svg>
  )
}

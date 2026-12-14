// A question's short name and freehand drawing, for recognising it at a glance.
import type { RecordOf } from './model.ts'
import { ofType } from './store.ts'

const cards = new Map(ofType('card').map((c) => [c.about, c]))
export const cardOf = (questionId: string) => cards.get(questionId)

/** Line thickness and everything else about the style is set in style.css, the same for every sketch. */
export function Sketch({ of }: { of: RecordOf<'card'> | undefined }) {
  if (!of?.sketch) return null
  return (
    <svg className="sketch" viewBox="0 0 100 100" role="img" aria-label={of.sketch.alt}>
      {of.sketch.strokes.map((s, i) => <path key={i} d={s.d} stroke={s.color ?? 'currentColor'} />)}
    </svg>
  )
}

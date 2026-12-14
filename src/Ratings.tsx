import { narrower, scope } from './graph.ts'
import { ratingGraph, type Rule } from './lens.ts'
import { probabilityFor, rateClaim, rateQuestion, ratingText, STATES, weightOf, type Rating } from './rate.ts'
import { labelOf } from './store.ts'

export function ClaimRating({ rating }: { rating: Rating }) {
  const p = probabilityFor(rating)
  const half = Math.sqrt(p * (1 - p) / (rating.for + rating.against + 3))
  const left = Math.max(0, p - half)
  const right = Math.min(1, p + half)
  return (
    <div className="claim-rating">
      <span>{ratingText(rating)}</span>
      {rating.state !== "can't be rated" && (
        <span className="rating-scale" role="img" aria-label={`Evidence range, from against to for. ${ratingText(rating)}`}>
          <span aria-hidden>−</span>
          <span className="rating-track"><span className="rating-band" style={{ left: `${left * 100}%`, width: `${(right - left) * 100}%` }} /></span>
          <span aria-hidden>+</span>
        </span>
      )}
    </div>
  )
}

export function QuestionRating({ id, lens }: { id: string; lens: Rule[] }) {
  const totals = rateQuestion(scope([id, ...narrower(id)]).claims.map((c) => c.id), ratingGraph(lens))
  const states = STATES.filter((s) => totals[s])
  if (!states.length) return <p className="quiet">No claims yet</p>
  return (
    <div className="question-rating" aria-label="Claim ratings, including more specific questions">
      <div className="question-rating-bar" aria-hidden>{states.map((s) => <span key={s} style={{ flexGrow: totals[s] }} />)}</div>
      <ul>{states.map((s) => <li key={s}>{totals[s]} {s}</li>)}</ul>
    </div>
  )
}

const contribution = (weight: number) => !weight ? 'none' : weight < 1 ? 'barely any' : weight < 4 ? 'little' : 'some'

export function RatingTrace({ id, lens, select }: { id: string; lens: Rule[]; select: (id: string) => void }) {
  const rating = rateClaim(id, ratingGraph(lens))
  const studies = [...rating.studies].sort((a, b) => weightOf(b) - weightOf(a))
  return (
    <section>
      <h3>Evidence rating</h3>
      <ClaimRating rating={rating} />
      {rating.limits.length > 0 && <ul>{rating.limits.map((limit) => <li key={limit}>{limit}</li>)}</ul>}
      {studies.map((s, i) => {
        const papers = s.papers.map(labelOf).join(' · ')
        const distinguish = s.papers.length === 1 && studies.some((other) =>
          other.study !== s.study && other.papers.length === 1 && other.papers[0] === s.papers[0])
        const weight = s.ignored ?? (!weightOf(s) ? 'inconclusive' : [
          s.for ? `${contribution(s.for)} for` : '',
          s.against ? `${contribution(s.against)} against` : '',
        ].filter(Boolean).join(', '))
        return (
          <details key={i} className="rating-study">
            <summary>{papers}{distinguish && <span className="quiet"> · {s.steps[0]}</span>} · {weight}</summary>
            {s.via && <p>Via <button className="text-link" onClick={() => select(s.via!)}>{labelOf(s.via)}</button></p>}
            {s.papers.map((paper) => <p key={paper}><button className="text-link" onClick={() => select(paper)}>{labelOf(paper)}</button></p>)}
            <ul>{s.steps.map((step, index) => <li key={index}>{step}</li>)}</ul>
          </details>
        )
      })}
    </section>
  )
}

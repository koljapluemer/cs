// What there is to say about a question beyond its card. The same on the homepage and on question pages.
import { connections, narrower, scope, studiesUnder } from './graph.ts'
import { Icon } from './icons.tsx'
import type { Rule } from './lens.ts'
import { predicates, type RecordOf } from './model.ts'
import { cardOf, Sketch } from './Sketch.tsx'
import { about, labelOf, plural } from './store.ts'
import { QuestionRating } from './Ratings.tsx'
import { TallyLine } from './StudyDots.tsx'

export const countStudies = (n: number) => (n === 0 ? 'No studies yet' : plural(n, 'study', 'studies'))
export const KeyMark = () => <span className="key-mark"><Icon of="key-question" /> Key question</span>

/** Who endorsed or disputed an assertion, and why. */
function Reviews({ of }: { of: string }) {
  return about(of, 'endorses', 'disputes').map((a) => (
    <p key={a.id} className="quiet">
      <Icon of={a.predicate} /> {predicates[a.predicate].label[0].toUpperCase() + predicates[a.predicate].label.slice(1)} by {labelOf(a.by)}: {a.reason}
    </p>
  ))
}

export function QuestionDetails({ question, lens, select }: { question: RecordOf<'question'>; lens: Rule[]; select: (id: string) => void }) {
  const own = scope(question.id).claims
  const specific = narrower(question.id)
  const below = scope(specific).claims.filter((c) => !own.includes(c))
  const connected = connections(question.id)
  const claims = (items: RecordOf<'claim'>[]) => (
    <ul className="rows">{items.map((c) => <li key={c.id}><div><button className="text-link" onClick={() => select(c.id)}>{c.label}</button><TallyLine claim={c.id} lens={lens} /></div></li>)}</ul>
  )
  return (
    <>
      <Sketch of={cardOf(question.id)} />
      <p className="quiet">{countStudies(studiesUnder(question.id))}{specific.length > 0 && ', including more specific questions'}</p>
      <QuestionRating id={question.id} lens={lens} />
      {question.note && <p>{question.note}</p>}
      {about(question.id, 'key-question').map((a) => <div key={a.id} className="panel"><KeyMark /><p>{a.reason}</p><Reviews of={a.id} /></div>)}
      <h3>Claims</h3>
      {own.length ? claims(own) : <p className="quiet">No claims about this question itself yet.</p>}
      {below.length > 0 && <details><summary>{below.length} more under more specific questions</summary>{claims(below)}</details>}
      {['Broader', 'More specific', 'Related'].map((relation) => {
        const group = connected.filter((q) => q.relation === relation)
        return group.length > 0 && (
          <section key={relation}>
            <h3>{relation} questions</h3>
            <ul className="rows">
              {group.map(({ id, question: other, reason }) => (
                <li key={id}>
                  <Icon of={relation} />
                  <div>
                    <button className="text-link" onClick={() => select(other.id)}>{other.label}</button>
                    <p className="quiet">{reason}</p>
                    <Reviews of={id} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}

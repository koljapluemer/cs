import { Icon } from './icons.tsx'
import { predicates } from './model.ts'
import { about, assertions, get, labelOf } from './store.ts'

/** Who endorsed or disputed an assertion, and why. */
export function Reviews({ of }: { of: string }) {
  return about(of, 'endorses', 'disputes').map((a) => (
    <p key={a.id} className="quiet">
      <Icon of={a.predicate} /> {predicates[a.predicate].label[0].toUpperCase() + predicates[a.predicate].label.slice(1)} by {labelOf(a.by)}: {a.reason}
    </p>
  ))
}

export function ConnectedQuestions({ id, hrefFor }: { id: string; hrefFor: (id: string) => string }) {
  const connected = assertions.flatMap((a) => {
    if (a.predicate !== 'narrows-question' && a.predicate !== 'related-question') return []
    const outgoing = a.subject === id
    const target = get('question', outgoing ? a.object : a.object === id ? a.subject : undefined)
    if (!target) return []
    const relation = a.predicate === 'related-question' ? 'Related' : outgoing ? 'Broader' : 'More specific'
    return [{ id: a.id, target, relation, reason: a.reason }]
  })
  if (!connected.length) return null
  return (
    <>
      <h2>Connected questions</h2>
      {['Broader', 'More specific', 'Related'].map((relation) => {
        const group = connected.filter((q) => q.relation === relation)
        return group.length > 0 && (
          <section key={relation}>
            <h3>{relation}</h3>
            <ul className="rows">
              {group.map(({ id, target, reason }) => (
                <li key={id} title={reason}>
                  <Icon of={relation} />
                  <div>
                    <a href={hrefFor(target.id)}>{target.label}</a>
                    {relation === 'Related' && <p className="quiet">{reason}</p>}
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

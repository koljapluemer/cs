// How a paper is linked to the other papers we have.
import { questionsWith } from './graph.ts'
import { Icon } from './icons.tsx'
import { PAPER_LINKS, predicates } from './model.ts'
import { assertions, citations, labelOf, referencesOf, sameAuthors } from './store.ts'
import { hashFor } from './url.ts'

/** `study` is false for web pages, blog posts and talks, which have no reference list to miss. */
export function PaperLinks({ id, page, select, study = true }: { id: string; page?: string; select: (id: string) => void; study?: boolean }) {
  const list = referencesOf(id)
  const judged = assertions.filter((a) => PAPER_LINKS.includes(a.predicate) && (a.subject === id || a.object === id))
  const cites = citations.filter((c) => c.citing === id).map((c) => ({ paper: c.cited, names: [] as string[] }))
  const citedBy = citations.filter((c) => c.cited === id).map((c) => ({ paper: c.citing, names: [] as string[] }))
  const group = (title: string, icon: string, papers: typeof cites, none?: string) =>
    (papers.length > 0 || none) && (
      <section>
        <h3>{title}</h3>
        {papers.length ? (
          <ul className="rows">
            {papers.map(({ paper, names }) => (
              <li key={paper}>
                <Icon of={icon} />
                <div>
                  <button className="text-link" onClick={() => select(paper)}>{labelOf(paper)}</button>
                  {names.length > 0 && <span className="quiet block">{names.join(', ')}</span>}
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="quiet">{none}</p>}
      </section>
    )
  const questions = questionsWith(id).filter((q) => q.question.id !== page)

  return (
    <>
      {questions.length > 0 && (
        <section>
          <h3>{page ? 'Also has evidence on' : 'Has evidence on'}</h3>
          <ul className="rows">
            {questions.map(({ question, claims }) => (
              <li key={question.id}><Icon of="question" /><a href={hashFor(question.id, [...claims.map((c): [string, string] => ['open', c]), ['about', id]])}>{question.label}</a></li>
            ))}
          </ul>
        </section>
      )}
      {judged.length > 0 && <section>
        <h3>Other paper links</h3>
        <ul className="rows">{judged.map((a) => {
          const outgoing = a.subject === id
          const other = outgoing ? a.object! : a.subject
          return <li key={a.id}><Icon of={a.predicate} /><div>
            <b className="stance">{outgoing || a.predicate === 'may-share-data-with' ? predicates[a.predicate].label : `Incoming · ${predicates[a.predicate].label}`}</b>
            <button className="text-link" onClick={() => select(other)}>{labelOf(other)}</button>
            <p>{a.reason}</p>
          </div></li>
        })}</ul>
      </section>}
      {group('Cites', 'cites', cites, !study ? undefined : list ? 'No citation of another paper here was found.' : 'No public reference list was found.')}
      {group('Cited by', 'cited-by', citedBy, study ? 'No citation by another paper here was found.' : undefined)}
      {list && <p className="quiet small">Only papers on this site are listed. {Math.min(list.cites.length, list.entries)} of this paper’s {list.entries} references could be identified, through {list.sources.join(' and ')} on {list.at.slice(0, 10)}.</p>}
      {group('Same authors', 'person', sameAuthors(id))}
    </>
  )
}

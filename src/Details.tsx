import { ExternalLink, Eye, Maximize2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { CheckDetails, Evidence } from './CheckMarks.tsx'
import { RatingTrace } from './Ratings.tsx'
import { recordChecks } from './rate.ts'
import { Footprint } from './Footprint.tsx'
import { describe, encode, ratingGraph, rulesAgainst, type Rule } from './lens.ts'
import { Icon, Kind } from './icons.tsx'
import { authorsOf, checks, findingField, formOf, FORM_WORDS, isStance, isStudyForm, NOT_REPORTED, predicates, site, typeOf, type Author, type RecordOf } from './model.ts'
import { PaperLinks } from './PaperLinks.tsx'
import { QuestionDetails } from './QuestionDetails.tsx'
import { about, accessOf, assertions, get, labelOf, ofType, paperUrl, readOf, records } from './store.ts'

/** Without `toggle`, there are no buttons to leave anything out. */
type Props = { id: string; select: (id: string) => void; lens: Rule[]; toggle?: (rule: Rule) => void; page?: string }

function Fields({ rows }: { rows: [string, ReactNode][] }) {
  return <dl>{rows.map(([name, value], i) => <div key={i}><dt>{name}</dt><dd className={value === NOT_REPORTED ? 'quiet' : ''}>{value}</dd></div>)}</dl>
}

function SearchFields({ search: r, link }: { search: RecordOf<'search'>; link: (id: string) => ReactNode }) {
  return <>
    <Fields rows={[
      ['Where', r.where.join(', ')], ['Query', r.query],
      ['Repeatable', r.repeatable ? 'yes' : 'no'], ['Results', r.results], ['Screened', r.screened],
    ]} />
    {r.note && <p>{r.note}</p>}
    {r.added.length > 0 && <><h4>Added</h4><ul>{r.added.map((paper) => <li key={paper}>{link(paper)}</li>)}</ul></>}
    <h4>Left out</h4>
    {r.leftOut.length ? <ul>{r.leftOut.map((work) => <li key={work.work}><a href={work.work.startsWith('10.') ? `https://doi.org/${work.work}` : work.work}>{work.title}</a><p>{work.reason}</p></li>)}</ul> : <p>No potentially relevant works were left out.</p>}
  </>
}

function Toggle({ rule, lens, toggle }: { rule: Rule; lens: Rule[]; toggle: (rule: Rule) => void }) {
  const on = lens.some((r) => encode(r) === encode(rule))
  return <button className="btn btn-sm" onClick={() => toggle(rule)}>{on ? <Eye className="icon" aria-hidden /> : <Icon of="left-out" />}<span>{on ? 'Count again' : 'Leave out'}: {describe(rule)}</span></button>
}

export function Details({ id, select, lens, toggle, page }: Props) {
  const r = records.get(id)
  if (!r) return null
  const link = (target: string) => <button className="text-link" onClick={() => select(target)}>{labelOf(target)}</button>
  const toggles = (...rules: Rule[]) => toggle && <div className="buttons">{rules.map((rule) => <Toggle key={encode(rule)} rule={rule} lens={lens} toggle={toggle} />)}</div>
  const against = r.type === 'finding' ? rulesAgainst(lens, r) : []
  const comments = assertions.filter((a) => ['caveat', 'open-check', 'disputes', 'endorses', 'possible-explanation'].includes(a.predicate) && (a.subject === id || a.also?.includes(id)))
  const searchList = ofType('search').filter((search) => search.about === id)
  const proposals = assertions.filter((a) => a.predicate === 'proposes' && a.object === id)
  const paperChecks = r.type === 'person' ? ofType('paper').filter((p) => authorsOf(p).some((a) => a.person === id)).flatMap((p) => recordChecks(p, ratingGraph(lens))) : []
  const relatedClaims = r.type === 'claim' ? assertions.filter((a) => a.predicate === 'narrows-claim' && (a.subject === id || a.object === id)) : []
  const checksShown = ['paper', 'finding', 'claim', 'org', 'venue'].includes(r.type)
  const access = r.type === 'paper' ? accessOf(id) : undefined
  const venuePublisher = r.type === 'paper' ? get('venue', r.venue)?.publisher : undefined
  const publisher = venuePublisher === NOT_REPORTED ? undefined : venuePublisher
  const form = r.type === 'paper' ? formOf(r) : undefined
  const words = form && FORM_WORDS[form]
  // A web page or talk has no DOI, funding or publisher to report, so leave those out instead of showing them as missing.
  const applies = (value: unknown) => !form || isStudyForm(form) || value !== NOT_REPORTED
  const software = assertions.filter((a) => a.predicate === 'uses-software' && a.subject === id)
  const usedBy = assertions.filter((a) => a.predicate === 'uses-software' && a.object === id)
  const hosts = assertions.filter((a) => a.predicate === 'hosted-by' && a.subject === id)
  const relations = assertions.filter((a) => a.predicate === 'relation' && (a.subject === id || a.object === id))
  const authorList = (list: Author[]) => <ul>{list.map((a) => <li key={a.person ?? a.org}>{a.person
    ? <>{link(a.person)}, {a.org === NOT_REPORTED ? 'institution not reported' : link(a.org)}</>
    : link(a.org)}</li>)}</ul>
  const readings = r.type === 'paper' ? ofType('reading').filter((x) => x.paper === id) : []

  return (
    <article>
      {r.type === 'paper' && <Footprint paper={id} />}
      <Kind record={r} />
      {r.type !== 'assertion' && <h2>{labelOf(id)}</h2>}
      {against.length > 0 && <p className="notice"><Icon of="left-out" /><span>Left out: {against.map(describe).join('; ')}</span></p>}

      {r.type === 'assertion' && (
        <>
          {r.label && <h2>{r.label}</h2>}
          <p>{r.reason}</p>
          <Fields rows={[
            ['About', link(r.subject)],
            ...(r.object ? [['And', link(r.object)] as [string, ReactNode]] : []),
            ...(r.also ?? []).map((target): [string, ReactNode] => ['Also about', link(target)]),
            ...(r.check ? [[checks[r.check].question, r.answer] as [string, ReactNode]] : []),
            ...(isStance(r.predicate) ? [['Fit to claim', r.strength ?? (r.predicate === 'inconclusive-on' ? 'inconclusive' : 'weak · strength unchecked')] as [string, ReactNode]] : []),
          ]} />
          {r.evidence && <Evidence items={r.evidence} />}
          {r.check && r.answer === 'no' && toggles({ field: 'check', value: r.check })}
          {r.predicate === 'open-check' && assertions.filter((a) => a.predicate === 'settles' && a.object === id).map((a) => <p key={a.id}>Settled by {link(a.id)}</p>)}
        </>
      )}
      {r.type === 'finding' && (
        <>
          <p>{r.result}</p>
          <Fields rows={[
            ['Paper', link(r.paper)], ['Read from', r.readFrom], ['Kind of finding', r.kind ?? 'comparison'],
            ...(r.comparison ? [['Comparison', r.comparison] as [string, ReactNode]] : []),
            ...(r.measure ? [['Measure', r.measure] as [string, ReactNode]] : []),
            ['Participants', r.n], ['Design', r.design], ...site.findingFields.map(({ key, label }) => [label, findingField(r, key)] as [string, ReactNode]),
          ]} />
          <Evidence items={r.evidence} />
          <CheckDetails record={r} lens={lens} />
          <h3>What it says about the claims</h3>
          <ul className="rows">{assertions.filter((a) => a.subject === id && ['supports', 'opposes', 'inconclusive-on'].includes(a.predicate)).map((a) => <li key={a.id}><Icon of={a.predicate} /><div><button className="stance text-link" onClick={() => select(a.id)}>{predicates[a.predicate].label}{a.strength && ` · ${a.strength} fit`}</button>{link(a.object!)}<p>{a.reason}</p></div></li>)}</ul>
        </>
      )}
      {r.type === 'paper' && (
        <>
          <p>{r.title}</p>
          <div className="buttons">
            {paperUrl(r) && <a href={paperUrl(r)} target="_blank" rel="noreferrer" className="btn btn-sm btn-primary"><ExternalLink className="icon" aria-hidden /> {words!.open}</a>}
            {access?.status === 'free copy' && <a href={access.url} target="_blank" rel="noreferrer" className="btn btn-sm"><ExternalLink className="icon" aria-hidden /> Open a free copy</a>}
          </div>
          <Fields rows={[
            ['Year', r.year],
            ...(applies(r.venue) ? [['Venue', r.venue === NOT_REPORTED ? r.venue : link(r.venue)] as [string, ReactNode]] : []),
            ...(applies(publisher ?? NOT_REPORTED) ? [['Publisher', publisher ? link(publisher) : NOT_REPORTED] as [string, ReactNode]] : []),
            ...hosts.map((a): [string, ReactNode] => ['Hosted by', link(a.object!)]),
            ...(applies(r.funding) ? [['Funding', r.funding === NOT_REPORTED ? NOT_REPORTED : r.funding.join(', ')] as [string, ReactNode]] : []),
            ['Access', access ? <><Icon of={access.status} /> {access.status}{access.abstract === 'public' ? '' : ', no public abstract'} (checked {access.at.slice(0, 10)})</> : 'not checked'],
            ...(access?.note ? [['Access note', access.note] as [string, ReactNode]] : []),
            [words!.read, readOf(r)],
            ...readings.map((x): [string, ReactNode] => ['Copy read', `${x.level}, ${x.copy}, version: ${x.version}${x.note ? `. ${x.note}` : ''}`]),
            ['Found via', r.foundVia],
          ]} />
          <CheckDetails record={r} lens={lens} />
          <h3>Authors</h3>
          {r.authors === NOT_REPORTED && <p className="quiet">{NOT_REPORTED}</p>}
          {authorList(authorsOf(r))}
          <PaperLinks id={id} page={page} select={select} study={isStudyForm(form!)} />
          {toggles({ field: 'paper', value: id }, ...(publisher ? [{ field: 'publisher', value: publisher } as const] : []))}
        </>
      )}
      {r.type === 'software' && (
        <>
          <p>{r.name}</p>
          <div className="buttons"><a href={r.url} target="_blank" rel="noreferrer" className="btn btn-sm btn-primary"><ExternalLink className="icon" aria-hidden /> Open the repository</a></div>
          <Fields rows={[
            ['First released', r.year], ['Licence', r.licence],
            ...hosts.map((a): [string, ReactNode] => ['Hosted by', link(a.object!)]),
            ['Found via', r.foundVia],
            ...(r.note ? [['Note', r.note] as [string, ReactNode]] : []),
          ]} />
          <h3>Authors</h3>
          {r.authors === NOT_REPORTED && <p className="quiet">{NOT_REPORTED}</p>}
          {authorList(authorsOf(r))}
          <h3>Used by</h3>
          {usedBy.length ? <ul className="rows">{usedBy.map((a) => <li key={a.id}><Icon of="uses-software" /><div>{link(a.subject)}<p>{a.reason}</p>{a.evidence && <Evidence items={a.evidence} />}</div></li>)}</ul>
            : <p className="quiet">No study here is recorded as using it.</p>}
        </>
      )}
      {r.type === 'person' && <>
        {paperChecks.some((check) => check.answer === 'yes' || check.answer === 'no') && <section>
          <h3>Checks on papers by {r.label}</h3>
          <Fields rows={Object.entries(checks).flatMap(([key, rule]) => {
            const own = paperChecks.filter((c) => c.key === key)
            const yes = own.filter((c) => c.answer === 'yes').length
            const no = own.filter((c) => c.answer === 'no').length
            return yes || no ? [[rule.label, `${yes} yes, ${no} no`]] : []
          })} />
        </section>}
        {toggles({ field: 'person', value: id })}
      </>}
      {r.type === 'org' && toggles({ field: 'org', value: id }, { field: 'publisher', value: id })}
      {r.type === 'venue' && toggles({ field: 'venue', value: id })}
      {r.type === 'question' && (
        <>
          {id !== page && <a href={`#${id}`} className="btn btn-sm btn-primary"><Maximize2 className="icon" aria-hidden /> Open on its own</a>}
          <QuestionDetails question={r} lens={lens} select={select} />
        </>
      )}
      {r.type === 'claim' && (
        <>
          {r.note && <p>{r.note}</p>}
          <RatingTrace id={id} lens={lens} select={select} />
          <h3>Origin</h3>
          {typeof r.origin === 'string' || !r.origin ? <p>{r.origin ?? 'Not recorded'}</p> : 'source' in r.origin
            ? <Evidence items={[r.origin]} />
            : <blockquote>{r.origin.quote}<footer><a href={r.origin.url}>{r.origin.locator}</a></footer></blockquote>}
          {relatedClaims.length > 0 && <section><h3>Broader and more specific claims</h3><ul className="rows">
            {relatedClaims.map((a) => <li key={a.id}><Icon of="narrows-claim" /><div><b className="stance">{a.subject === id ? 'Broader claim' : 'More specific claim'}</b>{link(a.subject === id ? a.object! : a.subject)}<p>{a.reason}</p></div></li>)}
          </ul></section>}
          <ul className="rows">{assertions.filter((a) => a.object === id && isStance(a.predicate)).map((a) => <li key={a.id}><Icon of={a.predicate} /><div><b className="stance">{predicates[a.predicate].label}{a.strength && ` · ${a.strength} fit`}</b>{link(a.subject)}<p>{a.reason}</p><span className="quiet">{labelOf(get('finding', a.subject)!.paper)}</span></div></li>)}</ul>
        </>
      )}

      {checksShown && r.type !== 'paper' && r.type !== 'finding' && <CheckDetails record={r} lens={lens} />}
      {software.length > 0 && <section><h3>Software used</h3><ul className="rows">
        {software.map((a) => <li key={a.id}><Icon of="uses-software" /><div>{link(a.object!)}<p>{a.reason}</p>{a.evidence && <Evidence items={a.evidence} />}</div></li>)}
      </ul></section>}
      {relations.length > 0 && <section><h3>Other links</h3><ul className="rows">
        {relations.map((a) => {
          const outgoing = a.subject === id
          return <li key={a.id}><Icon of="relation" /><div>
            <b className="stance">{outgoing ? a.label : `Incoming · ${a.label}`}</b>
            {link(outgoing ? a.object! : a.subject)}<p>{a.reason}</p>{a.evidence && <Evidence items={a.evidence} />}
          </div></li>
        })}
      </ul></section>}
      {proposals.length > 0 && <section><h3>Proposed by</h3><ul className="rows">
        {proposals.map((a) => <li key={a.id}><Icon of="proposes" /><div>{link(a.subject)}<p>{a.reason}</p>{a.evidence && <Evidence items={a.evidence} />}</div></li>)}
      </ul></section>}
      {searchList.length > 0 && <section><h3>Searches</h3>
        {searchList.map((search) => <details key={search.id}>
          <summary>{search.lookedFor} · {search.where.join(', ')} · {search.at.slice(0, 10)}</summary>
          <SearchFields search={search} link={link} />
        </details>)}
      </section>}
      {r.type === 'search' && <>
        <Fields rows={[[ 'About', link(r.about)], ['Looked for', r.lookedFor]]} />
        <SearchFields search={r} link={link} />
      </>}
      {comments.length > 0 && (
        <>
          <h3>Comments</h3>
          <ul className="rows">{comments.map((a) => <li key={a.id}><div><Kind record={a} />{link(a.id)}</div></li>)}</ul>
        </>
      )}
      <p className="byline"><Icon of={typeOf(r.by)} /> Entered by {labelOf(r.by)}, {r.at.slice(0, 10)}</p>
    </article>
  )
}

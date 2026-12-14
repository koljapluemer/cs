import { ExternalLink, Eye, Maximize2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Footprint } from './Footprint.tsx'
import { describe, encode, rulesAgainst, type Rule } from './lens.ts'
import { Icon, Kind } from './icons.tsx'
import { authorsOf, NOT_REPORTED, predicates, typeOf, type RecordOf } from './model.ts'
import { PaperLinks } from './PaperLinks.tsx'
import { QuestionDetails } from './QuestionDetails.tsx'
import { about, accessOf, assertions, get, labelOf, ofType, paperUrl, readOf, records } from './store.ts'

/** Without `toggle`, there are no buttons to leave anything out. */
type Props = { id: string; select: (id: string) => void; lens: Rule[]; toggle?: (rule: Rule) => void; page?: string }

function Fields({ rows }: { rows: [string, ReactNode][] }) {
  return <dl>{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd className={value === NOT_REPORTED ? 'quiet' : ''}>{value}</dd></div>)}</dl>
}

function Evidence({ items }: { items: RecordOf<'finding'>['evidence'] }) {
  return items.map((e) => (
    <blockquote key={e.quote}>
      {e.quote}
      <footer>{labelOf(e.source)}, {e.locator}</footer>
    </blockquote>
  ))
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
  const comments = about(id, 'red-flag', 'caveat', 'disputes', 'endorses', 'possible-explanation')
  const access = r.type === 'paper' ? accessOf(id) : undefined
  const publisher = r.type === 'paper' ? get('venue', r.venue)?.publisher : undefined
  const readings = r.type === 'paper' ? ofType('reading').filter((x) => x.paper === id) : []

  return (
    <article>
      {r.type === 'paper' && <Footprint paper={id} />}
      <Kind record={r} />
      {r.type !== 'assertion' && <h2>{labelOf(id)}</h2>}
      {against.length > 0 && <p className="notice"><Icon of="left-out" /><span>Left out: {against.map(describe).join('; ')}</span></p>}

      {r.type === 'assertion' && (
        <>
          <p>{r.reason}</p>
          <Fields rows={[
            ['About', link(r.subject)],
            ...(r.object ? [['And', link(r.object)] as [string, ReactNode]] : []),
            ...(r.confidence !== undefined ? [['Confidence', `${Math.round(r.confidence * 100)}%, as judged by the author below`] as [string, ReactNode]] : []),
          ]} />
          {r.evidence && <Evidence items={r.evidence} />}
          {r.flag && toggles({ field: 'flag', value: r.flag })}
        </>
      )}
      {r.type === 'finding' && (
        <>
          <p>{r.result}</p>
          <Fields rows={[
            ['Paper', link(r.paper)], ['Read from', r.readFrom], ['Comparison', r.comparison], ['Measure', r.measure],
            ['Participants', r.n], ['Design', r.design], ['Exposure', r.exposure], ['Headset', r.headset], ['Task', r.task],
          ]} />
          <Evidence items={r.evidence} />
          <h3>What it says about the claims</h3>
          <ul className="rows">{assertions.filter((a) => a.subject === id && ['supports', 'opposes', 'inconclusive-on'].includes(a.predicate)).map((a) => <li key={a.id}><Icon of={a.predicate} /><div><b className="stance">{predicates[a.predicate].label}</b>{link(a.object!)}<p>{a.reason}</p></div></li>)}</ul>
        </>
      )}
      {r.type === 'paper' && (
        <>
          <p>{r.title}</p>
          <div className="buttons">
            {paperUrl(r) && <a href={paperUrl(r)} target="_blank" rel="noreferrer" className="btn btn-sm btn-primary"><ExternalLink className="icon" aria-hidden /> Open the paper</a>}
            {access?.status === 'free copy' && <a href={access.url} target="_blank" rel="noreferrer" className="btn btn-sm"><ExternalLink className="icon" aria-hidden /> Open a free copy</a>}
          </div>
          <Fields rows={[
            ['Year', r.year], ['Venue', r.venue === NOT_REPORTED ? r.venue : link(r.venue)], ['Publisher', publisher ? link(publisher) : NOT_REPORTED],
            ['Funding', r.funding === NOT_REPORTED ? NOT_REPORTED : r.funding.join(', ')],
            ['Preregistered', r.preregistered === NOT_REPORTED ? NOT_REPORTED : r.preregistered ? 'yes' : 'no'],
            ['Access', access ? <><Icon of={access.status} /> {access.status}{access.abstract === 'public' ? '' : ', no public abstract'} (checked {access.at.slice(0, 10)})</> : 'not checked'],
            ...(access?.note ? [['Access note', access.note] as [string, ReactNode]] : []),
            ['Read', readOf(r)],
            ...readings.map((x): [string, ReactNode] => ['Copy read', `${x.level}, ${x.copy}, version: ${x.version}${x.note ? `. ${x.note}` : ''}`]),
            ['Found via', r.foundVia],
          ]} />
          <h3>Authors</h3>
          {r.authors === NOT_REPORTED && <p className="quiet">{NOT_REPORTED}</p>}
          <ul>{authorsOf(r).map((a) => <li key={a.person}>{link(a.person)}, {a.org === NOT_REPORTED ? 'institution not reported' : link(a.org)}</li>)}</ul>
          <PaperLinks id={id} page={page} select={select} />
          {toggles({ field: 'paper', value: id }, ...(publisher ? [{ field: 'publisher', value: publisher } as const] : []))}
        </>
      )}
      {r.type === 'person' && toggles({ field: 'person', value: id })}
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
          <ul className="rows">{assertions.filter((a) => a.object === id && a.predicate !== 'addresses').map((a) => <li key={a.id}><Icon of={a.predicate} /><div><b className="stance">{predicates[a.predicate].label}</b>{link(a.subject)}<p>{a.reason}</p><span className="quiet">{labelOf(get('finding', a.subject)!.paper)}</span></div></li>)}</ul>
        </>
      )}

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

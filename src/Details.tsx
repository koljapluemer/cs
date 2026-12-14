import type { ReactNode } from 'react'
import { describe, encode, rulesAgainst, type Rule } from './lens.ts'
import { authorsOf, flags, NOT_REPORTED, predicates, type AnyRecord, type RecordOf } from './model.ts'
import { about, accessOf, assertions, get, labelOf, ofType, readOf, records } from './store.ts'

type Props = { id: string; select: (id?: string) => void; lens: Rule[]; toggle: (rule: Rule) => void; children?: ReactNode }

const kindOf = (r: AnyRecord) => (r.type === 'assertion' ? (r.flag ? `Red flag: ${flags[r.flag]}` : predicates[r.predicate].label) : r.type === 'org' ? 'institution or publisher' : r.type)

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

function Toggle({ rule, lens, toggle }: { rule: Rule; lens: Rule[]; toggle: Props['toggle'] }) {
  const on = lens.some((r) => encode(r) === encode(rule))
  return <button onClick={() => toggle(rule)}>{on ? 'Count again' : 'Leave out'}: {describe(rule)}</button>
}

export function Details({ id, select, lens, toggle, children }: Props) {
  const r = records.get(id)
  if (!r) return null
  const link = (target: string) => <button className="link" onClick={() => select(target)}>{labelOf(target)}</button>
  const toggles = (...rules: Rule[]) => <p className="buttons">{rules.map((rule) => <Toggle key={encode(rule)} rule={rule} lens={lens} toggle={toggle} />)}</p>
  const against = r.type === 'finding' ? rulesAgainst(lens, r) : []
  const comments = about(id, 'red-flag', 'caveat', 'disputes', 'possible-explanation')
  const access = r.type === 'paper' ? accessOf(id) : undefined
  const publisher = r.type === 'paper' ? get('venue', r.venue)?.publisher : undefined
  const readings = r.type === 'paper' ? ofType('reading').filter((x) => x.paper === id) : []
  const citedPapers = r.type === 'interpretation' ? r.reliesOn.flatMap((id) => get('paper', id) ?? []) : []

  return (
    <article>
      <span className="kind">{kindOf(r)}</span>
      {r.type !== 'assertion' && <h2>{labelOf(id)}</h2>}
      {against.length > 0 && <p className="notice">Left out: {against.map(describe).join('; ')}</p>}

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
          <ul>{assertions.filter((a) => a.subject === id && ['supports', 'opposes', 'inconclusive-on'].includes(a.predicate)).map((a) => <li key={a.id}><b className={a.predicate}>{predicates[a.predicate].label}</b> “{labelOf(a.object!)}”. {a.reason}</li>)}</ul>
        </>
      )}
      {r.type === 'paper' && (
        <>
          <p>{r.title}</p>
          <p className="buttons">
            {(r.doi !== NOT_REPORTED || r.url) && <a href={r.doi === NOT_REPORTED ? r.url : `https://doi.org/${r.doi}`} target="_blank" rel="noreferrer">Open the paper</a>}
            {access?.status === 'free copy' && <a href={access.url} target="_blank" rel="noreferrer">Open a free copy</a>}
          </p>
          <Fields rows={[
            ['Year', r.year], ['Venue', r.venue === NOT_REPORTED ? r.venue : link(r.venue)], ['Publisher', publisher ? link(publisher) : NOT_REPORTED],
            ['Funding', r.funding === NOT_REPORTED ? NOT_REPORTED : r.funding.join(', ')],
            ['Preregistered', r.preregistered === NOT_REPORTED ? NOT_REPORTED : r.preregistered ? 'yes' : 'no'],
            ['Access', access ? `${access.status}${access.abstract === 'public' ? '' : ', no public abstract'} (checked ${access.at.slice(0, 10)})` : 'not checked'],
            ...(access?.note ? [['Access note', access.note] as [string, ReactNode]] : []),
            ['Read', readOf(r)],
            ...readings.map((x): [string, ReactNode] => ['Copy read', `${x.level}, ${x.copy}, version: ${x.version}${x.note ? `. ${x.note}` : ''}`]),
            ['Found via', r.foundVia],
          ]} />
          <h3>Authors</h3>
          {r.authors === NOT_REPORTED && <p className="quiet">{NOT_REPORTED}</p>}
          <ul>{authorsOf(r).map((a) => <li key={a.person}>{link(a.person)}, {a.org === NOT_REPORTED ? 'institution not reported' : link(a.org)}</li>)}</ul>
          {toggles({ field: 'paper', value: id }, ...(publisher ? [{ field: 'publisher', value: publisher } as const] : []))}
        </>
      )}
      {r.type === 'person' && toggles({ field: 'person', value: id })}
      {r.type === 'org' && toggles({ field: 'org', value: id }, { field: 'publisher', value: id })}
      {r.type === 'venue' && toggles({ field: 'venue', value: id })}
      {r.type === 'interpretation' && r.text.split('\n\n').map((p) => <p key={p}>{p}</p>)}
      {citedPapers.length > 0 && (
        <ul>{citedPapers.map((p) => <li key={p.id}>{link(p.id)}</li>)}</ul>
      )}
      {r.type === 'claim' && (
        <>
          {r.note && <p>{r.note}</p>}
          <ul>{assertions.filter((a) => a.object === id && a.predicate !== 'addresses').map((a) => <li key={a.id}><b className={a.predicate}>{predicates[a.predicate].label}</b>: {labelOf(get('finding', a.subject)!.paper)}, {link(a.subject)}. {a.reason}</li>)}</ul>
        </>
      )}
      {children}

      {comments.length > 0 && (
        <>
          <h3>Comments</h3>
          <ul>{comments.map((a) => <li key={a.id}><b>{kindOf(a)}</b>: {link(a.id)}</li>)}</ul>
        </>
      )}
      <p className="quiet">Entered by {labelOf(r.by)}, {r.at.slice(0, 10)}</p>
    </article>
  )
}

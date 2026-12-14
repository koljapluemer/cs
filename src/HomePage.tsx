// All questions at once, as a map or a list.
import { Background, Controls, Handle, Position, ReactFlow, ReactFlowProvider, type Edge, type Node, type NodeProps } from '@xyflow/react'
import { Info, List, Maximize2, Network, Search } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { BendingEdge } from './BendingEdge.tsx'
import { ActionRow, TOUCH, ZoomForStyles, type Action } from './CardActions.tsx'
import { Details } from './Details.tsx'
import { DetailsPopup } from './DetailsPopup.tsx'
import { narrower, proposedUnder, scope, studiesUnder } from './graph.ts'
import { Icon } from './icons.tsx'
import { mapLayout } from './mapLayout.ts'
import { NodeLabelToggle, type NodeLabelPreference } from './NodeLabelToggle.tsx'
import type { RecordOf } from './model.ts'
import { countStudies, KeyMark } from './QuestionDetails.tsx'
import { cardOf, Sketch } from './Sketch.tsx'
import { about, assertions, newest, ofType, records } from './store.ts'
import { ClaimDots, Legend } from './StudyDots.tsx'
import { go, type Url } from './url.ts'
import { useLayout } from './useLayout.ts'

type View = 'map' | 'list'
type Summary = { question: RecordOf<'question'>; claims: RecordOf<'claim'>[]; studies: number; keyReasons: RecordOf<'assertion'>[]; text: string }
type MapNode = Node<{ summary: Summary; off: boolean; linked: boolean; longLabels: boolean }>

const homeUrl = (view: View, record?: string) => `#?view=${view}${record ? `&about=${record}` : ''}`
const evidenceUrl = (question: string) => `#${question}`
const BARELY = 1

const summaries: Summary[] = ofType('question')
  .map((question) => ({
    question,
    claims: scope(question.id).claims,
    studies: studiesUnder(question.id),
    keyReasons: about(question.id, 'key-question'),
    text: [question.label, cardOf(question.id)?.short, question.note, ...scope(question.id).claims.map((c) => c.label)].join(' ').toLowerCase(),
  }))
  .sort((a, b) => b.studies - a.studies)
const summaryOf = new Map(summaries.map((s) => [s.question.id, s]))

const links = (predicate: string) => assertions.filter((a) => a.predicate === predicate && summaryOf.has(a.subject) && summaryOf.has(a.object!))
const narrows = links('narrows-question')
const related = links('related-question')
const childrenOf = (id: string) => narrows.filter((a) => a.object === id).map((a) => summaryOf.get(a.subject)!).sort((a, b) => b.studies - a.studies)
const roots = summaries.filter((s) => !narrows.some((a) => a.subject === s.question.id))

// The broadest questions collect unrelated claims, so their dots wouldn't add up to anything.
const isBroadest = (s: Summary) => roots.includes(s) && childrenOf(s.question.id).length > 0
const Dots = ({ of }: { of: Summary }) => !isBroadest(of) && <ClaimDots claims={of.claims} />

const keyArea = new Set(summaries.filter((s) => s.keyReasons.length).flatMap((s) => [s.question.id, ...narrower(s.question.id)]))
function Opportunities({ question }: { question: string }) {
  const claims = proposedUnder(question)
  if (!claims.length) return null
  return <span className={`opportunities ${keyArea.has(question) ? 'key-opportunity' : 'quiet'}`}>
    {claims.map((claim) => <span key={claim.id}><Icon of="proposes" /> Untested proposal · {claim.label}</span>)}
  </span>
}

const sizeOf = (studies: number) => (studies <= BARELY ? 'small' : studies < 5 ? 'medium' : 'large')

function MapCard({ data: { summary, off, linked, longLabels }, selected }: NodeProps<MapNode>) {
  const { question, studies, keyReasons } = summary
  const card = cardOf(question.id)
  const short = longLabels ? undefined : card?.short
  const actions: Action[] = [
    { label: 'Details', icon: Info, pressed: selected, onClick: () => go(homeUrl('map', selected ? undefined : question.id)) },
    { label: 'Open on its own', icon: Maximize2, href: evidenceUrl(question.id) },
  ]
  return (
    <div title={short ? question.label : undefined} className={`record map-card ${sizeOf(studies)} ${off ? 'off' : ''} ${linked ? 'linked' : ''} ${selected ? 'selected' : ''}`}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <Sketch of={card} />
      <div>
        {keyReasons.length > 0 && <KeyMark />}
        <strong className={short ? 'short' : ''}>{short ?? question.label}</strong>
        <span className="quiet">{countStudies(studies)}</span>
        <Dots of={summary} />
        <Opportunities question={question.id} />
      </div>
      <Handle type="source" position={Position.Right} isConnectable={false} />
      <ActionRow actions={actions} />
    </div>
  )
}

const nodeTypes = { question: MapCard }
const edgeTypes = { map: BendingEdge }
const reviewClass = (id: string) => (about(id, 'disputes').length ? 'disputed' : '')

// Only broader and narrower questions shape the map, so it looks the same on every visit.
const graph: { nodes: MapNode[]; edges: Edge[] } = {
  nodes: summaries.map((summary) => ({ id: summary.question.id, type: 'question', position: { x: 0, y: 0 }, data: { summary, off: false, linked: false, longLabels: false } })),
  edges: narrows.map((a) => ({ id: a.id, source: a.object!, target: a.subject, type: 'map', className: reviewClass(a.id), selectable: false, focusable: false })),
}
function QuestionMap({ selected, matches, longLabels }: { selected?: string; matches: Set<string>; longLabels: boolean }) {
  const [hovered, setHovered] = useState<string>()
  const { place, placed, onNodesChange, onFocus } = useLayout(graph, mapLayout)
  const active = hovered ?? selected
  const shown = related.filter((a) => a.subject === active || a.object === active)
  const linked = new Set(shown.flatMap((a) => [a.subject, a.object!]))
  const nodes = graph.nodes.map((n) => ({
    ...place(n),
    data: { ...n.data, off: !matches.has(n.id), linked: linked.has(n.id), longLabels },
    selected: n.id === selected,
  }))
  const edges: Edge[] = [
    ...graph.edges.filter(placed),
    ...shown.filter((a) => placed({ id: a.id, source: a.subject, target: a.object! })).map((a) => ({ id: a.id, source: a.subject, target: a.object!, type: 'map', className: `related ${reviewClass(a.id)}`, selectable: false, focusable: false })),
  ]
  return (
    <ReactFlow
      aria-label="Cybersickness question map"
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={onNodesChange}
      onFocus={onFocus}
      onNodeMouseEnter={(_, n) => setHovered(n.id)}
      onNodeMouseLeave={() => setHovered(undefined)}
      nodesDraggable={false}
      nodesConnectable={false}
      nodesFocusable={TOUCH}
      elementsSelectable={false}
      elevateEdgesOnSelect={false}
      minZoom={0.15}
    >
      <ZoomForStyles />
      <Background />
      <Controls showInteractive={false} />
    </ReactFlow>
  )
}

/** Keeps the broader questions above a match, so its place stays visible. */
function QuestionList({ items, matches }: { items: Summary[]; matches: Set<string> }) {
  const shown = items.filter(({ question }) => [question.id, ...narrower(question.id)].some((id) => matches.has(id)))
  return shown.length > 0 && (
    <ul>
      {shown.map((summary) => {
        const { question, studies, keyReasons } = summary
        return <li key={question.id}>
          <a href={evidenceUrl(question.id)}>{question.label}</a>
          <span className="quiet">{countStudies(studies)}<Dots of={summary} /><Opportunities question={question.id} />{keyReasons.length > 0 && <KeyMark />}</span>
          <QuestionList items={childrenOf(question.id)} matches={matches} />
        </li>
      })}
    </ul>
  )
}

export function HomePage({ url: { params, trail }, longLabels, setLongLabels }: { url: Url } & NodeLabelPreference) {
  const [query, setQuery] = useState('')
  const [keyOnly, setKeyOnly] = useState(false)
  const [barelyOnly, setBarelyOnly] = useState(false)
  const asked = params.get('view')
  const view: View = asked === 'map' || asked === 'list' ? asked : matchMedia('(max-width: 800px)').matches ? 'list' : 'map'
  const asking = newest(params.get('about') ?? '')
  const selected = records.has(asking) ? asking : undefined
  // Claims and papers have no card here, so their details stay beside the question they were reached from.
  const lastCard = useRef<string>(undefined)
  if (!selected || summaryOf.has(selected)) lastCard.current = selected
  const close = () => {
    go(homeUrl(view))
    document.querySelector<HTMLElement>(`[data-id="${lastCard.current}"] .action-row button`)?.focus()
  }
  const matches = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    return new Set(
      summaries
        .filter((s) => words.every((w) => s.text.includes(w)) && (!keyOnly || s.keyReasons.length > 0) && (!barelyOnly || s.studies <= BARELY))
        .map((s) => s.question.id),
    )
  }, [query, keyOnly, barelyOnly])

  return (
    <div className={view === 'map' ? 'page' : ''}>
      <header>
        <h1 id="page-title" tabIndex={-1}>Cybersickness evidence</h1>
        <p className="intro">Cybersickness is the nausea, dizziness and discomfort people can get in VR. These are questions about it, from broad to specific, with what studies say.</p>
        <div className="toolbar">
          <label className="input input-sm search">
            <Search className="icon" aria-hidden />
            <input type="search" placeholder="Search questions and claims…" aria-label="Search questions and claims" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <fieldset>
            <legend>Only</legend>
            <label><input type="checkbox" className="toggle toggle-sm" checked={keyOnly} onChange={() => setKeyOnly(!keyOnly)} /><Icon of="key-question" /> Key questions</label>
            <label><input type="checkbox" className="toggle toggle-sm" checked={barelyOnly} onChange={() => setBarelyOnly(!barelyOnly)} /> At most {BARELY} study</label>
          </fieldset>
          <a className="btn btn-sm view-switch" href={homeUrl(view === 'map' ? 'list' : 'map')}>
            {view === 'map' ? <><List className="icon" aria-hidden /> Show as list</> : <><Network className="icon" aria-hidden /> Show as map</>}
          </a>
          {view === 'map' && <NodeLabelToggle longLabels={longLabels} setLongLabels={setLongLabels} />}
          <Legend grouped />
          <span className="quiet" role="status">{matches.size < summaries.length && `${matches.size} of ${summaries.length} questions`}</span>
        </div>
      </header>
      {view === 'map' ? (
        <main className="graph" id="main-content" tabIndex={-1}>
          <ReactFlowProvider>
            <QuestionMap selected={selected} matches={matches} longLabels={longLabels} />
            {selected && (
              <DetailsPopup key={selected} anchor={lastCard.current} close={close} back={trail.length ? () => go(homeUrl(view, trail.at(-1)), trail.slice(0, -1)) : undefined}>
                <Details id={selected} lens={[]} select={(id) => go(homeUrl(view, id), [...trail, selected])} />
              </DetailsPopup>
            )}
          </ReactFlowProvider>
        </main>
      ) : (
        <main className="question-list" id="main-content" tabIndex={-1}>{matches.size ? <QuestionList items={roots} matches={matches} /> : <p className="quiet">No question matches.</p>}</main>
      )}
    </div>
  )
}

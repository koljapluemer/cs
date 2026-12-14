// All questions at once, as a map or a list.
import { Background, BaseEdge, Controls, getBezierPath, Handle, Position, ReactFlow, ReactFlowProvider, useInternalNode, type Edge, type EdgeProps, type Node, type NodeProps } from '@xyflow/react'
import { ArrowRight, List, Network, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ConnectedQuestions, Reviews } from './ConnectedQuestions.tsx'
import { narrower, scope, studiesUnder } from './graph.ts'
import { Icon } from './icons.tsx'
import { mapLayout } from './mapLayout.ts'
import type { RecordOf } from './model.ts'
import { cardOf, Sketch } from './Sketch.tsx'
import { about, assertions, newest, ofType } from './store.ts'
import { ClaimDots, Legend, TallyLine } from './StudyDots.tsx'
import { useLayout } from './useLayout.ts'

type View = 'map' | 'list'
type Summary = { question: RecordOf<'question'>; claims: RecordOf<'claim'>[]; studies: number; keyReasons: RecordOf<'assertion'>[]; text: string }
type MapNode = Node<{ summary: Summary; off: boolean; linked: boolean }>

const homeUrl = (view: View, question?: string) => `#?view=${view}${question ? `&about=${question}` : ''}`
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
const keyQuestions = summaries.filter((s) => s.keyReasons.length)

const links = (predicate: string) => assertions.filter((a) => a.predicate === predicate && summaryOf.has(a.subject) && summaryOf.has(a.object!))
const narrows = links('narrows-question')
const related = links('related-question')
const childrenOf = (id: string) => narrows.filter((a) => a.object === id).map((a) => summaryOf.get(a.subject)!).sort((a, b) => b.studies - a.studies)
const roots = summaries.filter((s) => !narrows.some((a) => a.subject === s.question.id))

// The broadest questions collect unrelated claims, so their dots wouldn't add up to anything.
const isBroadest = (s: Summary) => roots.includes(s) && childrenOf(s.question.id).length > 0
const Dots = ({ of }: { of: Summary }) => !isBroadest(of) && <ClaimDots claims={of.claims} />

const countStudies = (n: number) => (n === 0 ? 'No studies yet' : `${n} ${n === 1 ? 'study' : 'studies'}`)
const sizeOf = (studies: number) => (studies <= BARELY ? 'small' : studies < 5 ? 'medium' : 'large')
const KeyMark = () => <span className="key-mark"><Icon of="key-question" /> Key question</span>

function MapCard({ data: { summary, off, linked }, selected }: NodeProps<MapNode>) {
  const { question, studies, keyReasons } = summary
  const card = cardOf(question.id)
  return (
    <a href={homeUrl('map', question.id)} aria-current={selected || undefined} title={card && question.label} draggable={false} className={`record map-card ${sizeOf(studies)} ${off ? 'off' : ''} ${linked ? 'linked' : ''} ${selected ? 'selected' : ''}`}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <Sketch of={card} />
      <div>
        {keyReasons.length > 0 && <KeyMark />}
        <strong className={card ? 'short' : ''}>{card?.short ?? question.label}</strong>
        <span className="quiet">{countStudies(studies)}</span>
        <Dots of={summary} />
      </div>
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </a>
  )
}

/** Leaves each card on the side that faces the other. Between cards in one column, it bends through the gap beside them. */
function MapEdge({ source, target }: EdgeProps) {
  const [from, to] = [useInternalNode(source), useInternalNode(target)]
  if (!from || !to) return null
  const box = (n: typeof from) => {
    const { x, y } = n.internals.positionAbsolute
    const width = n.measured.width ?? 0
    return { left: x, right: x + width, middle: x + width / 2, y: y + (n.measured.height ?? 0) / 2 }
  }
  const [a, b] = [box(from), box(to)]
  if (a.left < b.right && b.left < a.right) {
    // The inner side faces the middle of the map. Broad questions, in the middle itself, use their right side.
    const side = a.middle > 1 ? 'left' : 'right'
    const bend = (side === 'left' ? Math.min(a.left, b.left) : Math.max(a.right, b.right)) + (side === 'left' ? -34 : 34)
    return <BaseEdge path={`M ${a[side]} ${a.y} C ${bend} ${a.y}, ${bend} ${b.y}, ${b[side]} ${b.y}`} />
  }
  const rightwards = a.middle < b.middle
  const [path] = getBezierPath({
    sourceX: rightwards ? a.right : a.left,
    sourceY: a.y,
    sourcePosition: rightwards ? Position.Right : Position.Left,
    targetX: rightwards ? b.left : b.right,
    targetY: b.y,
    targetPosition: rightwards ? Position.Left : Position.Right,
  })
  return <BaseEdge path={path} />
}

const nodeTypes = { question: MapCard }
const edgeTypes = { map: MapEdge }
const reviewClass = (id: string) => (about(id, 'disputes').length ? 'disputed' : '')

// Only broader and narrower questions shape the map, so it looks the same on every visit.
const graph: { nodes: MapNode[]; edges: Edge[] } = {
  nodes: summaries.map((summary) => ({ id: summary.question.id, type: 'question', position: { x: 0, y: 0 }, data: { summary, off: false, linked: false } })),
  edges: narrows.map((a) => ({ id: a.id, source: a.object!, target: a.subject, type: 'map', className: reviewClass(a.id), selectable: false, focusable: false })),
}
function QuestionMap({ selected, matches }: { selected?: string; matches: Set<string> }) {
  const [hovered, setHovered] = useState<string>()
  const { place, placed, onNodesChange } = useLayout(graph, mapLayout)
  const active = hovered ?? selected
  const shown = related.filter((a) => a.subject === active || a.object === active)
  const linked = new Set(shown.flatMap((a) => [a.subject, a.object!]))
  const nodes = graph.nodes.map((n) => ({
    ...place(n),
    data: { ...n.data, off: !matches.has(n.id), linked: linked.has(n.id) },
    selected: n.id === selected,
  }))
  const edges: Edge[] = [
    ...graph.edges.filter(placed),
    ...shown.filter((a) => placed({ id: a.id, source: a.subject, target: a.object! })).map((a) => ({ id: a.id, source: a.subject, target: a.object!, type: 'map', className: `related ${reviewClass(a.id)}`, selectable: false, focusable: false })),
  ]
  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={onNodesChange}
      onNodeMouseEnter={(_, n) => setHovered(n.id)}
      onNodeMouseLeave={() => setHovered(undefined)}
      onPaneClick={() => selected && (location.hash = homeUrl('map'))}
      nodesDraggable={false}
      nodesConnectable={false}
      nodesFocusable={false}
      elevateEdgesOnSelect={false}
      minZoom={0.15}
    >
      <Background />
      <Controls showInteractive={false} />
    </ReactFlow>
  )
}

const Claims = ({ claims }: { claims: RecordOf<'claim'>[] }) => (
  <ul className="rows">{claims.map((c) => <li key={c.id}><div>{c.label}<TallyLine claim={c.id} lens={[]} /></div></li>)}</ul>
)

function About({ summary: { question, studies, keyReasons } }: { summary: Summary }) {
  const own = scope(question.id).claims
  const below = [...new Set(narrower(question.id).flatMap((id) => scope(id).claims))].filter((c) => !own.includes(c))
  return (
    <>
      <Sketch of={cardOf(question.id)} />
      <h2>{question.label}</h2>
      <p className="quiet">{countStudies(studies)}{narrower(question.id).length > 0 && ', including more specific questions'}</p>
      {question.note && <p>{question.note}</p>}
      {keyReasons.map((a) => <div key={a.id} className="panel"><KeyMark /><p>{a.reason}</p><Reviews of={a.id} /></div>)}
      <a className="btn btn-sm btn-primary" href={evidenceUrl(question.id)}>Open the evidence <ArrowRight className="icon" aria-hidden /></a>
      <h2>Claims</h2>
      {own.length ? <Claims claims={own} /> : <p className="quiet">No claims about this question itself yet.</p>}
      {below.length > 0 && <details><summary>{below.length} more under more specific questions</summary><Claims claims={below} /></details>}
      <ConnectedQuestions id={question.id} hrefFor={(id) => homeUrl('map', id)} />
    </>
  )
}

function Intro() {
  return (
    <>
      <p>Cybersickness is the nausea, dizziness and discomfort people can get in VR. This map shows questions about it, branching from broad to specific. Select one to see what the studies say.</p>
      <p className="quiet">Bigger cards have more studies, counting those under more specific questions. More studies doesn’t mean a clearer answer.</p>
      <Legend grouped />
      <h2>Key questions</h2>
      <p className="quiet">Marked because an answer would change a lot, however much they have been studied.</p>
      <ul className="rows">
        {keyQuestions.map(({ question, studies, keyReasons }) => (
          <li key={question.id}>
            <Icon of="key-question" />
            <div>
              <a href={homeUrl('map', question.id)}>{question.label}</a>
              {keyReasons.map((a) => <p key={a.id}>{a.reason}</p>)}
              <span className="quiet">{countStudies(studies)}</span>
            </div>
          </li>
        ))}
      </ul>
    </>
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
          <span className="quiet">{countStudies(studies)}<Dots of={summary} />{keyReasons.length > 0 && <KeyMark />}</span>
          <QuestionList items={childrenOf(question.id)} matches={matches} />
        </li>
      })}
    </ul>
  )
}

export function HomePage({ params }: { params: URLSearchParams }) {
  const [query, setQuery] = useState('')
  const [keyOnly, setKeyOnly] = useState(false)
  const [barelyOnly, setBarelyOnly] = useState(false)
  const asked = params.get('view')
  const view: View = asked === 'map' || asked === 'list' ? asked : matchMedia('(max-width: 800px)').matches ? 'list' : 'map'
  const selected = summaryOf.get(newest(params.get('about') ?? ''))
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
        <h1>Cybersickness evidence</h1>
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
          <a className="btn btn-sm view-switch" href={homeUrl(view === 'map' ? 'list' : 'map', selected?.question.id)}>
            {view === 'map' ? <><List className="icon" aria-hidden /> Show as list</> : <><Network className="icon" aria-hidden /> Show as map</>}
          </a>
          <span className="quiet" role="status">{matches.size < summaries.length && `${matches.size} of ${summaries.length} questions`}</span>
        </div>
      </header>
      {view === 'map' ? (
        <>
          <div className="graph"><ReactFlowProvider><QuestionMap selected={selected?.question.id} matches={matches} /></ReactFlowProvider></div>
          {/* The key makes a newly selected question start at the top. */}
          <aside key={selected?.question.id} aria-label="Details">{selected ? <About summary={selected} /> : <Intro />}</aside>
        </>
      ) : (
        <main className="question-list"><Legend grouped />{matches.size ? <QuestionList items={roots} matches={matches} /> : <p className="quiet">No question matches.</p>}</main>
      )}
    </div>
  )
}

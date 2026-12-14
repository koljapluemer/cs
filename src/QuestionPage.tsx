import { Background, BaseEdge, Controls, EdgeLabelRenderer, getBezierPath, Handle, Position, ReactFlow, ReactFlowProvider, type Edge, type EdgeProps, type NodeProps } from '@xyflow/react'
import { ArrowLeft, ExternalLink, Eye, EyeOff, Highlighter, Info } from 'lucide-react'
import { createContext, useContext, useMemo, useState } from 'react'
import { ActionRow, Pills, TOUCH, ZoomForStyles, type Action, type Pill } from './CardActions.tsx'
import { build, claimsShowing, commentsOf, layout, scope, type GraphNode, type Layers } from './graph.ts'
import { LeaveOut } from './LeaveOut.tsx'
import { Footprint } from './Footprint.tsx'
import { encode, type Field, type Rule } from './lens.ts'
import { Icon, Kind } from './icons.tsx'
import { NOT_REPORTED, type RecordOf } from './model.ts'
import { Details } from './Details.tsx'
import { ConnectedQuestions } from './ConnectedQuestions.tsx'
import { cardOf, Sketch } from './Sketch.tsx'
import { labelOf, ofType, paperUrl, plural, readOf } from './store.ts'
import { Legend, StudyDots } from './StudyDots.tsx'
import { useLayout } from './useLayout.ts'

type Actions = { fold: (id: string) => void; select: (id?: string) => void; lens: Rule[]; toggle: (rule: Rule) => void; allFlags: boolean }
const CardContext = createContext<Actions>({ fold: () => {}, select: () => {}, lens: [], toggle: () => {}, allFlags: false })

const FIELD_OF: Partial<Record<string, Field>> = { paper: 'paper', org: 'org', venue: 'venue' }

function Card({ data, selected }: NodeProps<GraphNode>) {
  const { record: r, off, highlighted, flagCount, caveatCount, commentsOpen, claim } = data
  const { fold, select, lens, toggle, allFlags } = useContext(CardContext)
  const kind = r.type === 'assertion' ? r.predicate : r.type
  const actions: Action[] = [{ label: 'Details', icon: Info, pressed: selected, onClick: () => select(selected ? undefined : r.id) }]
  if (r.type === 'paper' && paperUrl(r)) actions.push({ label: 'Open the paper in a new tab', icon: ExternalLink, href: paperUrl(r)!, external: true })
  const field = FIELD_OF[r.type]
  if (field) {
    const leftOut = lens.some((rule) => rule.field === field && rule.value === r.id)
    actions.push({ label: leftOut ? 'Count again' : 'Leave out', icon: leftOut ? Eye : EyeOff, onClick: () => toggle({ field, value: r.id }) })
  }
  const pills: Pill[] = []
  if (claim && claim.findings > 0) {
    const label = `${plural(claim.findings, 'finding')} from ${plural(claim.studies.length, 'study', 'studies')}`
    pills.push({ key: 'findings', open: claim.open, count: claim.findings, label, toggle: () => fold(r.id) })
  }
  const remarks = [flagCount && plural(flagCount, 'red flag'), caveatCount && plural(caveatCount, 'caveat')].filter(Boolean).join(' and ')
  if (remarks && r.type !== 'assertion' && !allFlags) pills.push({ key: 'comments', icon: flagCount ? 'red-flag' : 'caveat', open: commentsOpen, count: flagCount + caveatCount, label: remarks, toggle: () => fold(commentsOf(r.id)) })
  return (
    <div className={`record ${kind} ${off ? 'off' : ''} ${highlighted ? 'highlighted' : ''} ${selected ? 'selected' : ''}`}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      {r.type === 'paper' && <Footprint paper={r.id} />}
      <Kind record={r} />
      {r.type === 'assertion' ? <span className="line-clamp-4">{r.reason}</span> : <strong>{labelOf(r.id)}</strong>}
      {r.type === 'finding' && <span className="quiet">{r.measure} · n {r.n === NOT_REPORTED ? 'not reported' : `= ${r.n}`}</span>}
      {r.type === 'paper' && readOf(r) !== 'full text' && <span className="quiet">{readOf(r)}</span>}
      {claim && <StudyDots studies={claim.studies} />}
      {claim && claim.conflicts > 0 && <span className="remark"><Icon of="contradicts" /> {claim.conflicts} conflict{claim.conflicts > 1 ? 's' : ''} between findings</span>}
      {flagCount > 0 && <span className="remark"><Icon of="red-flag" /> {plural(flagCount, 'red flag')}</span>}
      {caveatCount > 0 && <span className="remark"><Icon of="caveat" /> {plural(caveatCount, 'caveat')}</span>}
      {off && <span className="remark"><Icon of="left-out" /> Left out</span>}
      <Handle type="source" position={Position.Right} isConnectable={false} />
      <ActionRow actions={actions} />
      <Pills pills={pills} />
    </div>
  )
}

/** The stance icon sits at the finding's end, where edges of the same claim have fanned out. */
function StanceEdge({ data, selected, ...e }: EdgeProps<Edge<{ kind: string; off: boolean }>>) {
  const [path] = getBezierPath(e)
  return (
    <>
      <BaseEdge path={path} interactionWidth={e.interactionWidth} />
      <EdgeLabelRenderer>
        <span className={`stance-badge ${data?.off ? 'off' : ''} ${selected ? 'selected' : ''}`} style={{ transform: `translate(-50%, -50%) translate(${e.targetX - 16}px, ${e.targetY}px)` }}>
          <Icon of={data?.kind ?? ''} />
        </span>
      </EdgeLabelRenderer>
    </>
  )
}

const edgeTypes = { stance: StanceEdge }
const nodeTypes = Object.fromEntries(['question', 'claim', 'finding', 'paper', 'org', 'venue', 'assertion'].map((t) => [t, Card]))

function Graph({ question, lens, layers, open, selected, highlighted, select }: {
  question: string
  lens: Rule[]
  layers: Layers
  open: Set<string>
  selected?: string
  highlighted: string[]
  select: (id?: string) => void
}) {
  const graph = useMemo(() => build(question, lens, layers, open), [question, lens, layers, open])
  const { place, placed, onNodesChange } = useLayout(graph, layout, open)

  const nodes = graph.nodes.map((n) => ({
    ...place(n),
    data: { ...n.data, highlighted: highlighted.includes(n.id) },
    selected: n.id === selected,
  }))
  const edges = graph.edges.filter(placed).map((e) => ({ ...e, selected: e.id === selected }))

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={onNodesChange}
      onEdgeClick={(_, e) => e.selectable && select(e.id)}
      nodesDraggable={false}
      nodesConnectable={false}
      nodesFocusable={TOUCH}
      elementsSelectable={false}
      minZoom={0.15}
    >
      <ZoomForStyles />
      <Background />
      <Controls showInteractive={false} />
    </ReactFlow>
  )
}

const LAYERS: { key: keyof Layers; label: string; icon: string }[] = [
  { key: 'conflicts', label: 'Conflicts', icon: 'contradicts' },
  { key: 'flags', label: 'Red flags and caveats', icon: 'red-flag' },
  { key: 'sources', label: 'Institutions and venues', icon: 'org' },
]

export function QuestionPage({ question, lens, setLens }: { question: RecordOf<'question'>; lens: Rule[]; setLens: (lens: Rule[]) => void }) {
  const [layers, setLayers] = useState<Layers>({ conflicts: true, flags: false, sources: false })
  const [selected, setSelected] = useState<string>()
  const [reading, setReading] = useState<string>()
  const readings = ofType('interpretation').filter((i) => i.about === question.id)
  const { claims, findings } = useMemo(() => scope(question.id), [question.id])
  const openable = useMemo(() => claimsShowing(question.id, findings.map((f) => f.id)), [question.id, findings])
  // Claims start closed, so the page opens as an overview. A single claim has nothing to be an overview of.
  const [open, setOpen] = useState(new Set(claims.length === 1 ? openable : []))
  const allOpen = openable.every((id) => open.has(id))
  const fold = (id: string) => setOpen((old) => (old.has(id) ? new Set([...old].filter((x) => x !== id)) : new Set([...old, id])))
  /** Open what hides these records, unless they already show under another claim. */
  const reveal = (ids: string[]) =>
    setOpen((old) => {
      const hiding = ids.map((id) => claimsShowing(question.id, [id])).filter((by) => !by.some((id) => old.has(id))).flat()
      return hiding.length ? new Set([...old, ...hiding]) : old
    })
  const active = new Set(lens.map(encode))
  const toggle = (rule: Rule) => setLens(active.has(encode(rule)) ? lens.filter((r) => encode(r) !== encode(rule)) : [...lens, rule])
  const select = (id?: string) => {
    setSelected(id)
    if (id && openable.includes(id)) setOpen((old) => (old.has(id) ? old : new Set([...old, id])))
    else if (id) reveal([id])
    setReading(undefined)
  }
  const highlight = (r: RecordOf<'interpretation'>) => {
    setReading(r.id)
    reveal(r.reliesOn)
  }
  const toggleLayer = (key: keyof Layers) => {
    setLayers({ ...layers, [key]: !layers[key] })
    // The extra layers hang off findings and papers, so without any they would seem to do nothing.
    if (!layers[key] && !open.size) setOpen(new Set(openable))
  }

  return (
    <div className="page">
      <header>
        <a href="#" className="btn btn-sm btn-ghost -ml-3"><ArrowLeft className="icon" aria-hidden /> All questions</a>
        <h1>{question.label}</h1>
        <div className="toolbar">
          <fieldset>
            <legend>Show</legend>
            {LAYERS.map(({ key, label, icon }) => (
              <label key={key}>
                <input type="checkbox" className="toggle toggle-sm" checked={layers[key]} onChange={() => toggleLayer(key)} />
                <Icon of={icon} /> {label}
              </label>
            ))}
          </fieldset>
          {openable.length > 1 && (
            <button className="btn btn-sm" onClick={() => setOpen(new Set(allOpen ? [] : openable))}>{allOpen ? 'Hide all findings' : 'Show all findings'}</button>
          )}
          <LeaveOut findings={findings} lens={lens} toggle={toggle} clear={() => setLens([])} />
        </div>
      </header>
      <div className="graph">
        <ReactFlowProvider>
          <CardContext value={{ fold, select, lens, toggle, allFlags: layers.flags }}>
            <Graph question={question.id} lens={lens} layers={layers} open={open} selected={selected} select={select} highlighted={readings.find((r) => r.id === reading)?.reliesOn ?? []} />
          </CardContext>
        </ReactFlowProvider>
      </div>
      {/* The key makes a newly selected record start at the top. */}
      <aside key={selected} aria-label="Details">
        {selected ? (
          <>
            <button className="btn btn-sm btn-ghost -ml-3 mb-2" onClick={() => select()}><ArrowLeft className="icon" aria-hidden /> About this question</button>
            <Details id={selected} select={select} lens={lens} toggle={toggle} />
          </>
        ) : (
          <>
            <Sketch of={cardOf(question.id)} />
            {question.note && <p>{question.note}</p>}
            <Legend />
            <h2>Readings</h2>
            <p className="quiet">{readings.length ? 'Signed interpretations. Others can disagree by adding their own.' : 'Nobody has written an interpretation of this evidence yet.'}</p>
            {readings.map((r) => (
              <div key={r.id} className="panel">
                <Details id={r.id} select={select} lens={lens} toggle={toggle}>
                  <button className="btn btn-sm" aria-pressed={reading === r.id} onClick={() => (reading === r.id ? setReading(undefined) : highlight(r))}>
                    <Highlighter className="icon" aria-hidden /> {reading === r.id ? 'Stop highlighting' : 'Highlight the findings it relies on'}
                  </button>
                </Details>
              </div>
            ))}
            <ConnectedQuestions id={question.id} hrefFor={(id) => `#${id}`} />
          </>
        )}
      </aside>
    </div>
  )
}

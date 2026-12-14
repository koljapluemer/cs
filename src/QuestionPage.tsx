import { Background, BaseEdge, Controls, EdgeLabelRenderer, getBezierPath, Handle, Position, ReactFlow, ReactFlowProvider, type Edge, type EdgeProps, type NodeProps } from '@xyflow/react'
import { ArrowLeft, Highlighter } from 'lucide-react'
import { useMemo, useState } from 'react'
import { build, layout, scope, type GraphNode, type Layers, type Tally } from './graph.ts'
import { LeaveOut } from './LeaveOut.tsx'
import { encode, type Rule } from './lens.ts'
import { Icon, Kind } from './icons.tsx'
import { NOT_REPORTED, type RecordOf } from './model.ts'
import { Details } from './Details.tsx'
import { ConnectedQuestions } from './ConnectedQuestions.tsx'
import { labelOf, ofType, readOf } from './store.ts'
import { useLayout } from './useLayout.ts'

const STANCE_LABELS: Record<string, string> = { supports: 'for', opposes: 'against', 'inconclusive-on': 'inconclusive', mixed: 'mixed' }

export function TallyLine({ tally }: { tally: Tally }) {
  if (!tally.length) return <span className="tally none">No studies yet</span>
  return (
    <span className="tally">
      {tally.map((t) => (
        <span key={t.stance} className={t.counted ? '' : 'off'}>
          <Icon of={t.stance} /> {t.counted} {STANCE_LABELS[t.stance]}
          {t.counted < t.total && <small> (of {t.total})</small>}
        </span>
      ))}
    </span>
  )
}

function Card({ data, selected }: NodeProps<GraphNode>) {
  const { record: r, off, highlighted, flagCount, tally } = data
  const kind = r.type === 'assertion' ? r.predicate : r.type
  return (
    <div className={`record ${kind} ${off ? 'off' : ''} ${highlighted ? 'highlighted' : ''} ${selected ? 'selected' : ''}`}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <Kind record={r} />
      {r.type === 'assertion' ? <span className="line-clamp-4">{r.reason}</span> : <strong>{labelOf(r.id)}</strong>}
      {r.type === 'finding' && <span className="quiet">{r.measure} · n {r.n === NOT_REPORTED ? 'not reported' : `= ${r.n}`}</span>}
      {r.type === 'paper' && readOf(r) !== 'full text' && <span className="quiet">{readOf(r)}</span>}
      {tally && <TallyLine tally={tally} />}
      {flagCount > 0 && <span className="remark"><Icon of="red-flag" /> {flagCount} red flag{flagCount > 1 ? 's' : ''}</span>}
      {off && <span className="remark"><Icon of="left-out" /> Left out</span>}
      <Handle type="source" position={Position.Right} isConnectable={false} />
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

function Graph({ question, lens, layers, selected, highlighted, select }: {
  question: string
  lens: Rule[]
  layers: Layers
  selected?: string
  highlighted: string[]
  select: (id?: string) => void
}) {
  const graph = useMemo(() => build(question, lens, layers), [question, lens, layers])
  const { place, onNodesChange } = useLayout(graph, layout)

  const nodes = graph.nodes.map((n) => ({
    ...place(n),
    data: { ...n.data, highlighted: highlighted.includes(n.id) },
    selected: n.id === selected,
  }))
  const edges = graph.edges.map((e) => ({ ...e, selected: e.id === selected }))

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={onNodesChange}
      onNodeClick={(_, n) => select(n.id)}
      onEdgeClick={(_, e) => e.selectable && select(e.id)}
      onPaneClick={() => select()}
      nodesDraggable={false}
      nodesConnectable={false}
      minZoom={0.15}
    >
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
  const findings = useMemo(() => scope(question.id).findings, [question.id])
  const active = new Set(lens.map(encode))
  const toggle = (rule: Rule) => setLens(active.has(encode(rule)) ? lens.filter((r) => encode(r) !== encode(rule)) : [...lens, rule])
  const select = (id?: string) => {
    setSelected(id)
    setReading(undefined)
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
                <input type="checkbox" className="toggle toggle-sm" checked={layers[key]} onChange={() => setLayers({ ...layers, [key]: !layers[key] })} />
                <Icon of={icon} /> {label}
              </label>
            ))}
          </fieldset>
          <LeaveOut findings={findings} lens={lens} toggle={toggle} clear={() => setLens([])} />
        </div>
      </header>
      <div className="graph">
        <ReactFlowProvider>
          <Graph question={question.id} lens={lens} layers={layers} selected={selected} select={select} highlighted={readings.find((r) => r.id === reading)?.reliesOn ?? []} />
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
            {question.note && <p>{question.note}</p>}
            <h2>Readings</h2>
            <p className="quiet">{readings.length ? 'Signed interpretations. Others can disagree by adding their own.' : 'Nobody has written an interpretation of this evidence yet.'}</p>
            {readings.map((r) => (
              <div key={r.id} className="panel">
                <Details id={r.id} select={select} lens={lens} toggle={toggle}>
                  <button className="btn btn-sm" aria-pressed={reading === r.id} onClick={() => setReading(reading === r.id ? undefined : r.id)}>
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

import { Background, BaseEdge, Controls, EdgeLabelRenderer, getBezierPath, Handle, Position, ReactFlow, ReactFlowProvider, useReactFlow, type Edge, type EdgeProps, type NodeChangeset, type NodeProps } from '@xyflow/react'
import { useEffect, useMemo, useState } from 'react'
import { build, layout, scope, type GraphNode, type Layers, type Tally } from './graph.ts'
import { choices, decode, describe, encode, type Rule } from './lens.ts'
import { Icon, Kind } from './icons.tsx'
import { NOT_REPORTED, type RecordOf } from './model.ts'
import { Details } from './Details.tsx'
import { assertions, get, labelOf, ofType, readOf } from './store.ts'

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
  const [positions, setPositions] = useState(new Map<string, { x: number; y: number }>())
  const [sizes, setSizes] = useState(new Map<string, { width: number; height: number }>())
  const { fitView } = useReactFlow<GraphNode>()

  const onNodesChange = (changes: NodeChangeset<GraphNode>) => {
    const resized = graph.nodes.flatMap(({ id }) =>
      changes.getForNode(id).flatMap((c) => (c.type === 'dimensions' && c.dimensions ? [[id, c.dimensions] as const] : [])),
    )
    if (resized.length) setSizes((old) => new Map([...old, ...resized]))
  }

  // Card heights change with the lens, so lay out again when any size does.
  useEffect(() => {
    if (!graph.nodes.every((n) => sizes.has(n.id))) return
    let current = true
    layout(graph.nodes.map((n) => ({ ...n, measured: sizes.get(n.id) })), graph.edges).then((next) => current && setPositions(next))
    return () => void (current = false)
  }, [graph, sizes])

  // Re-fit when nodes come or go, but not when only the lens changed.
  const shape = graph.nodes.map((n) => n.id).join('|')
  const ready = graph.nodes.every((n) => positions.has(n.id))
  useEffect(() => {
    if (ready) requestAnimationFrame(() => fitView({ padding: '5%' }))
  }, [ready, shape])

  const nodes = graph.nodes.map((n) => ({
    ...n,
    data: { ...n.data, highlighted: highlighted.includes(n.id) },
    position: positions.get(n.id) ?? n.position,
    measured: sizes.get(n.id),
    selected: n.id === selected,
    className: ready ? '' : 'measuring',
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

const LAYERS: { key: keyof Layers; label: string }[] = [
  { key: 'conflicts', label: 'Conflicts' },
  { key: 'flags', label: 'Red flags and caveats' },
  { key: 'sources', label: 'Institutions and venues' },
]

export function QuestionPage({ question, lens, setLens }: { question: RecordOf<'question'>; lens: Rule[]; setLens: (lens: Rule[]) => void }) {
  const [layers, setLayers] = useState<Layers>({ conflicts: true, flags: false, sources: false })
  const [selected, setSelected] = useState<string>()
  const [reading, setReading] = useState<string>()
  const readings = ofType('interpretation').filter((i) => i.about === question.id)
  const relatedQuestions = assertions.flatMap((a) => {
    if (a.predicate !== 'narrows-question' && a.predicate !== 'related-question') return []
    const outgoing = a.subject === question.id
    const target = get('question', outgoing ? a.object : a.object === question.id ? a.subject : undefined)
    if (!target) return []
    const relation = a.predicate === 'related-question' ? 'Related' : outgoing ? 'Broader' : 'More specific'
    return [{ id: a.id, target, relation, reason: a.reason }]
  })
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
        <a href="#">All questions</a>
        <h1>{question.label}</h1>
        <div className="row">
          <fieldset>
            <legend>Show</legend>
            {LAYERS.map(({ key, label }) => (
              <label key={key}>
                <input type="checkbox" checked={layers[key]} onChange={() => setLayers({ ...layers, [key]: !layers[key] })} /> {label}
              </label>
            ))}
          </fieldset>
          <label>
            Leave out{' '}
            <select value="" onChange={(e) => toggle(decode([e.target.value])[0])}>
              <option value="" disabled>Choose…</option>
              {choices(findings).filter((c) => c.values.length).map((c) => (
                <optgroup key={c.field} label={c.group}>
                  {c.values.map((value) => {
                    const rule = { field: c.field, value }
                    return <option key={value} value={encode(rule)} disabled={active.has(encode(rule))}>{describe(rule)}</option>
                  })}
                </optgroup>
              ))}
            </select>
          </label>
          {lens.map((rule) => (
            <button key={encode(rule)} className="chip" onClick={() => toggle(rule)} title="Count this again">
              {describe(rule)} <span aria-hidden>×</span>
            </button>
          ))}
        </div>
      </header>
      <div className="graph">
        <ReactFlowProvider>
          <Graph question={question.id} lens={lens} layers={layers} selected={selected} select={select} highlighted={readings.find((r) => r.id === reading)?.reliesOn ?? []} />
        </ReactFlowProvider>
      </div>
      <aside>
        {selected ? (
          <Details id={selected} select={select} lens={lens} toggle={toggle} />
        ) : (
          <>
            {question.note && <p>{question.note}</p>}
            {relatedQuestions.length > 0 && (
              <>
                <h2>Connected questions</h2>
                <ul>
                  {relatedQuestions.map(({ id, target, relation, reason }) => (
                    <li key={id}>
                      <span className="kind" title={reason}>{relation}</span>
                      <a href={`#${target.id}`}>{target.label}</a>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <h2>Readings</h2>
            <p className="quiet">Signed interpretations. Others can disagree by adding their own.</p>
            {readings.map((r) => (
              <Details key={r.id} id={r.id} select={select} lens={lens} toggle={toggle}>
                <button onClick={() => setReading(reading === r.id ? undefined : r.id)}>{reading === r.id ? 'Stop highlighting' : 'Highlight the findings it relies on'}</button>
              </Details>
            ))}
          </>
        )}
      </aside>
    </div>
  )
}

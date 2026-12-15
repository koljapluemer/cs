import { Background, BaseEdge, Controls, EdgeLabelRenderer, getBezierPath, Handle, MarkerType, Position, ReactFlow, ReactFlowProvider, type Edge, type EdgeProps, type NodeProps } from '@xyflow/react'
import { ArrowLeft, ExternalLink, Eye, EyeOff, Info, Maximize2, RotateCcw } from 'lucide-react'
import { createContext, useContext, useMemo, useRef, useState } from 'react'
import { BendingEdge, NoteEdge, useBendingPath } from './BendingEdge.tsx'
import { ActionRow, Pills, TOUCH, ZoomForStyles, type Action, type Pill } from './CardActions.tsx'
import { build, claimsShowing, commentsOf, layout, questionsOn, scope, studiesUnder, type GraphNode, type Layers } from './graph.ts'
import { NodeLabelToggle, type NodeLabelPreference } from './NodeLabelToggle.tsx'
import { cardOf } from './Sketch.tsx'
import { LeaveOut } from './LeaveOut.tsx'
import { Footprint } from './Footprint.tsx'
import { decode, encode, type Field, type Rule } from './lens.ts'
import { Icon, Kind } from './icons.tsx'
import { CheckMarks } from './CheckMarks.tsx'
import { ClaimRating, QuestionRating } from './Ratings.tsx'
import { checks, formOf, FORM_WORDS, isStance, NOT_REPORTED, predicates, type RecordOf } from './model.ts'
import { Details } from './Details.tsx'
import { DetailsPopup } from './DetailsPopup.tsx'
import { countStudies } from './QuestionDetails.tsx'
import { citations, labelOf, newest, paperUrl, plural, readOf, records, sameAuthors } from './store.ts'
import { Legend, StudyDots } from './StudyDots.tsx'
import { go, hashFor, type Url } from './url.ts'
import { useLayout } from './useLayout.ts'

type Actions = { fold: (id: string) => void; select: (id?: string) => void; selected?: string; lens: Rule[]; toggle: (rule: Rule) => void; longLabels: boolean }
const CardContext = createContext<Actions>({ fold: () => {}, select: () => {}, lens: [], toggle: () => {}, longLabels: false })

const FIELD_OF: Partial<Record<string, Field>> = { paper: 'paper', org: 'org', venue: 'venue' }

function Card({ data, selected }: NodeProps<GraphNode>) {
  const { record: r, off, flagCount, caveatCount, commentsOpen, claim, question, sameAuthors: shared, linked } = data
  const { fold, select, lens, toggle, longLabels } = useContext(CardContext)
  const kind = r.type === 'assertion' ? (r.check && r.answer === 'no' && checks[r.check]?.no && checks[r.check].no !== 'none' ? 'red-flag' : r.predicate) : r.type
  const short = !longLabels && r.type === 'question' ? cardOf(r.id)?.short : undefined
  const actions: Action[] = [{ label: 'Details', icon: Info, pressed: selected, onClick: () => select(selected ? undefined : r.id) }]
  if (r.type === 'paper' && paperUrl(r)) actions.push({ label: `${FORM_WORDS[formOf(r)].open} in a new tab`, icon: ExternalLink, href: paperUrl(r)!, external: true })
  if (question?.relation) actions.push({ label: 'Open on its own', icon: Maximize2, href: `#${r.id}` })
  const field = FIELD_OF[r.type]
  if (field) {
    const leftOut = lens.some((rule) => rule.field === field && rule.value === r.id)
    actions.push({ label: leftOut ? 'Count again' : 'Leave out', icon: leftOut ? Eye : EyeOff, onClick: () => toggle({ field, value: r.id }) })
  }
  const pills: Pill[] = []
  const remarkPills: Pill[] = []
  if (question?.relation && (question.open || question.claims + question.more > 0)) {
    const label = [question.claims && plural(question.claims, 'claim'), (question.open || question.more) && 'connected questions'].filter(Boolean).join(' and ')
    pills.push({ key: 'question', open: question.open, count: question.claims, label, toggle: () => fold(r.id) })
  }
  if (claim && claim.findings > 0) {
    const label = plural(claim.findings, 'finding')
    pills.push({ key: 'findings', open: claim.open, count: claim.findings, label, toggle: () => fold(r.id) })
  }
  const remarks = [flagCount && plural(flagCount, 'problem or open check', 'problems and open checks'), caveatCount && plural(caveatCount, 'caveat')].filter(Boolean).join(' and ')
  if (remarks && r.type !== 'assertion') remarkPills.push({ key: 'comments', icon: flagCount ? 'open-check' : 'caveat', open: commentsOpen, count: flagCount + caveatCount, label: remarks, toggle: () => fold(commentsOf(r.id)) })
  return (
    <div className={`record ${kind} ${off ? 'off' : ''} ${question && !question.open ? 'folded' : ''} ${selected ? 'selected' : ''}`}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      {r.type === 'paper' && <Footprint paper={r.id} />}
      {question?.relation ? <span className="kind"><Icon of={question.relation} /><span>{question.relation} question</span></span> : <Kind record={r} />}
      {r.type === 'assertion' ? (
        <>
          {/* Without a label of its own, the reason says what it is about, instead of the card only naming its kind. */}
          {r.label ? <strong>{r.label}</strong> : r.reason && <span className="reason" title={r.reason}>{r.reason}</span>}
          {data.disagreement && <span className="remark">Judges disagree</span>}
        </>
      ) : <strong title={short ? labelOf(r.id) : undefined}>{short ?? labelOf(r.id)}</strong>}
      {r.type === 'finding' && <span className="quiet">{r.measure && `${r.measure} · `}n {r.n === NOT_REPORTED ? 'not reported' : `= ${r.n}`}</span>}
      {r.type === 'paper' && readOf(r) !== 'full text' && <span className="quiet">{readOf(r)}</span>}
      {question?.relation && <span className="quiet">{countStudies(studiesUnder(r.id))}</span>}
      {(r.type === 'paper' || r.type === 'finding') && <CheckMarks record={r} lens={lens} />}
      {claim && <><StudyDots studies={claim.studies} pooled={claim.pooled} /><ClaimRating rating={claim.rating} /></>}
      {claim && claim.conflicts > 0 && <span className="remark"><Icon of="contradicts" /> {claim.conflicts} conflict{claim.conflicts > 1 ? 's' : ''} between findings</span>}
      {flagCount > 0 && <span className="remark"><Icon of="open-check" /> {plural(flagCount, 'problem or open check', 'problems and open checks')}</span>}
      {caveatCount > 0 && <span className="remark"><Icon of="caveat" /> {plural(caveatCount, 'caveat')}</span>}
      {off && <span className="remark"><Icon of="left-out" /> Left out</span>}
      <Handle type="source" position={Position.Right} isConnectable={false} />
      <Handle type="source" id="remarks" position={Position.Right} isConnectable={false} className="remarks-handle" />
      {shared && <span className="same-authors" title={shared.join(', ')}><Icon of="person" /> {plural(shared.length, 'shared author')}</span>}
      <ActionRow actions={actions} />
      <Pills pills={pills} />
      <Pills pills={remarkPills} className="remarks" />
    </div>
  )
}

/** The stance icon sits at the finding's end, where edges of the same claim have fanned out. */
function StanceEdge({ id, data, ...e }: EdgeProps<Edge<{ kind: string; off: boolean; strength?: 'weak' | 'moderate' | 'strong' }>>) {
  const { select, selected } = useContext(CardContext)
  const [path] = getBezierPath(e)
  return (
    <>
      <BaseEdge path={path} interactionWidth={0} style={{ strokeWidth: data?.strength === 'strong' ? 3.5 : data?.strength === 'moderate' ? 2.5 : 1.5 }} />
      <EdgeLabelRenderer>
        <button
          className={`stance-badge nodrag nopan ${data?.off ? 'off' : ''} ${selected === id ? 'selected' : ''}`}
          style={{ transform: `translate(-50%, -50%) translate(${e.targetX - 16}px, ${e.targetY}px)` }}
          title={`Why it ${predicates[data!.kind].label} the claim`}
          aria-label={`Why it ${predicates[data!.kind].label} the claim`}
          onClick={() => select(selected === id ? undefined : id)}
        >
          <Icon of={data!.kind} />
        </button>
      </EdgeLabelRenderer>
    </>
  )
}

const RELATION_WORDS: Record<string, string> = { 'reported-in': 'Reported in', 'published-in': 'Published in', affiliation: 'An author’s institution', 'written-by': 'Written by' }

/** A plain link names itself with an icon where it meets its target, so that the links to one card share one icon. */
function RelationEdge({ data, ...e }: EdgeProps<Edge<{ kind: string; off: boolean }>>) {
  const [path] = getBezierPath(e)
  const words = RELATION_WORDS[data!.kind]
  return (
    <>
      <BaseEdge path={path} interactionWidth={0} />
      <EdgeLabelRenderer>
        <span className={`edge-badge nodrag nopan ${data?.off ? 'off' : ''}`} role="img" aria-label={words} title={words} style={{ transform: `translate(-50%, -50%) translate(${e.targetX - 14}px, ${e.targetY}px)` }}>
          <Icon of={data!.kind} />
        </span>
      </EdgeLabelRenderer>
    </>
  )
}

/** A conflict is a line between two findings. Its badge opens why they conflict and the possible explanations. */
function ConflictEdge({ id, source, target, data }: EdgeProps<Edge<{ off: boolean; explanations: number }>>) {
  const { select, selected } = useContext(CardContext)
  const path = useBendingPath(source, target, 'right')
  if (!path) return null
  const [d, x, y] = path
  const label = `Why these findings conflict${data?.explanations ? `, and ${plural(data.explanations, 'possible explanation')}` : ''}`
  return (
    <>
      <BaseEdge path={d} interactionWidth={0} />
      <EdgeLabelRenderer>
        <button
          className={`stance-badge conflict-badge nodrag nopan ${data?.off ? 'off' : ''} ${selected === id ? 'selected' : ''}`}
          style={{ transform: `translate(-50%, -50%) translate(${x}px, ${y}px)` }}
          title={label}
          aria-label={label}
          onClick={() => select(selected === id ? undefined : id)}
        >
          <Icon of="contradicts" />
          {!!data?.explanations && <span><Icon of="possible-explanation" />{data.explanations}</span>}
        </button>
      </EdgeLabelRenderer>
    </>
  )
}

const edgeTypes = { stance: StanceEdge, question: BendingEdge, cites: BendingEdge, relation: RelationEdge, conflict: ConflictEdge, note: NoteEdge }
const nodeTypes = Object.fromEntries(['question', 'claim', 'finding', 'paper', 'org', 'venue', 'assertion'].map((t) => [t, Card]))

// A broad question has so many connected ones that fitting them all would make everything unreadable.
// Once claims are unfolded, the view fits them and their findings.
const asideFrom = (nodes: GraphNode[]) => {
  const unfolded = nodes.some((n) => n.data.claim?.open)
  return (n: GraphNode) => (!!n.data.question && !n.data.question.open) || (unfolded && !n.data.claim?.open && n.type !== 'finding')
}

function Graph({ question, lens, layers, open, selected }: { question: string; lens: Rule[]; layers: Layers; open: ReadonlySet<string>; selected?: string }) {
  const graph = useMemo(() => build(question, lens, layers, open), [question, lens, layers, open])
  const aside = useMemo(() => asideFrom(graph.nodes), [graph])
  const { place, placed, onNodesChange, onFocus } = useLayout(graph, layout, open, aside)
  // Links between papers would tangle the graph, so they only show for one paper at a time.
  const [hovered, setHovered] = useState<string>()
  const paper = hovered ?? selected
  const links: Edge[] = citations
    .filter((c) => c.citing === paper || c.cited === paper)
    .map((c) => ({ id: `cites:${c.citing}:${c.cited}`, source: c.citing, target: c.cited, type: 'cites', className: 'cites', data: { side: 'right' }, markerEnd: { type: MarkerType.ArrowClosed, color: 'var(--text)', width: 16, height: 16 } }))
    .filter(placed)
  const authors = new Map((paper ? sameAuthors(paper) : []).map((s) => [s.paper, s.names]))
  const nodes = graph.nodes.map((n) => ({
    ...place(n),
    data: { ...n.data, sameAuthors: authors.get(n.id), linked: links.some((l) => n.id !== paper && (l.source === n.id || l.target === n.id)) },
    selected: n.id === selected,
  }))
  const edges = [...graph.edges.filter(placed), ...links]

  return (
    <ReactFlow
      aria-label="Evidence graph"
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={onNodesChange}
      onFocus={onFocus}
      onNodeMouseEnter={(_, n) => n.type === 'paper' && setHovered(n.id)}
      onNodeMouseLeave={() => setHovered(undefined)}
      nodesDraggable={false}
      nodesConnectable={false}
      nodesFocusable={TOUCH}
      edgesFocusable={false}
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
  { key: 'sources', label: 'Institutions and venues', icon: 'org' },
]

const NONE = 'none'
type State = { open: string[]; layers: Layers; about?: string; lens: Rule[] }

export function QuestionPage({ question, url: { params, trail }, longLabels, setLongLabels }: { question: RecordOf<'question'>; url: Url } & NodeLabelPreference) {
  // Claims start closed, so the page opens as an overview. A single claim has nothing to be an overview of.
  const opening = useMemo(() => {
    const { claims } = scope(question.id)
    return claims.length === 1 ? claimsShowing(question.id, scope(question.id).findings.map((f) => f.id)) : []
  }, [question.id])

  // What is drawn should only change when its part of the URL does, so that opening details leaves the graph alone.
  const part = (key: string) => params.getAll(key).join(' ')
  const open = useMemo<ReadonlySet<string>>(() => {
    const ids = params.getAll('open').filter((id) => id !== NONE)
    return new Set(params.has('open') ? ids.map((id) => (id.startsWith('about:') ? commentsOf(newest(id.slice(6))) : newest(id))) : opening)
  }, [part('open'), opening])
  const layers = useMemo<Layers>(() => {
    const shown = params.has('show') ? params.getAll('show') : ['conflicts']
    return { conflicts: shown.includes('conflicts'), sources: shown.includes('sources') }
  }, [part('show')])
  const lens = useMemo(() => decode(params.getAll('without')), [part('without')])
  const asking = newest(params.get('about') ?? '')
  const about = records.has(asking) ? asking : undefined

  const update = (change: Partial<State>, newTrail = trail) => {
    const next = { open: [...open], layers, about, lens, ...change }
    const same = next.open.length === opening.length && next.open.every((id) => opening.includes(id))
    const shown = LAYERS.map((l) => l.key).filter((key) => next.layers[key])
    go(hashFor(question.id, [
      ...(same ? [] : next.open.length ? next.open : [NONE]).map((id): [string, string] => ['open', id]),
      ...(shown.join() === 'conflicts' ? [] : shown.length ? shown : [NONE]).map((key): [string, string] => ['show', key]),
      ...(next.about ? [['about', next.about] as [string, string]] : []),
      ...next.lens.map((r): [string, string] => ['without', encode(r)]),
    ]), newTrail)
  }

  const questions = useMemo(() => questionsOn(question.id, open).unfolded, [question.id, open])
  const { findings } = useMemo(() => scope(questions), [questions])
  const openable = useMemo(() => claimsShowing(questions, findings.map((f) => f.id)), [questions, findings])
  const allOpen = openable.every((id) => open.has(id))
  const fold = (id: string) => update({ open: open.has(id) ? [...open].filter((x) => x !== id) : [...open, id] })
  const active = new Set(lens.map(encode))
  const toggle = (rule: Rule) => update({ lens: active.has(encode(rule)) ? lens.filter((r) => encode(r) !== encode(rule)) : [...lens, rule] })

  /** What has to be unfolded for a record to show, if it can show here at all. */
  const hiding = (id: string): string[] => {
    const r = records.get(id)
    if (r?.type === 'assertion') return [...hiding(r.subject), ...(['check', 'open-check', 'caveat'].includes(r.predicate) ? [commentsOf(r.subject)] : [])]
    const by = claimsShowing(questions, [id])
    return by.some((claim) => open.has(claim)) ? [] : by
  }
  /** The card that a record's details belong beside. */
  const cardFor = (id: string | undefined): string | undefined => {
    const r = id ? records.get(id) : undefined
    if (!r) return undefined
    if (r.type === 'assertion') return onPage.has(r.id) ? r.id : isStance(r.predicate) ? r.subject : cardFor(r.subject)
    return onPage.has(r.id) ? r.id : undefined
  }
  const onPage = useMemo(() => new Set(build(question.id, lens, layers, open).nodes.map((n) => n.id)), [question.id, lens, layers, open])
  const lastCard = useRef<string>(undefined)
  const card = cardFor(about)
  if (!about || card) lastCard.current = card
  const select = (id?: string) => update({ about: id }, [])
  const follow = (id: string) => update({ about: id, open: [...new Set([...open, ...hiding(id)])] }, [...trail, about!])
  const close = () => {
    const opener = `[data-id="${lastCard.current}"] .action-row button`
    select()
    document.querySelector<HTMLElement>(opener)?.focus({ preventScroll: true })
  }
  const toggleLayer = (key: keyof Layers) =>
    // The extra layers hang off findings and papers, so without any they would seem to do nothing.
    update({ layers: { ...layers, [key]: !layers[key] }, ...(!layers[key] && !openable.some((id) => open.has(id)) ? { open: [...open, ...openable] } : {}) })

  return (
    <div className="page">
      <header>
        <a href="#" className="btn btn-sm btn-ghost -ml-3"><ArrowLeft className="icon" aria-hidden /> All questions</a>
        <h1 id="page-title" tabIndex={-1}>{question.label}</h1>
        <QuestionRating id={question.id} lens={lens} />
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
            <button className="btn btn-sm" onClick={() => update({ open: allOpen ? [...open].filter((id) => !openable.includes(id)) : [...new Set([...open, ...openable])] })}>{allOpen ? 'Hide all findings' : 'Show all findings'}</button>
          )}
          {params.has('open') && <button className="btn btn-sm" onClick={() => update({ open: opening, about: undefined }, [])}><RotateCcw className="icon" aria-hidden /> Start over</button>}
          <NodeLabelToggle longLabels={longLabels} setLongLabels={setLongLabels} />
          <Legend />
          <LeaveOut findings={findings} lens={lens} toggle={toggle} clear={() => update({ lens: [] })} />
        </div>
      </header>
      <main className="graph" id="main-content" tabIndex={-1}>
        <ReactFlowProvider>
          <CardContext value={{ fold, select, selected: about, lens, toggle, longLabels }}>
            <Graph question={question.id} lens={lens} layers={layers} open={open} selected={about} />
          </CardContext>
          {about && (
            <DetailsPopup key={about} anchor={lastCard.current ?? question.id} close={close} back={trail.length ? () => update({ about: trail.at(-1) }, trail.slice(0, -1)) : undefined}>
              <Details id={about} select={follow} lens={lens} toggle={toggle} page={question.id} />
            </DetailsPopup>
          )}
        </ReactFlowProvider>
      </main>
    </div>
  )
}

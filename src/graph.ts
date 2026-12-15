// Turn the records around one question into nodes and edges.
import type { Edge, Node } from '@xyflow/react'
import ELK from 'elkjs/lib/elk.bundled.js'
import { ratingGraph, rulesAgainst, type Rule } from './lens.ts'
import { authorsOf, checks, NOT_REPORTED, STANCES, isStance, type AnyRecord, type RecordOf } from './model.ts'
import { checkAnswer, findingChecks, independentGroups, isProblem, rateClaim, type Rating } from './rate.ts'
import { about, assertions, get, ofType, records } from './store.ts'

export type Layers = { conflicts: boolean; sources: boolean }
export type Study = { study: string; stance: string; counted: boolean; readInFull: boolean; flags: number; papers: string[]; pooled?: boolean }
export type ClaimData = { studies: Study[]; findings: number; conflicts: number; open: boolean; rating: Rating; pooled: Study[] }
export type Relation = 'Broader' | 'More specific' | 'Related'
/** Only on questions. `relation` is to the question that brought it in; the page's own question has none. */
export type QuestionData = { open: boolean; claims: number; more: number; relation?: Relation }
export type NodeData = { record: AnyRecord; column: number; off: boolean; question?: QuestionData; flagCount: number; caveatCount: number; commentsOpen: boolean; disagreement?: boolean; host?: string; claim?: ClaimData; sameAuthors?: string[]; linked?: boolean }
export type GraphNode = Node<NodeData>
/** `host` is the card that a problem, caveat or comment is stacked under. */

/** How `open` refers to a record's red flags and caveats, since a claim can also have findings to show. */
export const commentsOf = (id: string) => `about:${id}`

export { STANCES }
const noLens: Rule[] = []
const COMMENTS = ['possible-explanation', 'caveat', 'disputes']

// Columns from left to right. Papers and everything about them share the last part, where their links set the order.
const COLUMN = { question: 0, claim: 1, finding: 2, rest: 3 }

export function scope(questions: string | string[]) {
  const findingsFor = (claimId: string) => assertions.filter((a) => isStance(a.predicate) && a.object === claimId).length
  const claimsOf = (id: string) =>
    assertions.filter((a) => a.predicate === 'addresses' && a.object === id).flatMap((a) => get('claim', a.subject) ?? []).sort((a, b) => findingsFor(b.id) - findingsFor(a.id))
  const claims = [...new Set([questions].flat().flatMap(claimsOf))]
  // In the order of the claims, so that the findings line up with them.
  const stances = claims.flatMap((c) => assertions.filter((a) => isStance(a.predicate) && get('finding', a.subject) && a.object === c.id))
  const findings = [...new Set(stances.map((a) => a.subject))].flatMap((id) => get('finding', id) ?? [])
  const papers = [...new Set(findings.map((f) => f.paper))].flatMap((id) => get('paper', id) ?? [])
  return { claims, stances, findings, papers }
}

/** The questions linked to this one, and how they relate to it. */
export function connections(questionId: string) {
  return assertions.flatMap((a) => {
    if (a.predicate !== 'narrows-question' && a.predicate !== 'related-question') return []
    const outgoing = a.subject === questionId
    const question = get('question', outgoing ? a.object : a.object === questionId ? a.subject : undefined)
    const relation: Relation = a.predicate === 'related-question' ? 'Related' : outgoing ? 'Broader' : 'More specific'
    return question ? [{ id: a.id, question, relation, reason: a.reason }] : []
  })
}

/** The questions on a page from top to bottom: its own, plus those connected to it or to any question that is unfolded. */
export function questionsOn(page: string, open: ReadonlySet<string>) {
  const order = [page]
  const relations = new Map<string, Relation | undefined>([[page, undefined]])
  const unfolded: string[] = []
  const links = new Map<string, { from: string; to: string; relation: Relation }>()
  const queue = [page]
  for (const id of queue) {
    if (id !== page && !open.has(id)) continue
    unfolded.push(id)
    const connected = connections(id)
    for (const c of connected) links.set(c.id, { from: id, to: c.question.id, relation: c.relation })
    const fresh = connected.filter((c) => !relations.has(c.question.id))
    for (const c of fresh) relations.set(c.question.id, c.relation)
    queue.push(...fresh.map((c) => c.question.id))
    const ids = (...wanted: Relation[]) => wanted.flatMap((r) => [...new Set(fresh.filter((c) => relations.get(c.question.id) === r).map((c) => c.question.id))])
    order.splice(order.indexOf(id), 1, ...ids('Broader'), id, ...ids('More specific', 'Related'))
  }
  return { order, relations, unfolded: order.filter((id) => unfolded.includes(id)), links }
}

/** All more specific questions, however far down. */
export function narrower(questionId: string, seen = new Set<string>()): string[] {
  for (const a of assertions) {
    if (a.predicate !== 'narrows-question' || a.object !== questionId || seen.has(a.subject)) continue
    seen.add(a.subject)
    narrower(a.subject, seen)
  }
  return [...seen]
}

/** Independent studies on a question or any more specific one. */
export function studiesUnder(questionId: string) {
  const byStudy = new Map<string, Set<string>>()
  for (const f of scope([questionId, ...narrower(questionId)]).findings) {
    if (f.kind === 'pooled') continue
    const papers = byStudy.get(f.study) ?? new Set<string>()
    papers.add(f.paper)
    byStudy.set(f.study, papers)
  }
  return independentGroups([...byStudy.values()].map((papers) => ({ papers: [...papers] })), assertions).length
}

/**
 * The independent studies on a claim: two measures from the same people are one study.
 * A study whose findings point different ways is "mixed". A study counts while any of its findings do.
 */
export function studiesOn(claimId: string, lens: Rule[]): Study[] {
  return evidenceDots(claimId, lens, false)
}

export function pooledOn(claimId: string, lens: Rule[]): Study[] {
  return evidenceDots(claimId, lens, true)
}

function evidenceDots(claimId: string, lens: Rule[], pooled: boolean): Study[] {
  const graph = ratingGraph(lens)
  const order: string[] = [...STANCES, 'mixed']
  return rateClaim(claimId, graph).studies
    .filter((study) => study.pooled === pooled && !study.ignored?.startsWith('May share data') && !study.ignored?.startsWith('A more direct route'))
    .map((trace): Study => {
      const byFinding = new Map<RecordOf<'finding'>, RecordOf<'assertion'>[]>()
      for (const a of assertions) {
        const f = get('finding', a.subject)
        if (!isStance(a.predicate) || a.object !== (trace.via ?? claimId) || !f || f.study !== trace.study || (f.kind === 'pooled') !== pooled) continue
        byFinding.set(f, [...(byFinding.get(f) ?? []), a])
      }
      const counted = [...byFinding].filter(([f, a]) => graph.counts(f) && a.some(graph.counts))
      const own = counted.length && !trace.ignored ? counted : [...byFinding]
      const stances = new Set(own.map(([, links]) => {
        const votes = new Set((trace.ignored ? links : links.filter(graph.counts)).map((a) => a.predicate))
        return votes.size === 1 ? [...votes][0] : 'inconclusive-on'
      }))
      return {
        study: `${trace.study}${trace.via ? ` via ${trace.via}` : ''}`,
        stance: stances.size === 1 ? [...stances][0] : 'mixed',
        counted: !trace.ignored,
        pooled,
        readInFull: own.every(([f]) => f.readFrom === 'full text'),
        flags: new Set(own.flatMap(([f]) => findingChecks(f, graph).filter(isProblem).flatMap((check) => check.judgments.map((a) => a.id)))).size,
        papers: trace.papers,
      }
    })
    .sort((a, b) => order.indexOf(a.stance) - order.indexOf(b.stance))
}

/** The claims of these questions that have to be open for these findings or papers to show. */
export function claimsShowing(questions: string | string[], ids: string[]): string[] {
  const { stances } = scope(questions)
  return [...new Set(stances.filter((a) => ids.includes(a.subject) || ids.includes(get('finding', a.subject)!.paper)).map((a) => a.object!))]
}

/** The questions a paper has evidence on, with the claims to unfold there. Broad questions repeat the claims of specific ones, so the most specific come first. */
export function questionsWith(paperId: string) {
  return ofType('question')
    .map((question) => ({ question, claims: claimsShowing(question.id, [paperId]), breadth: narrower(question.id).length }))
    .filter((q) => q.claims.length)
    .sort((a, b) => a.breadth - b.breadth)
}

/** `open` holds what is unfolded: questions show their claims and connected questions, claims their findings. See also `commentsOf`. */
export function build(page: string, lens: Rule[], layers: Layers, open: ReadonlySet<string>): { nodes: GraphNode[]; edges: Edge[] } {
  const questions = questionsOn(page, open)
  const all = scope(questions.unfolded)
  const { claims } = all
  const stances = all.stances.filter((a) => open.has(a.object!))
  const findings = all.findings.filter((f) => stances.some((a) => a.subject === f.id))
  const papers = all.papers.filter((p) => findings.some((f) => f.paper === p.id))
  const inScope = new Set(all.findings.map((f) => f.id))
  const conflicts = assertions.filter((a) => a.predicate === 'contradicts' && inScope.has(a.subject) && inScope.has(a.object!))
  const ratingContext = ratingGraph(lens)
  const problems = problemAssertions(lens)
  const bySubject = (id: string) => problems.filter((a) => a.subject === id || a.also?.includes(id))
  const claimData = (id: string): ClaimData => {
    const own = new Set(all.stances.filter((a) => a.object === id).map((a) => a.subject))
    return { studies: studiesOn(id, lens), pooled: pooledOn(id, lens), rating: rateClaim(id, ratingContext), findings: own.size, conflicts: conflicts.filter((a) => own.has(a.subject) || own.has(a.object!)).length, open: open.has(id) }
  }
  const questionData = (id: string): QuestionData => ({
    open: questions.unfolded.includes(id),
    claims: scope(id).claims.length,
    more: connections(id).filter((c) => !questions.relations.has(c.question.id)).length,
    relation: questions.relations.get(id),
  })
  const nodes = new Map<string, GraphNode>()
  const edges: Edge[] = []
  const isOff = (id: string) => nodes.get(id)?.data.off ?? false

  const node = (record: AnyRecord | undefined, column: number, off = false, host?: string) => {
    if (!record || nodes.has(record.id)) return
    const flagCount = bySubject(record.id).filter((a) => a.predicate !== 'caveat' && a.predicate !== 'disputes').length
    const claim = record.type === 'claim' ? claimData(record.id) : undefined
    // A claim is left out once none of its studies count any more.
    const emptied = !!claim?.studies.length && claim.studies.every((s) => !s.counted)
    const caveatCount = bySubject(record.id).filter((a) => a.predicate === 'caveat').length
    const question = record.type === 'question' ? questionData(record.id) : undefined
    const disagreement = record.type === 'assertion' && judgmentDisagrees(record, lens)
    const data: NodeData = { record, column, host, disagreement, off: off || emptied, flagCount, caveatCount, commentsOpen: open.has(commentsOf(record.id)), claim, question }
    nodes.set(record.id, { id: record.id, type: record.type, position: { x: 0, y: 0 }, data })
  }
  const edge = (id: string, source: string, target: string, kind: string, off = false, strength?: RecordOf<'assertion'>['strength']) =>
    edges.push({ id, source, target, type: isStance(kind) ? 'stance' : undefined, data: { kind, off, strength }, className: off ? `${kind} off` : kind })

  /** A plain link that says what it is with an icon where it meets its target. */
  const relation = (id: string, source: string, target: string, kind: string, off = false) =>
    edges.push({ id, source, target, type: 'relation', data: { kind, off }, className: off ? 'plain off' : 'plain' })
  /** A short line from a card to a note stacked under it. */
  const note = (id: string, host: string, target: string, kind: string, off = false) =>
    edges.push({ id, source: host, target, type: 'note', data: { kind, off }, className: off ? `${kind} off` : kind })
  /** Problems and caveats leave a card beside the line that counts them, not where its other links leave. */
  const remark = (id: string, source: string, target: string, kind: string, off = false) =>
    edges.push({ id, source, target, sourceHandle: 'remarks', data: { kind, off }, className: off ? `${kind} off` : kind })

  for (const id of questions.order) node(records.get(id), COLUMN.question)
  for (const [id, { from, to, relation }] of questions.links) edges.push({ id, source: from, target: to, type: 'question', data: { side: 'left' }, className: relation === 'Related' ? 'related' : '' })
  for (const c of claims) node(c, COLUMN.claim)
  for (const id of questions.unfolded) for (const c of scope(id).claims) edge(`addresses:${id}:${c.id}`, id, c.id, 'plain')
  for (const f of findings) node(f, COLUMN.finding, rulesAgainst(lens, f).length > 0)
  for (const a of stances) edge(a.id, a.object!, a.subject, a.predicate, isOff(a.subject) || rulesAgainst(lens, a).length > 0, a.strength)
  for (const p of papers) node(p, COLUMN.rest, findings.filter((f) => f.paper === p.id).every((f) => isOff(f.id)))
  for (const f of findings) relation(`paper:${f.id}`, f.id, f.paper, 'reported-in', isOff(f.id))

  // Assertions about assertions are drawn as nodes, because an edge can't point at an edge.
  const comments = (subject: string, predicates: string[]) => {
    for (const a of about(subject, ...predicates)) {
      if (nodes.has(a.id)) continue
      node(a, COLUMN.rest, isOff(subject) || rulesAgainst(lens, a).length > 0, subject)
      note(`about:${a.id}`, subject, a.id, a.predicate, isOff(a.id))
      comments(a.id, COMMENTS)
    }
  }
  // A conflict is a line between its two findings. What hangs on it shows in its details.
  if (layers.conflicts) {
    for (const a of conflicts) {
      if (!a.object || !nodes.has(a.subject) || !nodes.has(a.object)) continue
      const off = isOff(a.subject) || isOff(a.object) || rulesAgainst(lens, a).length > 0
      edges.push({ id: a.id, source: a.subject, target: a.object, type: 'conflict', className: off ? 'contradicts off' : 'contradicts', data: { kind: 'contradicts', off, explanations: about(a.id, 'possible-explanation').length } })
    }
  }
  if (layers.sources) {
    for (const p of papers) {
      const authors = authorsOf(p)
      for (const id of new Set([...authors.map((a) => a.org), p.venue].filter((o) => o !== NOT_REPORTED))) {
        node(records.get(id), COLUMN.rest)
        const kind = id === p.venue ? 'published-in' : authors.some((a) => a.org === id && !a.person) ? 'written-by' : 'affiliation'
        relation(`${p.id}>${id}`, p.id, id, kind, isOff(p.id))
      }
    }
  }
  for (const a of problems) {
    const subject = get('assertion', a.subject)
    const anchor = nodes.has(a.subject) ? a.subject : subject && isStance(subject.predicate) ? subject.subject : a.subject
    const anchors = [...new Set([anchor, ...(a.also ?? [])])].filter((id) => nodes.has(id))
    if (!anchors.some((id) => nodes.get(id)?.data.commentsOpen)) continue
    // It stacks under the first card it is about, with ordinary lines to any others.
    node(a, COLUMN.rest, anchors.every(isOff) || rulesAgainst(lens, a).length > 0, anchors[0])
    const kind = a.predicate === 'check' && a.answer === 'no' && checks[a.check!]?.no && checks[a.check!].no !== 'none' ? 'red-flag' : isStance(a.predicate) ? 'disputes' : a.predicate
    for (const id of anchors) {
      const line = nodes.get(a.id)!.data.host === id ? note : nodes.get(id)!.data.record.type === 'assertion' ? edge : remark
      line(`problem:${id}:${a.id}`, id, a.id, kind, isOff(a.id))
    }
    comments(a.id, COMMENTS)
  }
  return { nodes: [...nodes.values()], edges }
}

function judgmentDisagrees(a: RecordOf<'assertion'>, lens: Rule[]) {
  const live = about(a.subject).filter(ratingGraph(lens).counts)
  if (a.predicate === 'check') return checkAnswer(live.filter((b) => b.predicate === 'check' && b.check === a.check)).disagreement
  if (!isStance(a.predicate)) return false
  const peers = live.filter((b) => b.object === a.object && isStance(b.predicate))
  return new Set(peers.map((b) => b.predicate)).size > 1 || new Set(peers.map((b) => b.strength ?? 'weak')).size > 1
}

export function problemAssertions(lens: Rule[]) {
  const live = assertions.filter(ratingGraph(lens).counts)
  const settled = new Set(live.filter((a) => a.predicate === 'settles').map((a) => a.object))
  return live.filter((a) => {
    if (a.predicate === 'caveat' || a.predicate === 'disputes') return true
    if (a.predicate === 'open-check') return !settled.has(a.id)
    if (judgmentDisagrees(a, lens)) return true
    if (a.predicate !== 'check' || a.answer !== 'no') return false
    const rule = checks[a.check!]
    return isProblem({ rule, key: a.check!, answer: a.answer, judgments: [a], disagreement: false })
  })
}

export const proposedUnder = (id: string) =>
  scope(id).claims.filter((c) => rateClaim(c.id, ratingGraph(noLens)).state === 'proposed, untested')

const elk = new ELK()

// Notes stack under their card, a little indented, so that they stay beside what they are about.
const NOTE_INDENT = 24
const NOTE_GAP = 8

export async function layout(nodes: GraphNode[], edges: Edge[]): Promise<Map<string, { x: number; y: number }>> {
  const ids = new Set(nodes.map((n) => n.id))
  const notesOf = new Map<string, GraphNode[]>()
  for (const n of nodes) if (n.data.host && ids.has(n.data.host)) notesOf.set(n.data.host, [...(notesOf.get(n.data.host) ?? []), n])
  const isNote = (n: GraphNode) => !!n.data.host && ids.has(n.data.host)
  const size = (n: GraphNode) => ({ width: n.measured?.width ?? 240, height: n.measured?.height ?? 80 })
  /** The space a card takes up with everything stacked under it. */
  const stack = (n: GraphNode): { width: number; height: number } =>
    (notesOf.get(n.id) ?? []).map(stack).reduce((all, s) => ({ width: Math.max(all.width, NOTE_INDENT + s.width), height: all.height + NOTE_GAP + s.height }), size(n))
  const laidOut = new Set(nodes.filter((n) => !isNote(n)).map((n) => n.id))

  const result = await elk.layout({
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.partitioning.activate': 'true',
      // Folded questions have no lines to any claim, but belong in the same columns.
      'elk.separateConnectedComponents': 'false',
      'elk.layered.spacing.nodeNodeBetweenLayers': '95',
      'elk.spacing.nodeNode': '22',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      // Claims keep their order when their findings open or close.
      'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
      'elk.layered.crossingMinimization.forceNodeModelOrder': 'true',
    },
    // A card's lines meet it halfway down the card itself, not halfway down the notes stacked under it.
    children: nodes.filter((n) => laidOut.has(n.id)).map((n) => ({
      id: n.id,
      ...stack(n),
      layoutOptions: { 'elk.partitioning.partition': String(n.data.column), 'elk.portConstraints': 'FIXED_POS' },
      ports: [
        { id: `${n.id}:in`, x: 0, y: size(n).height / 2, width: 0, height: 0, layoutOptions: { 'elk.port.side': 'WEST' } },
        { id: `${n.id}:out`, x: stack(n).width, y: size(n).height / 2, width: 0, height: 0, layoutOptions: { 'elk.port.side': 'EAST' } },
      ],
    })),
    // Lines between questions would push the claims into another column, and conflicts join cards in one column.
    edges: edges
      .filter((e) => e.type !== 'question' && e.type !== 'conflict' && laidOut.has(e.source) && laidOut.has(e.target))
      .map((e) => ({ id: e.id, sources: [`${e.source}:out`], targets: [`${e.target}:in`] })),
  })
  const positions = new Map((result.children ?? []).map((c) => [c.id, { x: c.x ?? 0, y: c.y ?? 0 }]))
  const placeNotes = (host: GraphNode) => {
    const at = positions.get(host.id)!
    let y = at.y + size(host).height + NOTE_GAP
    for (const n of notesOf.get(host.id) ?? []) {
      positions.set(n.id, { x: at.x + NOTE_INDENT, y })
      placeNotes(n)
      y += stack(n).height + NOTE_GAP
    }
  }
  for (const n of nodes) if (laidOut.has(n.id)) placeNotes(n)
  // Folded questions are indented, so that the unfolded ones stand out.
  const questions = nodes.filter((n) => n.data.question)
  const left = Math.min(...questions.map((n) => positions.get(n.id)!.x))
  for (const n of questions) positions.get(n.id)!.x = left + (n.data.question!.open ? 0 : 30)
  return positions
}

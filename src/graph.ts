// Turn the records around one question into nodes and edges.
import type { Edge, Node } from '@xyflow/react'
import ELK from 'elkjs/lib/elk.bundled.js'
import { rulesAgainst, type Rule } from './lens.ts'
import { authorsOf, NOT_REPORTED, type AnyRecord, type RecordOf } from './model.ts'
import { about, assertions, get, records } from './store.ts'

export type Layers = { conflicts: boolean; flags: boolean; sources: boolean }
export type Study = { study: string; stance: string; counted: boolean; readInFull: boolean; flags: number; papers: string[] }
export type ClaimData = { studies: Study[]; findings: number; conflicts: number; open: boolean }
export type NodeData = { record: AnyRecord; column: number; off: boolean; highlighted?: boolean; flagCount: number; caveatCount: number; commentsOpen: boolean; claim?: ClaimData }
export type GraphNode = Node<NodeData>

/** How `open` refers to a record's red flags and caveats, since a claim can also have findings to show. */
export const commentsOf = (id: string) => `about:${id}`

const STANCES = ['supports', 'opposes', 'inconclusive-on']
const COMMENTS = ['possible-explanation', 'caveat', 'disputes']

// Columns from left to right. Papers, conflicts and everything about them share the last part, where their links set the order.
const COLUMN = { question: 0, claim: 1, finding: 2, rest: 3 }

export function scope(questionId: string) {
  const claims = assertions.filter((a) => a.predicate === 'addresses' && a.object === questionId).flatMap((a) => get('claim', a.subject) ?? [])
  const findingsFor = (claimId: string) => assertions.filter((a) => STANCES.includes(a.predicate) && a.object === claimId).length
  claims.sort((a, b) => findingsFor(b.id) - findingsFor(a.id))
  // In the order of the claims, so that the findings line up with them.
  const stances = claims.flatMap((c) => assertions.filter((a) => STANCES.includes(a.predicate) && get('finding', a.subject) && a.object === c.id))
  const findings = [...new Set(stances.map((a) => a.subject))].flatMap((id) => get('finding', id) ?? [])
  const papers = [...new Set(findings.map((f) => f.paper))].flatMap((id) => get('paper', id) ?? [])
  return { claims, stances, findings, papers }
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
export const studiesUnder = (questionId: string) =>
  new Set([questionId, ...narrower(questionId)].flatMap((id) => scope(id).findings.map((f) => f.study))).size

/**
 * The independent studies on a claim: two measures from the same people are one study.
 * A study whose findings point different ways is "mixed". A study counts while any of its findings do.
 */
export function studiesOn(claimId: string, lens: Rule[]): Study[] {
  const byStudy = new Map<string, { finding: RecordOf<'finding'>; stance: string; counted: boolean }[]>()
  for (const a of assertions) {
    const finding = get('finding', a.subject)
    if (!STANCES.includes(a.predicate) || a.object !== claimId || !finding) continue
    const counted = !rulesAgainst(lens, a).length && !rulesAgainst(lens, finding).length
    byStudy.set(finding.study, [...(byStudy.get(finding.study) ?? []), { finding, stance: a.predicate, counted }])
  }
  const order = [...STANCES, 'mixed']
  return [...byStudy]
    .map(([study, all]): Study => {
      const counted = all.filter((x) => x.counted)
      const stances = new Set((counted.length ? counted : all).map((x) => x.stance))
      const papers = [...new Set(all.map((x) => x.finding.paper))]
      return {
        study,
        stance: stances.size > 1 ? 'mixed' : [...stances][0],
        counted: counted.length > 0,
        readInFull: all.every((x) => x.finding.readFrom === 'full text'),
        flags: [...new Set([...papers, ...all.map((x) => x.finding.id)])].flatMap((id) => about(id, 'red-flag')).length,
        papers,
      }
    })
    .sort((a, b) => order.indexOf(a.stance) - order.indexOf(b.stance))
}

/** The claims of a question that have to be open for these findings or papers to show. */
export function claimsShowing(questionId: string, ids: string[]): string[] {
  const { stances } = scope(questionId)
  return [...new Set(stances.filter((a) => ids.includes(a.subject) || ids.includes(get('finding', a.subject)!.paper)).map((a) => a.object!))]
}

/** `open` holds what is unfolded: claims show their findings, other records their red flags and caveats. */
export function build(questionId: string, lens: Rule[], layers: Layers, open: Set<string>): { nodes: GraphNode[]; edges: Edge[] } {
  const all = scope(questionId)
  const { claims } = all
  const stances = all.stances.filter((a) => open.has(a.object!))
  const findings = all.findings.filter((f) => stances.some((a) => a.subject === f.id))
  const papers = all.papers.filter((p) => findings.some((f) => f.paper === p.id))
  const inScope = new Set(all.findings.map((f) => f.id))
  const conflicts = assertions.filter((a) => a.predicate === 'contradicts' && inScope.has(a.subject) && inScope.has(a.object!))
  const claimData = (id: string): ClaimData => {
    const own = new Set(all.stances.filter((a) => a.object === id).map((a) => a.subject))
    return { studies: studiesOn(id, lens), findings: own.size, conflicts: conflicts.filter((a) => own.has(a.subject) || own.has(a.object!)).length, open: open.has(id) }
  }
  const nodes = new Map<string, GraphNode>()
  const edges: Edge[] = []
  const isOff = (id: string) => nodes.get(id)?.data.off ?? false

  const node = (record: AnyRecord | undefined, column: number, off = false) => {
    if (!record || nodes.has(record.id)) return
    const flagCount = about(record.id, 'red-flag').length
    const claim = record.type === 'claim' ? claimData(record.id) : undefined
    // A claim is left out once none of its studies count any more.
    const emptied = !!claim?.studies.length && claim.studies.every((s) => !s.counted)
    const caveatCount = about(record.id, 'caveat').length
    const data: NodeData = { record, column, off: off || emptied, flagCount, caveatCount, commentsOpen: open.has(commentsOf(record.id)), claim }
    nodes.set(record.id, { id: record.id, type: record.type, position: { x: 0, y: 0 }, data })
  }
  const edge = (id: string, source: string, target: string, kind: string, off = false, selectable = false) =>
    edges.push({ id, source, target, type: STANCES.includes(kind) ? 'stance' : undefined, data: { kind, off }, className: off ? `${kind} off` : kind, selectable, focusable: selectable })

  node(records.get(questionId), COLUMN.question)
  for (const c of claims) {
    node(c, COLUMN.claim)
    edge(`addresses:${c.id}`, questionId, c.id, 'plain')
  }
  for (const f of findings) node(f, COLUMN.finding, rulesAgainst(lens, f).length > 0)
  for (const a of stances) edge(a.id, a.object!, a.subject, a.predicate, isOff(a.subject) || rulesAgainst(lens, a).length > 0, true)
  for (const p of papers) node(p, COLUMN.rest, findings.filter((f) => f.paper === p.id).every((f) => isOff(f.id)))
  for (const f of findings) edge(`paper:${f.id}`, f.id, f.paper, 'plain', isOff(f.id))

  // Assertions about assertions are drawn as nodes, because an edge can't point at an edge.
  const comments = (subject: string, predicates: string[]) => {
    for (const a of about(subject, ...predicates)) {
      if (nodes.has(a.id)) continue
      node(a, COLUMN.rest, isOff(subject) || rulesAgainst(lens, a).length > 0)
      edge(`about:${a.id}`, subject, a.id, a.predicate, isOff(a.id))
      comments(a.id, COMMENTS)
    }
  }
  if (layers.conflicts) {
    for (const a of conflicts) {
      if (!a.object || !nodes.has(a.subject) || !nodes.has(a.object)) continue
      node(a, COLUMN.rest, isOff(a.subject) || isOff(a.object) || rulesAgainst(lens, a).length > 0)
      edge(`from:${a.id}`, a.subject, a.id, 'contradicts', isOff(a.id))
      edge(`to:${a.id}`, a.object, a.id, 'contradicts', isOff(a.id))
      comments(a.id, COMMENTS)
    }
  }
  if (layers.sources) {
    for (const p of papers) {
      for (const id of new Set([...authorsOf(p).map((a) => a.org), p.venue].filter((o) => o !== NOT_REPORTED))) {
        node(records.get(id), COLUMN.rest)
        edge(`${p.id}>${id}`, p.id, id, 'plain', isOff(p.id))
      }
    }
  }
  for (const n of [...nodes.values()]) if (n.data.record.type !== 'assertion' && (layers.flags || n.data.commentsOpen)) comments(n.id, ['red-flag', 'caveat'])
  return { nodes: [...nodes.values()], edges }
}

const elk = new ELK()

export async function layout(nodes: GraphNode[], edges: Edge[]): Promise<Map<string, { x: number; y: number }>> {
  const result = await elk.layout({
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.partitioning.activate': 'true',
      'elk.layered.spacing.nodeNodeBetweenLayers': '95',
      'elk.spacing.nodeNode': '22',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      // Claims keep their order when their findings open or close.
      'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
      'elk.layered.crossingMinimization.forceNodeModelOrder': 'true',
    },
    children: nodes.map((n) => ({
      id: n.id,
      width: n.measured?.width ?? 240,
      height: n.measured?.height ?? 80,
      layoutOptions: { 'elk.partitioning.partition': String(n.data.column) },
    })),
    edges: edges.map((e) => ({ id: e.id, sources: [e.source], targets: [e.target] })),
  })
  return new Map((result.children ?? []).map((c) => [c.id, { x: c.x ?? 0, y: c.y ?? 0 }]))
}

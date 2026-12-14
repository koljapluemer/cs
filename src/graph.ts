// Turn the records around one question into nodes and edges.
import type { Edge, Node } from '@xyflow/react'
import ELK from 'elkjs/lib/elk.bundled.js'
import { rulesAgainst, type Rule } from './lens.ts'
import { authorsOf, NOT_REPORTED, type AnyRecord } from './model.ts'
import { about, assertions, get, records } from './store.ts'

export type Layers = { conflicts: boolean; flags: boolean; sources: boolean }
export type Tally = { stance: string; total: number; counted: number }[]
export type NodeData = { record: AnyRecord; column: number; off: boolean; highlighted?: boolean; flagCount: number; tally?: Tally }
export type GraphNode = Node<NodeData>

const STANCES = ['supports', 'opposes', 'inconclusive-on']
const COMMENTS = ['possible-explanation', 'caveat', 'disputes']

// Columns from left to right. Papers, conflicts and everything about them share the last part, where their links set the order.
const COLUMN = { question: 0, claim: 1, finding: 2, rest: 3 }

export function scope(questionId: string) {
  const claims = assertions.filter((a) => a.predicate === 'addresses' && a.object === questionId).flatMap((a) => get('claim', a.subject) ?? [])
  const findingsFor = (claimId: string) => assertions.filter((a) => STANCES.includes(a.predicate) && a.object === claimId).length
  claims.sort((a, b) => findingsFor(b.id) - findingsFor(a.id))
  const stances = assertions.filter((a) => STANCES.includes(a.predicate) && get('finding', a.subject) && claims.some((c) => c.id === a.object))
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
 * Studies per stance, not findings: two measures from the same people are one study.
 * A study whose findings point different ways is "mixed".
 */
export function tally(claimId: string, lens: Rule[]): Tally {
  const count = (onlyCounted: boolean) => {
    const stances = new Map<string, Set<string>>()
    for (const a of assertions) {
      const finding = get('finding', a.subject)
      if (!STANCES.includes(a.predicate) || a.object !== claimId || !finding) continue
      if (onlyCounted && (rulesAgainst(lens, a).length || rulesAgainst(lens, finding).length)) continue
      stances.set(finding.study, (stances.get(finding.study) ?? new Set()).add(a.predicate))
    }
    const results = [...stances.values()].map((s) => (s.size > 1 ? 'mixed' : [...s][0]))
    return (stance: string) => results.filter((r) => r === stance).length
  }
  const [total, counted] = [count(false), count(true)]
  return [...STANCES, 'mixed'].map((stance) => ({ stance, total: total(stance), counted: counted(stance) })).filter((t) => t.total || t.counted)
}

export function build(questionId: string, lens: Rule[], layers: Layers): { nodes: GraphNode[]; edges: Edge[] } {
  const { claims, stances, findings, papers } = scope(questionId)
  const nodes = new Map<string, GraphNode>()
  const edges: Edge[] = []
  const isOff = (id: string) => nodes.get(id)?.data.off ?? false

  const node = (record: AnyRecord | undefined, column: number, off = false) => {
    if (!record || nodes.has(record.id)) return
    const flagCount = about(record.id, 'red-flag').length
    const counts = record.type === 'claim' ? tally(record.id, lens) : undefined
    // A claim is left out once none of its studies count any more.
    const emptied = !!counts?.length && counts.every((t) => t.counted === 0)
    const data: NodeData = { record, column, off: off || emptied, flagCount, tally: counts }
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
    for (const a of assertions) {
      if (a.predicate !== 'contradicts' || !a.object || !nodes.has(a.subject) || !nodes.has(a.object)) continue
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
  if (layers.flags) {
    for (const n of [...nodes.values()]) if (n.data.record.type !== 'assertion') comments(n.id, ['red-flag', 'caveat'])
  }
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
      'elk.layered.spacing.nodeNodeBetweenLayers': '70',
      'elk.spacing.nodeNode': '22',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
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

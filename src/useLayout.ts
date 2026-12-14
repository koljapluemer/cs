import { useReactFlow, useViewportStore, type Edge, type Node, type NodeChangeset } from '@xyflow/react'
import { useEffect, useRef, useState } from 'react'

type Point = { x: number; y: number }
type Positions = Map<string, Point>
type Layout<N> = (nodes: N[], edges: Edge[]) => Promise<Positions>

const GLIDE = 250
const MARGIN = 40
const NOTHING: ReadonlySet<string> = new Set()

/** How far to move the range so that it fits in the window, without pushing `keep` out of it. */
function nudge(range: [number, number], keep: [number, number], size: number) {
  const past = range[1] - (size - MARGIN)
  const short = MARGIN - range[0]
  if (past > 0) return -Math.min(past, Math.max(0, keep[0] - MARGIN))
  if (short > 0) return Math.min(short, Math.max(0, size - MARGIN - keep[1]))
  return 0
}

/**
 * Measure the cards and lay them out. `graph`, `layout` and `open` must keep their identity between renders.
 * When a single card in `open` unfolds or folds, it stays where it is and the others glide. Any other change fits the view.
 * Cards that are `aside` may end up outside it.
 */
export function useLayout<N extends Node>(graph: { nodes: N[]; edges: Edge[] }, layout: Layout<N>, open: ReadonlySet<string> = NOTHING, aside?: (n: N) => boolean) {
  const [positions, setPositions] = useState<Positions>(new Map())
  const [sizes, setSizes] = useState(new Map<string, { width: number; height: number }>())
  const { fitView, getViewport, setViewport } = useReactFlow<N>()
  const width = useViewportStore((s) => s.width)
  const height = useViewportStore((s) => s.height)
  const view = useRef({ width, height })
  view.current = { width, height }
  const drawn = useRef<Positions>(positions)
  const last = useRef<{ shape: string; open: ReadonlySet<string> }>({ shape: '', open: NOTHING })
  const frame = useRef(0)

  const onNodesChange = (changes: NodeChangeset<N>) => {
    const resized = graph.nodes.flatMap(({ id }) =>
      changes.getForNode(id).flatMap((c) => (c.type === 'dimensions' && c.dimensions ? [[id, c.dimensions] as const] : [])),
    )
    if (resized.length) setSizes((old) => new Map([...old, ...resized]))
  }

  const draw = (next: Positions) => {
    drawn.current = next
    setPositions(next)
  }

  const arrive = (next: Positions) => {
    cancelAnimationFrame(frame.current)
    const shape = graph.nodes.map((n) => n.id).join('|')
    const before = last.current
    last.current = { shape, open }
    const toggled = [...new Set([...open, ...before.open])].filter((id) => open.has(id) !== before.open.has(id))
    const known = (id: string | undefined) => id !== undefined && drawn.current.has(id) && next.has(id)
    // The card that was clicked. If only sizes changed, any card will do.
    const held = shape === before.shape ? graph.nodes[0]?.id : toggled.length === 1 ? toggled[0].replace('about:', '') : undefined
    if (!held || !known(held)) {
      draw(next)
      requestAnimationFrame(() => fitView({ padding: { x: '50px', y: '5%' }, maxZoom: 1.25, nodes: graph.nodes.filter((n) => !aside?.(n)).map(({ id }) => ({ id })) }))
      return
    }

    const from = drawn.current
    const start = from.get(held)!
    const shift = { x: start.x - next.get(held)!.x, y: start.y - next.get(held)!.y }
    const target: Positions = new Map([...next].map(([id, p]) => [id, { x: p.x + shift.x, y: p.y + shift.y }]))
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches

    const added = [...target].filter(([id]) => !from.has(id))
    if (added.length) {
      const { x, y, zoom } = getViewport()
      const boxes = (ids: string[]) => ids.map((id) => ({ ...target.get(id)!, width: sizes.get(id)!.width, height: sizes.get(id)!.height }))
      const span = (ids: string[]) => {
        const all = boxes(ids)
        return {
          x: [Math.min(...all.map((b) => b.x)) * zoom + x, Math.max(...all.map((b) => b.x + b.width)) * zoom + x] as [number, number],
          y: [Math.min(...all.map((b) => b.y)) * zoom + y, Math.max(...all.map((b) => b.y + b.height)) * zoom + y] as [number, number],
        }
      }
      const [fresh, keep] = [span(added.map(([id]) => id)), span([held])]
      const move = { x: nudge(fresh.x, keep.x, view.current.width), y: nudge(fresh.y, keep.y, view.current.height) }
      if (move.x || move.y) setViewport({ x: x + move.x, y: y + move.y, zoom }, { duration: still ? 0 : GLIDE })
    }

    if (still) return draw(target)
    const began = performance.now()
    const step = () => {
      const t = Math.min(1, (performance.now() - began) / GLIDE)
      const eased = 1 - (1 - t) ** 3
      // New cards slide out from the one that was clicked.
      draw(new Map([...target].map(([id, p]) => {
        const a = from.get(id) ?? start
        return [id, { x: a.x + (p.x - a.x) * eased, y: a.y + (p.y - a.y) * eased }]
      })))
      if (t < 1) frame.current = requestAnimationFrame(step)
    }
    step()
  }

  // Card heights can change, so lay out again when any size does.
  useEffect(() => {
    if (!graph.nodes.every((n) => sizes.has(n.id))) return
    let current = true
    layout(graph.nodes.map((n) => ({ ...n, measured: sizes.get(n.id) })), graph.edges).then((next) => current && arrive(next))
    return () => void (current = false)
  }, [graph, sizes, layout])
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const place = (n: N): N => ({ ...n, position: positions.get(n.id) ?? n.position, measured: sizes.get(n.id), className: positions.has(n.id) ? '' : 'measuring' })
  const placed = (e: Edge) => positions.has(e.source) && positions.has(e.target)
  return { place, placed, onNodesChange }
}

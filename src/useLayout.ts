import { getViewportForBounds, useReactFlow, useViewportStore, type Edge, type Node, type NodeChangeset } from '@xyflow/react'
import { useEffect, useRef, useState, type FocusEvent } from 'react'

type Point = { x: number; y: number }
type Range = [number, number]
type Positions = Map<string, Point>
type Layout<N> = (nodes: N[], edges: Edge[]) => Promise<Positions>

const GLIDE = 250
const MARGIN = 40
const FOCUS_MARGIN = 4
/** The smallest zoom at which a card can still be read, so the view never fits beyond it. */
const READABLE = 0.7
const NOTHING: ReadonlySet<string> = new Set()

/** How far to move the range so that it fits in the window, without pushing `keep` out of it. */
function nudge(range: Range, keep: Range, size: number) {
  const past = range[1] - (size - MARGIN)
  const short = MARGIN - range[0]
  if (past > 0) return -Math.min(past, Math.max(0, keep[0] - MARGIN))
  if (short > 0) return Math.min(short, Math.max(0, size - MARGIN - keep[1]))
  return 0
}

/**
 * Measure the cards and lay them out. `graph`, `layout` and `open` must keep their identity between renders.
 * When a single card in `open` unfolds or folds, it stays where it is and the others glide. Any other change fits the view.
 * The view fits the cards that aren't `aside`, as far as they stay readable.
 */
export function useLayout<N extends Node>(graph: { nodes: N[]; edges: Edge[] }, layout: Layout<N>, open: ReadonlySet<string> = NOTHING, aside?: (n: N) => boolean) {
  const [positions, setPositions] = useState<Positions>(new Map())
  const [sizes, setSizes] = useState(new Map<string, { width: number; height: number }>())
  const { getViewport, setViewport } = useReactFlow<N>()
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

  /** The space these cards take up together. */
  const extent = (ids: string[], at: Positions): { x: Range; y: Range } => {
    const boxes = ids.map((id) => ({ ...at.get(id)!, ...sizes.get(id)! }))
    return {
      x: [Math.min(...boxes.map((b) => b.x)), Math.max(...boxes.map((b) => b.x + b.width))],
      y: [Math.min(...boxes.map((b) => b.y)), Math.max(...boxes.map((b) => b.y + b.height))],
    }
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
      // Worked out here, because the graph may not have moved its cards yet.
      const { x, y } = extent(graph.nodes.filter((n) => !aside?.(n)).map((n) => n.id), next)
      const bounds = { x: x[0], y: y[0], width: x[1] - x[0], height: y[1] - y[0] }
      const fit = getViewportForBounds(bounds, view.current.width, view.current.height, READABLE, 1.25, { left: '45px', right: '75px', y: '5%' })
      // Cards stay readable. What is too wide then starts at the left, where reading starts. What is too tall stays
      // centred, which keeps an unfolded claim beside the middle of its findings.
      if (bounds.width * fit.zoom > view.current.width - 120) fit.x = 45 - bounds.x * fit.zoom
      setViewport(fit)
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
      const span = (ids: string[]) => {
        const all = extent(ids, target)
        return { x: all.x.map((v) => v * zoom + x) as Range, y: all.y.map((v) => v * zoom + y) as Range }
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
  const onFocus = ({ target, currentTarget }: FocusEvent<HTMLDivElement>) => {
    if (!target.matches(':focus-visible') || !target.closest('.react-flow__node, .stance-badge')) return
    const control = target.getBoundingClientRect()
    const graph = currentTarget.getBoundingClientRect()
    const { x, y, zoom } = getViewport()
    const dx = control.left < graph.left + FOCUS_MARGIN || control.right > graph.right - FOCUS_MARGIN
      ? graph.left + graph.width / 2 - (control.left + control.width / 2) : 0
    const dy = control.top < graph.top + FOCUS_MARGIN || control.bottom > graph.bottom - FOCUS_MARGIN
      ? graph.top + graph.height / 2 - (control.top + control.height / 2) : 0
    if (dx || dy) void setViewport({ x: x + dx, y: y + dy, zoom })
  }
  return { place, placed, onNodesChange, onFocus }
}

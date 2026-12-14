import { useReactFlow, type Edge, type Node, type NodeChangeset } from '@xyflow/react'
import { useEffect, useState } from 'react'

type Layout<N> = (nodes: N[], edges: Edge[]) => Promise<Map<string, { x: number; y: number }>>

/** Measure the cards, lay them out, and fit the view. `graph` and `layout` must keep their identity between renders. */
export function useLayout<N extends Node>(graph: { nodes: N[]; edges: Edge[] }, layout: Layout<N>) {
  const [positions, setPositions] = useState(new Map<string, { x: number; y: number }>())
  const [sizes, setSizes] = useState(new Map<string, { width: number; height: number }>())
  const { fitView } = useReactFlow<N>()

  const onNodesChange = (changes: NodeChangeset<N>) => {
    const resized = graph.nodes.flatMap(({ id }) =>
      changes.getForNode(id).flatMap((c) => (c.type === 'dimensions' && c.dimensions ? [[id, c.dimensions] as const] : [])),
    )
    if (resized.length) setSizes((old) => new Map([...old, ...resized]))
  }

  // Card heights can change, so lay out again when any size does.
  useEffect(() => {
    if (!graph.nodes.every((n) => sizes.has(n.id))) return
    let current = true
    layout(graph.nodes.map((n) => ({ ...n, measured: sizes.get(n.id) })), graph.edges).then((next) => current && setPositions(next))
    return () => void (current = false)
  }, [graph, sizes, layout])

  // Re-fit when nodes come or go, but not when only their content changed.
  const shape = graph.nodes.map((n) => n.id).join('|')
  const ready = graph.nodes.every((n) => positions.has(n.id))
  useEffect(() => {
    if (ready) requestAnimationFrame(() => fitView({ padding: '5%' }))
  }, [ready, shape])

  const place = (n: N): N => ({ ...n, position: positions.get(n.id) ?? n.position, measured: sizes.get(n.id), className: ready ? '' : 'measuring' })
  return { place, onNodesChange }
}

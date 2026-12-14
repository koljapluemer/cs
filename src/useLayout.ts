import { useReactFlow, type Edge, type Node, type NodeChangeset } from '@xyflow/react'
import { useEffect, useState } from 'react'

type Layout<N> = (nodes: N[], edges: Edge[]) => Promise<Map<string, { x: number; y: number }>>

/** Measure the cards, lay them out, and fit the view. `graph` and `layout` must keep their identity between renders. */
export function useLayout<N extends Node>(graph: { nodes: N[]; edges: Edge[] }, layout: Layout<N>) {
  const [{ positions, shapeOf }, setLaidOut] = useState({ positions: new Map<string, { x: number; y: number }>(), shapeOf: '' })
  const [sizes, setSizes] = useState(new Map<string, { width: number; height: number }>())
  const { fitView } = useReactFlow<N>()

  const onNodesChange = (changes: NodeChangeset<N>) => {
    const resized = graph.nodes.flatMap(({ id }) =>
      changes.getForNode(id).flatMap((c) => (c.type === 'dimensions' && c.dimensions ? [[id, c.dimensions] as const] : [])),
    )
    if (resized.length) setSizes((old) => new Map([...old, ...resized]))
  }

  const shape = graph.nodes.map((n) => n.id).join('|')

  // Card heights can change, so lay out again when any size does.
  useEffect(() => {
    if (!graph.nodes.every((n) => sizes.has(n.id))) return
    let current = true
    layout(graph.nodes.map((n) => ({ ...n, measured: sizes.get(n.id) })), graph.edges).then((next) => current && setLaidOut({ positions: next, shapeOf: shape }))
    return () => void (current = false)
  }, [graph, sizes, layout])

  // Re-fit once nodes that came or went are laid out, but not when only their content changed.
  const ready = graph.nodes.every((n) => positions.has(n.id))
  useEffect(() => {
    if (shapeOf) requestAnimationFrame(() => fitView({ padding: '5%', maxZoom: 1.25 }))
  }, [shapeOf])

  const place = (n: N): N => ({ ...n, position: positions.get(n.id) ?? n.position, measured: sizes.get(n.id), className: ready ? '' : 'measuring' })
  return { place, onNodesChange }
}

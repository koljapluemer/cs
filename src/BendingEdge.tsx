// A line between two cards that can be in any position to each other.
import { BaseEdge, getBezierPath, Position, useInternalNode, type Edge, type EdgeProps } from '@xyflow/react'

/** Leaves each card on the side that faces the other. Between cards in one column, it bends through the gap beside them. */
export function BendingEdge({ source, target, data, markerEnd }: EdgeProps<Edge<{ side?: 'left' | 'right' }>>) {
  const [from, to] = [useInternalNode(source), useInternalNode(target)]
  if (!from || !to) return null
  const box = (n: typeof from) => {
    const { x, y } = n.internals.positionAbsolute
    const width = n.measured.width ?? 0
    return { left: x, right: x + width, middle: x + width / 2, y: y + (n.measured.height ?? 0) / 2 }
  }
  const [a, b] = [box(from), box(to)]
  if (a.left < b.right && b.left < a.right) {
    // The inner side faces the middle of the map. Broad questions, in the middle itself, use their right side.
    const side = data?.side ?? (a.middle > 1 ? 'left' : 'right')
    const bend = (side === 'left' ? Math.min(a.left, b.left) : Math.max(a.right, b.right)) + (side === 'left' ? -34 : 34)
    return <BaseEdge path={`M ${a[side]} ${a.y} C ${bend} ${a.y}, ${bend} ${b.y}, ${b[side]} ${b.y}`} markerEnd={markerEnd} />
  }
  const rightwards = a.middle < b.middle
  const [path] = getBezierPath({
    sourceX: rightwards ? a.right : a.left,
    sourceY: a.y,
    sourcePosition: rightwards ? Position.Right : Position.Left,
    targetX: rightwards ? b.left : b.right,
    targetY: b.y,
    targetPosition: rightwards ? Position.Left : Position.Right,
  })
  return <BaseEdge path={path} markerEnd={markerEnd} />
}

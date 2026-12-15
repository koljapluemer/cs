// A line between two cards that can be in any position to each other.
import { BaseEdge, getBezierPath, Position, useInternalNode, type Edge, type EdgeProps } from '@xyflow/react'

type Side = 'left' | 'right'

/**
 * Leaves each card on the side that faces the other. Between cards in one column, it bends through the gap beside them.
 * Gives the path and the point halfway along it.
 */
export function useBendingPath(source: string, target: string, side?: Side): [string, number, number] | undefined {
  const [from, to] = [useInternalNode(source), useInternalNode(target)]
  if (!from || !to) return undefined
  const box = (n: typeof from) => {
    const { x, y } = n.internals.positionAbsolute
    const width = n.measured.width ?? 0
    return { left: x, right: x + width, middle: x + width / 2, y: y + (n.measured.height ?? 0) / 2 }
  }
  const [a, b] = [box(from), box(to)]
  if (a.left < b.right && b.left < a.right) {
    // The inner side faces the middle of the map. Broad questions, in the middle itself, use their right side.
    const s = side ?? (a.middle > 1 ? 'left' : 'right')
    const bend = (s === 'left' ? Math.min(a.left, b.left) : Math.max(a.right, b.right)) + (s === 'left' ? -34 : 34)
    return [`M ${a[s]} ${a.y} C ${bend} ${a.y}, ${bend} ${b.y}, ${b[s]} ${b.y}`, (a[s] + b[s] + 6 * bend) / 8, (a.y + b.y) / 2]
  }
  const rightwards = a.middle < b.middle
  const [path, x, y] = getBezierPath({
    sourceX: rightwards ? a.right : a.left,
    sourceY: a.y,
    sourcePosition: rightwards ? Position.Right : Position.Left,
    targetX: rightwards ? b.left : b.right,
    targetY: b.y,
    targetPosition: rightwards ? Position.Left : Position.Right,
  })
  return [path, x, y]
}

export function BendingEdge({ source, target, data, markerEnd }: EdgeProps<Edge<{ side?: Side }>>) {
  const path = useBendingPath(source, target, data?.side)
  return path ? <BaseEdge path={path[0]} markerEnd={markerEnd} /> : null
}

/** From a card down its left margin to a note stacked under it. */
export function NoteEdge({ source, target }: EdgeProps) {
  const [from, to] = [useInternalNode(source), useInternalNode(target)]
  if (!from || !to) return null
  const a = from.internals.positionAbsolute
  const b = to.internals.positionAbsolute
  const x = a.x + 12
  const y = b.y + (to.measured.height ?? 0) / 2
  return <BaseEdge path={`M ${x} ${a.y + (from.measured.height ?? 0)} L ${x} ${y - 6} Q ${x} ${y} ${x + 6} ${y} L ${b.x} ${y}`} interactionWidth={0} />
}

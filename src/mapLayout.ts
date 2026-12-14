// The homepage map: broad questions down the middle, more specific ones branching out to both sides.
import type { Edge, Node } from '@xyflow/react'

const GAP = { column: 56, row: 14, tree: 56 }

export async function mapLayout(nodes: Node[], edges: Edge[]): Promise<Map<string, { x: number; y: number }>> {
  const size = new Map(nodes.map((n) => [n.id, { width: n.measured?.width ?? 250, height: n.measured?.height ?? 80 }]))
  const hasParent = new Set(edges.map((e) => e.target))
  const roots = nodes.filter((n) => !hasParent.has(n.id)).map((n) => n.id)

  // A question under several broader ones is placed under the first; the others are still connected by a line.
  const placed = new Set(roots)
  const children = new Map<string, string[]>()
  const depth = new Map<string, number>()
  const queue = [...roots]
  for (const id of queue) {
    const own = [...new Set(edges.filter((e) => e.source === id && !placed.has(e.target)).map((e) => e.target))]
    for (const child of own) {
      placed.add(child)
      depth.set(child, (depth.get(id) ?? 0) + 1)
      queue.push(child)
    }
    children.set(id, own)
  }

  const stack = (ids: string[]): number => ids.reduce((sum, id) => sum + heightOf(id), 0) + GAP.row * Math.max(0, ids.length - 1)
  const heightOf = (id: string): number => Math.max(size.get(id)!.height, stack(children.get(id)!))

  // Distance from the middle to the near edge of each column.
  const widest = (d: number) => Math.max(0, ...queue.filter((id) => (depth.get(id) ?? 0) === d).map((id) => size.get(id)!.width))
  const near = [0, widest(0) / 2 + GAP.column]
  for (let d = 1; d < queue.length; d++) near.push(near[d] + widest(d) + GAP.column)

  const positions = new Map<string, { x: number; y: number }>()
  const put = (ids: string[], middle: number, side: 1 | -1) => {
    let top = middle - stack(ids) / 2
    for (const id of ids) {
      const { width, height } = size.get(id)!
      const centre = top + heightOf(id) / 2
      const x = near[depth.get(id)!]
      positions.set(id, { x: side === 1 ? x : -x - width, y: centre - height / 2 })
      put(children.get(id)!, centre, side)
      top += heightOf(id) + GAP.row
    }
  }

  let top = 0
  for (const root of roots) {
    const [left, right]: string[][] = [[], []]
    for (const id of children.get(root)!.toSorted((a, b) => heightOf(b) - heightOf(a))) (stack(right) <= stack(left) ? right : left).push(id)
    const { width, height } = size.get(root)!
    const tall = Math.max(height, stack(left), stack(right))
    const middle = top + tall / 2
    positions.set(root, { x: -width / 2, y: middle - height / 2 })
    put(left, middle, -1)
    put(right, middle, 1)
    top += tall + GAP.tree
  }
  return positions
}

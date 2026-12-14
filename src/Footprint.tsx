// A paper's first page as a few pixels, for recognising the paper when it comes up again.
import { FOOTPRINT } from './model.ts'
import { ofType } from './store.ts'

const footprints = new Map(ofType('footprint').map((f) => [f.paper, f]))

/** Titles and figures are solid. Text fills every other row, so it looks like lines. */
export function Footprint({ paper }: { paper: string }) {
  const rows = footprints.get(paper)?.rows
  if (!rows) return null
  const on = rows.flatMap((row, y) => [...row].flatMap((cell, x) => (cell === '#' || (cell === '-' && y % 2 === 0) ? [`M${x} ${y}h1v1h-1z`] : [])))
  return <svg className="footprint" viewBox={`0 0 ${FOOTPRINT.columns} ${FOOTPRINT.rows}`} aria-hidden><path d={on.join('')} /></svg>
}

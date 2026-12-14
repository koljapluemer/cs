// List works that many of our papers cite, but that nobody has added yet.
//   npm run often-cited
import { NOT_REPORTED } from '../src/model.ts'
import { loadCurrent } from './load.ts'

const AT_LEAST = 5
const records = loadCurrent()
const ours = new Set(records.flatMap((r) => (r.type === 'paper' && r.doi !== NOT_REPORTED ? [r.doi.toLowerCase()] : [])))
const counts = new Map<string, number>()
for (const r of records) if (r.type === 'references') for (const work of r.cites) if (work.startsWith('10.') && !ours.has(work)) counts.set(work, (counts.get(work) ?? 0) + 1)

const often = [...counts].filter(([, n]) => n >= AT_LEAST).sort((a, b) => b[1] - a[1])
for (const [doi, n] of often) {
  const work = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`).then((r) => (r.ok ? r.json() : undefined)).catch(() => undefined)
  const { title, issued } = work?.message ?? {}
  console.log(`cited by ${n}: ${title?.[0] ?? 'title not found'} (${issued?.['date-parts']?.[0]?.[0] ?? 'year not found'})\n  https://doi.org/${doi}`)
}
console.log(`\n${often.length} work(s) cited by at least ${AT_LEAST} of our papers`)

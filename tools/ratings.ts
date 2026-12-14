import { rateClaim, ratingText } from '../src/rate.ts'
import { loadCurrent, newestId } from './load.ts'

const current = loadCurrent()
const graph = { records: new Map(current.map((r) => [r.id, r])), counts: () => true }
const selected = process.argv[2] && newestId(process.argv[2])
for (const claim of current) {
  if (claim.type !== 'claim' || (selected && claim.id !== selected)) continue
  const rating = rateClaim(claim.id, graph)
  console.log(`${claim.id} · ${claim.label}\n  ${ratingText(rating)}`)
  for (const limit of rating.limits) console.log(`  - ${limit}`)
  if (selected) for (const study of rating.studies) {
    const direction = study.for && study.against ? 'mixed' : study.for ? 'for' : study.against ? 'against' : 'inconclusive'
    console.log(`  ${study.study} · ${study.ignored ?? direction}${study.via ? ` via ${study.via}` : ''}`)
    for (const step of study.steps) console.log(`    - ${step}`)
  }
}

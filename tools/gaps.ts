import { isStance } from '../src/model.ts'
import { opposite, rateClaim } from '../src/rate.ts'
import { loadCurrent } from './load.ts'

const current = loadCurrent()
const graph = { records: new Map(current.map((r) => [r.id, r])), counts: () => true }
const settled = new Set(current.flatMap((r) => r.type === 'assertion' && r.predicate === 'settles' ? [r.object] : []))
const cutoff = new Date()
cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 2)

for (const r of current) {
  if (r.type === 'assertion' && r.predicate === 'open-check' && !settled.has(r.id)) console.log(`Open check · ${r.id} · ${r.label}`)
  if (r.type === 'assertion' && isStance(r.predicate) && r.predicate !== 'inconclusive-on' && !r.strength)
    console.log(`Missing strength · ${r.id}`)
  if (r.type !== 'claim') continue
  if (!r.origin) console.log(`Missing origin · ${r.id} · ${r.label}`)
  const rating = rateClaim(r.id, graph)
  const directions = rating.side ? [opposite(rating.side)] : ['for', 'against']
  for (const direction of directions) {
    const searches = current.filter((s) => s.type === 'search' && s.about === r.id && s.lookedFor === `evidence ${direction}`)
    if (!searches.length || searches.every((s) => new Date(s.at) < cutoff))
      console.log(`${searches.length ? 'Stale' : 'Missing'} search for evidence ${direction} · ${r.id} · ${r.label}`)
  }
}

// Free links whose wording keeps coming back may deserve a predicate of their own.
const wordings = new Map<string, number>()
for (const r of current) if (r.type === 'assertion' && r.predicate === 'relation' && r.label) {
  const wording = r.label.trim().toLowerCase()
  wordings.set(wording, (wordings.get(wording) ?? 0) + 1)
}
for (const [wording, uses] of wordings) if (uses > 1) console.log(`Free link used ${uses} times, add it to vocabulary.json? · "${wording}"`)

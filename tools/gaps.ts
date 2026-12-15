import { MAY_BE_LABELLED, isStance } from '../src/model.ts'
import { opposite, rateClaim } from '../src/rate.ts'
import { loadCurrent } from './load.ts'

const current = loadCurrent()
const graph = { records: new Map(current.map((r) => [r.id, r])), counts: () => true }
const settled = new Set(current.flatMap((r) => r.type === 'assertion' && r.predicate === 'settles' ? [r.object] : []))
const cutoff = new Date()
cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 2)

const CLAIM_CHECKS = ['clear', 'can-lose', 'fair']
const assertionsOn = (id: string) => current.filter((a) => a.type === 'assertion' && a.subject === id)
const checked = (id: string, check: string) => assertionsOn(id).some((a) => a.type === 'assertion' && a.predicate === 'check' && a.check === check)
const pooledPapers = new Set(current.flatMap((r) => r.type === 'assertion' && r.predicate === 'pools' ? [r.subject] : []))

for (const r of current) {
  if (r.type === 'assertion' && r.predicate === 'open-check' && !settled.has(r.id)) console.log(`Open check · ${r.id} · ${r.label}`)
  if (r.type === 'assertion' && MAY_BE_LABELLED.includes(r.predicate) && !r.label) console.log(`Missing label · ${r.id}`)
  // A non-significant result only opposes a claim if the study would probably have shown the effect.
  if (r.type === 'assertion' && r.predicate === 'opposes') {
    const finding = current.find((f) => f.id === r.subject)
    if (finding?.type === 'finding' && /\b(not|no|non-?)\s?significant/i.test(finding.result)) console.log(`Opposes, but not significant · ${r.id}`)
  }
  if (r.type === 'finding' && r.kind === 'pooled' && !pooledPapers.has(r.paper)) console.log(`Pooled, but which studies is not recorded · ${r.id}`)
  if (r.type === 'paper' && r.preregistered === true && !checked(r.id, 'preregistered')) console.log(`Preregistered, but not checked · ${r.id}`)
  if (r.type === 'claim') for (const check of CLAIM_CHECKS) if (!checked(r.id, check)) console.log(`Missing claim check ${check} · ${r.id}`)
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

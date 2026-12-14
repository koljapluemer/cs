// List the papers whose full text nobody has read, the ones most claims depend on first.
//   npm run wanted
import { existsSync } from 'node:fs'
import { latestAccess, NOT_REPORTED, readLevel } from '../src/model.ts'
import { loadCurrent } from './load.ts'

const records = loadCurrent()
const wanted = records.flatMap((paper) => {
  if (paper.type !== 'paper' || readLevel(paper, records) === 'full text') return []
  const findings = new Set(records.filter((r) => r.type === 'finding' && r.paper === paper.id).map((r) => r.id))
  const claims = new Set(records.flatMap((r) => (r.type === 'assertion' && findings.has(r.subject) && r.object?.startsWith('claim/') ? [r.object] : [])))
  return [{ paper, claims: claims.size }]
})
wanted.sort((a, b) => b.claims - a.claims)

for (const { paper, claims } of wanted) {
  const access = latestAccess(paper.id, records)
  // File names use the original ID, so they survive corrections to the record.
  const file = `inbox/${paper.id.slice('paper/'.length).replace(/-v\d+$/, '')}.pdf`
  console.log(`${paper.label}
  ${paper.doi === NOT_REPORTED ? (paper.url ?? 'no DOI') : `https://doi.org/${paper.doi}`}
  ${readLevel(paper, records)}; access: ${access?.status ?? 'not checked'}; claims that depend on it: ${claims}
  ${existsSync(file) ? `ready to read: ${file}` : `put it in ${file}`}
`)
}
console.log(`${wanted.length} paper(s) wanted`)

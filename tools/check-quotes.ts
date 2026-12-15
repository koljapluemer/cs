// Check that every quote from a source really occurs in its text.
//   node tools/check-quotes.ts paper/smith-2024 path/to/extracted-text.txt
// Leaves out superseded and retracted records. Ignores whitespace, hyphenation and typographic variants, which text extraction mangles.
import { readFileSync } from 'node:fs'
import { loadCurrent, newestId } from './load.ts'

const [source, textFile] = process.argv.slice(2)
if (!source || !textFile) {
  console.error('usage: node tools/check-quotes.ts SOURCE_ID TEXT_FILE')
  process.exit(2)
}
const normalize = (s: string) => s.normalize('NFKC').replace(/[−–—‐‑-]|\s/g, '').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').toLowerCase()
const text = normalize(readFileSync(textFile, 'utf8'))
const newestSource = newestId(source)
let checked = 0
let missing = 0
for (const r of loadCurrent()) {
  const origin = r.type === 'claim' && typeof r.origin === 'object' && 'source' in r.origin ? [r.origin] : []
  for (const e of [...(('evidence' in r && r.evidence) || []), ...origin]) {
    if (e.source !== newestSource) continue
    checked++
    // "…" marks an omission; each part must occur, in order.
    let from = 0
    for (const part of e.quote.split('…').map(normalize)) {
      const at = text.indexOf(part, from)
      if (at < 0) {
        missing++
        console.error(`${r.id}: not found: ${e.quote}`)
        break
      }
      from = at + part.length
    }
  }
}
console.log(`${source}: ${checked - missing} of ${checked} quotes found`)
process.exit(missing || !checked ? 1 : 0)

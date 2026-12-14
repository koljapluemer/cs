// Check that every quote from a source really occurs in its text.
//   node tools/check-quotes.ts paper/yip-2024 path/to/extracted-text.txt
// Ignores whitespace, hyphenation and typographic variants, which text extraction mangles.
import { globSync, readFileSync } from 'node:fs'

const [source, textFile] = process.argv.slice(2)
if (!source || !textFile) {
  console.error('usage: node tools/check-quotes.ts SOURCE_ID TEXT_FILE')
  process.exit(2)
}
const normalize = (s: string) => s.normalize('NFKC').replace(/[−–—‐‑-]|\s/g, '').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').toLowerCase()
const text = normalize(readFileSync(textFile, 'utf8'))
let checked = 0
let missing = 0
for (const file of globSync('data/**/*.json')) {
  for (const e of JSON.parse(readFileSync(file, 'utf8')).evidence ?? []) {
    if (e.source !== source) continue
    checked++
    // "…" marks an omission; each part must occur, in order.
    let from = 0
    for (const part of e.quote.split('…').map(normalize)) {
      const at = text.indexOf(part, from)
      if (at < 0) {
        missing++
        console.error(`${file}: not found: ${e.quote}`)
        break
      }
      from = at + part.length
    }
  }
}
console.log(`${source}: ${checked - missing} of ${checked} quotes found`)
process.exit(missing || !checked ? 1 : 0)

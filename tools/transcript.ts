// Turn a talk's caption file into plain text, so that quotes can be checked with check-quotes.ts.
//   node tools/transcript.ts inbox/ID.en.vtt > inbox/ID.txt
// Auto-generated captions repeat each line as it scrolls, so repeats are dropped. Timestamps go, because a quote
// can span two caption lines; find the time for a locator in the caption file itself.
import { readFileSync } from 'node:fs'

const [file] = process.argv.slice(2)
if (!file) {
  console.error('usage: node tools/transcript.ts CAPTIONS.vtt')
  process.exit(2)
}
const seen = new Set<string>()
const lines: string[] = []
for (const raw of readFileSync(file, 'utf8').split('\n')) {
  const line = raw.replace(/<[^>]+>/g, '').trim()
  if (!line || /^(WEBVTT|Kind:|Language:|NOTE)/.test(line) || line.includes('-->') || /^\d+$/.test(line) || seen.has(line)) continue
  seen.add(line)
  lines.push(line)
}
console.log(lines.join('\n'))

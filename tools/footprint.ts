// Turn a paper's first page into a footprint: 15 by 20 cells that show only its layout.
//   node tools/footprint.ts paper/smith-2024 file.pdf --by agent/claude-code--claude-opus-5-5 [--page 2] [--url https://...]
// Writes data/footprint/ID.json and prints the footprint. Needs pdftotext and pdftoppm (poppler).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { FOOTPRINT, parseRecord } from '../src/model.ts'
import { loadCurrent, newestId } from './load.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { by: { type: 'string' }, page: { type: 'string', default: '1' }, url: { type: 'string' } },
})
const [paper, pdf] = positionals
if (!paper || !pdf || !values.by) {
  console.error('usage: node tools/footprint.ts paper/ID file.pdf --by agent/ID [--page N] [--url URL]')
  process.exit(2)
}

type Box = { left: number; top: number; right: number; bottom: number }
const range = ['-f', values.page, '-l', values.page]

// Where the text lines are, in points. Their content is never used.
const layout = execFileSync('pdftotext', [...range, '-bbox-layout', pdf, '-'], { encoding: 'utf8', maxBuffer: 1e8 })
const [, width, height] = (layout.match(/<page width="([\d.]+)" height="([\d.]+)"/) ?? []).map((n) => Math.floor(Number(n)))
if (!width) throw new Error(`${pdf} has no page ${values.page}`)
const lines: Box[] = [...layout.matchAll(/<line xMin="([-\d.]+)" yMin="([-\d.]+)" xMax="([-\d.]+)" yMax="([-\d.]+)"/g)].map((m) => {
  const [left, top, right, bottom] = m.slice(1).map(Number)
  return { left, top, right, bottom }
})
const heights = lines.filter((l) => l.right - l.left > 80).map((l) => l.bottom - l.top).sort((a, b) => a - b)
if (!heights.length) throw new Error('No text found. If this is a scan, run ocrmypdf first.')
const body = heights[Math.floor(heights.length / 2)]

// One byte per point of the page.
const mask = () => new Uint8Array(width * height)
const fill = (m: Uint8Array, b: Box) => {
  for (let y = Math.max(0, Math.round(b.top)); y < Math.min(height, b.bottom); y++)
    for (let x = Math.max(0, Math.round(b.left)); x < Math.min(width, b.right); x++) m[y * width + x] = 1
}
const coverage = (m: Uint8Array, b: Box) => {
  const [left, top, right, bottom] = [b.left, b.top, b.right, b.bottom].map(Math.round)
  let sum = 0
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) sum += m[y * width + x]
  return sum / Math.max(1, (right - left) * (bottom - top))
}

const [text, solid, explained, ink] = [mask(), mask(), mask(), mask()]
for (const l of lines) {
  const size = l.bottom - l.top
  fill(explained, { left: l.left - 4, top: l.top - 4, right: l.right + 4, bottom: l.bottom + 4 })
  if (l.right - l.left < 2 * size || size > 45) continue // Watermarks, sideways stamps and stray characters
  if (size > body * 1.4 && l.top < height * 0.45) fill(solid, { ...l, top: l.top + size * 0.1, bottom: l.bottom - size * 0.1 })
  else fill(text, { ...l, top: l.top - body * 0.15, bottom: l.bottom + body * 0.15 })
}

// Ink that no text line explains is a figure, if there is enough of it in one place.
const pgm = execFileSync('pdftoppm', [...range, '-r', '72', '-gray', '-scale-to-x', String(width), '-scale-to-y', String(height), pdf], { maxBuffer: 1e8 })
const pixels = pgm.subarray(pgm.length - width * height)
for (let i = 0; i < ink.length; i++) ink[i] = pixels[i] < 215 && !explained[i] ? 1 : 0
const BLOCK = 12
for (let top = 0; top + BLOCK <= height; top += BLOCK)
  for (let left = 0; left + BLOCK <= width; left += BLOCK) {
    const block = { left, top, right: left + BLOCK, bottom: top + BLOCK }
    if (coverage(ink, block) > 0.35) fill(solid, block)
  }

// Margins say little, so the footprint covers only what's inside them.
const used: Box = { left: width, top: height, right: 0, bottom: 0 }
for (let i = 0; i < text.length; i++) {
  if (!text[i] && !solid[i]) continue
  const [x, y] = [i % width, Math.floor(i / width)]
  Object.assign(used, { left: Math.min(used.left, x), top: Math.min(used.top, y), right: Math.max(used.right, x + 1), bottom: Math.max(used.bottom, y + 1) })
}
const at = (from: number, to: number, part: number) => from + (to - from) * part
const rows = Array.from({ length: FOOTPRINT.rows }, (_, y) =>
  Array.from({ length: FOOTPRINT.columns }, (_, x) => {
    const cell = {
      left: at(used.left, used.right, x / FOOTPRINT.columns),
      right: at(used.left, used.right, (x + 1) / FOOTPRINT.columns),
      top: at(used.top, used.bottom, y / FOOTPRINT.rows),
      bottom: at(used.top, used.bottom, (y + 1) / FOOTPRINT.rows),
    }
    return coverage(solid, cell) > 0.43 ? '#' : coverage(text, cell) > 0.47 ? '-' : '.'
  }).join(''),
)

const id = newestId(paper)
const records = loadCurrent()
if (!records.some((r) => r.id === id && r.type === 'paper')) throw new Error(`${id} is not a paper`)
const previous = records.find((r) => r.type === 'footprint' && r.paper === id)
const base = `footprint/${id.slice('paper/'.length).replace(/-v\d+$/, '')}`
let name = base
for (let v = 2; existsSync(`data/${name}.json`); v++) name = `${base}-v${v}`
const record = {
  schema: 1,
  by: values.by,
  at: new Date().toISOString().replace(/\.\d+/, ''),
  ...(previous && { supersedes: previous.id }),
  paper: id,
  ...(values.url && { url: values.url }),
  page: Number(values.page),
  rows,
}
parseRecord(name, record)
mkdirSync('data/footprint', { recursive: true })
writeFileSync(`data/${name}.json`, JSON.stringify(record, null, 2) + '\n')
console.log(`data/${name}.json\n${rows.join('\n')}`)

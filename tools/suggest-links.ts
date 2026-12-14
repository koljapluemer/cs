// List similar questions that nobody has linked or ruled out, for a person or agent to judge.
// Runs on a local embedding model and never writes data.
//   npm run suggest-links -- [--count 15] [--model qwen3-embedding:0.6b]
import { parseArgs } from 'node:util'
import type { RecordOf } from '../src/model.ts'
import { loadCurrent } from './load.ts'

const { values: options } = parseArgs({
  options: { count: { type: 'string', default: '15' }, model: { type: 'string', default: 'qwen3-embedding:0.6b' } },
})
const count = Number(options.count)
if (!Number.isInteger(count) || count < 1) fail('--count must be a positive whole number')

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

const records = loadCurrent()
const questions = records.filter((r): r is RecordOf<'question'> => r.type === 'question')
const assertions = records.filter((r): r is RecordOf<'assertion'> => r.type === 'assertion')
const claims = new Map(records.flatMap((r) => (r.type === 'claim' ? [[r.id, r.label]] : [])))

const pairKey = (a: string, b: string) => [a, b].sort().join(' ')
const isQuestion = (id = '') => id.startsWith('question/')
// Any assertion between two questions is a decision, whatever it says.
const decided = new Set(assertions.flatMap((a) => (isQuestion(a.subject) && isQuestion(a.object) ? [pairKey(a.subject, a.object!)] : [])))

/** All broader questions, however far up. */
function broader(id: string, seen = new Set<string>()): Set<string> {
  for (const a of assertions) {
    if (a.predicate !== 'narrows-question' || a.subject !== id || seen.has(a.object!)) continue
    seen.add(a.object!)
    broader(a.object!, seen)
  }
  return seen
}
const ancestors = new Map(questions.map((q) => [q.id, broader(q.id)]))

const textOf = (q: RecordOf<'question'>) =>
  [q.label, q.note, ...assertions.filter((a) => a.predicate === 'addresses' && a.object === q.id).map((a) => claims.get(a.subject))].filter(Boolean).join('\n')

async function embed(input: string[]): Promise<number[][]> {
  const response = await fetch('http://localhost:11434/api/embed', { method: 'POST', body: JSON.stringify({ model: options.model, input }) }).catch(() =>
    fail('Ollama is not running. Start it with: ollama serve'),
  )
  if (!response.ok) fail(`Ollama: ${await response.text()}\nIf the model is missing: ollama pull ${options.model}`)
  return ((await response.json()) as { embeddings: number[][] }).embeddings
}

const dot = (a: number[], b: number[]) => a.reduce((sum, x, i) => sum + x * b[i], 0)
const similarity = (a: number[], b: number[]) => dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b))

const vectors = await embed(questions.map(textOf))
const open = questions.flatMap((a, i) =>
  questions.slice(i + 1).flatMap((b, j) => {
    if (decided.has(pairKey(a.id, b.id)) || ancestors.get(a.id)!.has(b.id) || ancestors.get(b.id)!.has(a.id)) return []
    return [{ a, b, score: similarity(vectors[i], vectors[i + 1 + j]) }]
  }),
)
open.sort((x, y) => y.score - x.score)

for (const { a, b, score } of open.slice(0, count)) {
  console.log(`${score.toFixed(2)}  ${a.label}\n      ${b.label}\n      ${a.id}  ${b.id}\n`)
}
console.log(`${Math.min(count, open.length)} of ${open.length} undecided pairs. Similar wording doesn't mean related: see "Linking questions" in AGENTS.md.`)

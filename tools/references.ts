// Import a paper's reference list, so that papers here can be linked to each other.
//   node tools/references.ts --by agent/claude-code--claude-opus-5-5 [paper/smith-2024 ...]
// Without paper IDs, it imports every paper that has no list yet. Writes data/references/ID.json.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { NOT_REPORTED, parseRecord, type RecordOf } from '../src/model.ts'
import { loadCurrent, newestId } from './load.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { by: { type: 'string' } } })
if (!values.by) {
  console.error('usage: node tools/references.ts --by agent/ID [paper/ID ...]')
  process.exit(2)
}

type CrossrefEntry = { DOI?: string; 'article-title'?: string; 'volume-title'?: string; unstructured?: string }

/** Undefined if the index doesn't know the work. Any other failure must not look like an empty list. */
async function fetchJson(url: string) {
  const response = await fetch(url)
  if (response.status === 404) return undefined
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return response.json() as Promise<any>
}

const records = loadCurrent()
const papers = records.filter((r): r is RecordOf<'paper'> => r.type === 'paper')
const listOf = (id: string) => records.find((r) => r.type === 'references' && r.paper === id)
const wanted = positionals.length ? positionals.map(newestId) : papers.filter((p) => !listOf(p.id)).map((p) => p.id)
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const validDoi = (doi: string) => /^10\.\S+$/.test(doi)

for (const id of wanted) {
  const paper = papers.find((p) => p.id === id)
  if (!paper) throw new Error(`${id} is not a paper`)
  if (paper.doi === NOT_REPORTED) {
    console.log(`${id}: skipped, no DOI`)
    continue
  }

  const entries: CrossrefEntry[] = (await fetchJson(`https://api.crossref.org/works/${encodeURIComponent(paper.doi)}`))?.message.reference ?? []
  const cites = new Set(entries.flatMap((e) => (e.DOI && validDoi(e.DOI) ? [e.DOI.toLowerCase()] : [])))
  // Entries without a DOI can still be one of our papers.
  for (const other of papers) {
    const title = plain(other.title)
    const named = entries.some((e) => !e.DOI && [e['article-title'], e['volume-title'], e.unstructured].some((t) => t && plain(t).includes(title)))
    if (other !== paper && named) cites.add(other.doi === NOT_REPORTED ? other.id.replace(/-v\d+$/, '') : other.doi.toLowerCase())
  }
  const sources = entries.length ? ['Crossref'] : []

  const works: string[] = (await fetchJson(`https://api.openalex.org/works/doi:${paper.doi}?select=referenced_works`))?.referenced_works ?? []
  const before = cites.size
  // OpenAlex sometimes mixes up works, and then lists far more than the publisher does.
  if (works.length && (!entries.length || works.length <= entries.length)) {
    for (let i = 0; i < works.length; i += 50) {
      const ids = works.slice(i, i + 50).map((w) => w.split('/').at(-1)).join('|')
      const { results } = await fetchJson(`https://api.openalex.org/works?filter=openalex:${ids}&select=doi&per-page=50`)
      for (const { doi } of results) if (doi) cites.add(doi.replace('https://doi.org/', '').toLowerCase())
    }
    if (cites.size > before) sources.push('OpenAlex')
  } else if (works.length) console.log(`${id}: ignored OpenAlex, which lists ${works.length} references instead of ${entries.length}`)
  if (!cites.size) {
    console.log(`${id}: no public reference list found`)
    continue
  }

  const previous = listOf(id)
  const base = `references/${id.slice('paper/'.length).replace(/-v\d+$/, '')}`
  let name = base
  for (let v = 2; existsSync(`data/${name}.json`); v++) name = `${base}-v${v}`
  const record = {
    schema: 1,
    by: values.by,
    at: new Date().toISOString().replace(/\.\d+/, ''),
    ...(previous && { supersedes: previous.id }),
    paper: id,
    sources,
    entries: entries.length || works.length,
    cites: [...cites].sort(),
  }
  parseRecord(name, record)
  mkdirSync('data/references', { recursive: true })
  writeFileSync(`data/${name}.json`, JSON.stringify(record, null, 2) + '\n')
  console.log(`data/${name}.json: ${cites.size} of ${record.entries} identified, from ${sources.join(' and ')}`)
}

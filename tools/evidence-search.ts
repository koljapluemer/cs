import { globSync, readFileSync } from 'node:fs'
import { loadCurrent } from './load.ts'

type Hit = { title: string; doi?: string; url?: string }
type Run = {
  question: string
  source: string
  query: string
  date: string
  total: number | 'not reported'
  hits: Hit[]
}

const titleKey = (title: string) => title.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
const doiKey = (doi?: string) => doi?.trim().toLowerCase().replace(/^https?:\/\/doi\.org\//, '')
const json = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8'))

async function capture(question: string, query: string): Promise<Run> {
  const run: Run = { question, query, source: 'Europe PMC', date: new Date().toISOString(), total: 0, hits: [] }
  let cursor = '*'
  do {
    const url = new URL('https://www.ebi.ac.uk/europepmc/webservices/rest/search')
    url.search = new URLSearchParams({ query, format: 'json', pageSize: '100', cursorMark: cursor }).toString()
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
    if (!response.ok) throw new Error(`Europe PMC returned HTTP ${response.status}`)
    const { hitCount, nextCursorMark, resultList } = await response.json() as {
      hitCount: number
      nextCursorMark?: string
      resultList: { result: (Hit & { id: string; source: string })[] }
    }
    run.total = hitCount
    for (const { id, source, title, doi } of resultList.result) {
      run.hits.push({ title, doi, url: `https://europepmc.org/article/${source}/${id}` })
    }
    if (!nextCursorMark || nextCursorMark === cursor) break
    cursor = nextCursorMark
  } while (run.hits.length < run.total)
  if (run.hits.length !== run.total || new Set(run.hits.map((hit) => hit.url)).size !== run.total) {
    throw new Error('Europe PMC result set changed during retrieval. Run the query again.')
  }
  return run
}

function queue(question: string) {
  const papers = loadCurrent().filter((record) => record.type === 'paper')
  const candidates: (Hit & { key: string; runs: string[]; paperMatches: string[] })[] = []
  for (const file of globSync('searches/*/*.json').sort()) {
    const run = json<Run>(file)
    if (run.question !== question) continue
    for (const hit of run.hits) {
      const doi = doiKey(hit.doi)
      const title = titleKey(hit.title)
      const key = doi ? `doi:${doi}` : hit.url ?? `title:${title}`
      const existing = candidates.find((candidate) => candidate.key === key)
      if (existing) {
        if (!existing.runs.includes(file)) existing.runs.push(file)
        continue
      }
      const exact = doi ? papers.filter((paper) => doiKey(paper.doi) === doi) : []
      const matches = exact.length ? exact : papers.filter((paper) => titleKey(paper.title) === title)
      candidates.push({ ...hit, key, runs: [file], paperMatches: matches.map((paper) => paper.id) })
    }
  }
  return candidates
}

const [mode, question, query] = process.argv.slice(2)
if (!question?.startsWith('question/') || !(mode === 'queue' && !query || mode === 'capture' && query)) {
  throw new Error('Usage: evidence-search.ts queue question/ID | capture question/ID "Europe PMC query"')
}
const result = mode === 'capture' ? await capture(question, query!) : queue(question)
console.log(JSON.stringify(result, null, 2))

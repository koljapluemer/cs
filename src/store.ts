import { authorsOf, currentRecords, latestAccess, newestVersion, NOT_REPORTED, parseRecord, readLevel, type AnyRecord, type RecordOf, type RecordType } from './model.ts'

const files = import.meta.glob('../data/**/*.json', { eager: true, import: 'default' })
const all = Object.entries(files).map(([path, json]) => parseRecord(path.replace('../data/', '').replace(/\.json$/, ''), json))

/** Links may hold the ID of a record that has been superseded since. */
export const newest = newestVersion(all)
export const records = new Map<string, AnyRecord>(currentRecords(all).map((r) => [r.id, r]))

export const ofType = <T extends RecordType>(type: T) => [...records.values()].filter((r) => r.type === type) as unknown as RecordOf<T>[]
export const get = <T extends RecordType>(type: T, id: string | undefined) => {
  const r = id ? records.get(id) : undefined
  return r?.type === type ? (r as unknown as RecordOf<T>) : undefined
}

export const assertions = ofType('assertion')
export const about = (id: string, ...predicates: string[]) => assertions.filter((a) => a.subject === id && (!predicates.length || predicates.includes(a.predicate)))

export const accessOf = (paperId: string) => latestAccess(paperId, records.values())
export const readOf = (paper: RecordOf<'paper'>) => readLevel(paper, records.values())

export function labelOf(id: string): string {
  const r = records.get(id)
  if (!r) return id
  if (r.type === 'assertion') return r.label ?? r.reason ?? r.predicate
  if (r.type === 'access' || r.type === 'reading' || r.type === 'footprint' || r.type === 'references') return `${r.type} of ${labelOf(r.paper)}`
  if (r.type === 'card') return r.short
  if (r.type === 'search') return `Search for ${r.lookedFor} about ${labelOf(r.about)}`
  return r.label
}

/** Where the publisher has a paper, if known. */
export const paperUrl = (p: RecordOf<'paper'>) => (p.doi === NOT_REPORTED ? p.url : `https://doi.org/${p.doi}`)

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

const lists = new Map(ofType('references').map((r) => [r.paper, r]))
export const referencesOf = (paperId: string) => lists.get(paperId)

const papers = ofType('paper')
const byWork = new Map(papers.flatMap((p) => [[p.id, p.id], ...(p.doi === NOT_REPORTED ? [] : [[p.doi.toLowerCase(), p.id]])] as [string, string][]))
/** Citations between papers we have. Public lists have gaps, so there may be more. */
export const citations = ofType('references').flatMap((r) =>
  [...new Set(r.cites.flatMap((work) => byWork.get(work) ?? []))].filter((cited) => cited !== r.paper).map((cited) => ({ citing: r.paper, cited })),
)

/** Other papers by at least one of the same people, with their names. */
export function sameAuthors(paperId: string): { paper: string; names: string[] }[] {
  const paper = get('paper', paperId)
  const people = (work: RecordOf<'paper'>) => authorsOf(work).flatMap((a) => a.person ?? [])
  const own = new Set(paper ? people(paper) : [])
  return papers.flatMap((p) => {
    const names = people(p).filter((person) => own.has(person)).map(labelOf)
    return p.id !== paperId && names.length ? [{ paper: p.id, names }] : []
  })
}

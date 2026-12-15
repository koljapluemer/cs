// The data model, shared by the validator and the site.
// A record's ID is its path under data/ without ".json", e.g. "paper/smith-2024".
import { z } from 'zod'
import vocabulary from '../vocabulary.json' with { type: 'json' }
import siteJson from '../site.json' with { type: 'json' }

// A fact needs no reason, e.g. who hosts a copy. Everything else is a judgment and says why.
type PredicateRule = { subject: string[]; object?: string[]; flag?: boolean; fact?: boolean; label: string }
export const predicates: Record<string, PredicateRule> = vocabulary.predicates
export const flags: Record<string, string> = vocabulary.flags

export const FINDING_KINDS = ['comparison', 'association', 'qualitative', 'pooled'] as const
export const STANCES = ['supports', 'opposes', 'inconclusive-on'] as const
export const isStance = (predicate: string) => STANCES.some((stance) => stance === predicate)
export const PAPER_LINKS = ['pools', 'replicates', 'responds-to', 'may-share-data-with']
type CheckWeight = 'none' | 'weak' | 'moderate' | 'strong' | 'disqualifying'
export type CheckRule = {
  question: string
  label: string
  problem: string
  on: string[]
  kinds?: string[]
  // Which forms of paper it applies to, when asked of the paper itself. Findings are always checked as results.
  forms?: string[]
  yes?: CheckWeight
  no?: CheckWeight
}
export const checks: Record<string, CheckRule> = vocabulary.checks as Record<string, CheckRule>

export const NOT_REPORTED = 'not reported'
const orNotReported = <T extends z.ZodType>(type: T) => z.union([type, z.literal(NOT_REPORTED)])

/** What site.json says about this graph's field: its wording, and the extra fields a finding has. */
export const site = z.strictObject({
  title: z.string().min(1),
  heading: z.string().min(1),
  topic: z.string().min(1),
  intro: z.string().min(1),
  description: z.string().min(1),
  url: z.union([z.url(), z.literal('')]),
  findingFields: z.array(z.strictObject({ key: z.string().regex(/^[a-z][a-zA-Z]*$/), label: z.string().min(1) })),
}).parse(siteJson)
// Read through findingField(), because the TypeScript type can't know which fields site.json names.
const findingFields = Object.fromEntries(site.findingFields.map(({ key }) => [key, orNotReported(z.string())])) as {}
const id = z.string().regex(/^[a-z-]+\/[a-z0-9.-]+$/)

/** What kind of work a paper record is. "paper" covers journal and conference papers. */
export const FORMS = ['paper', 'preprint', 'thesis', 'report', 'documentation', 'blog post', 'talk'] as const
export type Form = (typeof FORMS)[number]
/** Forms that report studies the way papers do, with a method, results and references. */
export const STUDY_FORMS: readonly Form[] = ['paper', 'preprint', 'thesis', 'report']
export const formOf = (paper: { form?: Form }): Form => paper.form ?? 'paper'
export const isStudyForm = (form: Form) => STUDY_FORMS.includes(form)

/** How the site names each form: what it is, how to open it, and what reading it means. */
export const FORM_WORDS: Record<Form, { kind: string; open: string; read: string }> = {
  paper: { kind: 'paper', open: 'Open the paper', read: 'Read' },
  preprint: { kind: 'preprint', open: 'Open the preprint', read: 'Read' },
  thesis: { kind: 'thesis', open: 'Open the thesis', read: 'Read' },
  report: { kind: 'report', open: 'Open the report', read: 'Read' },
  documentation: { kind: 'web page', open: 'Open the page', read: 'Read' },
  'blog post': { kind: 'blog post', open: 'Open the post', read: 'Read' },
  talk: { kind: 'talk', open: 'Open the talk', read: 'Watched' },
}

/** Access statuses that let anyone read the full text. */
export const FREE = ['open', 'free copy']

const evidence = z.strictObject({
  source: id,
  quote: z.string().min(10).max(700),
  locator: z.string().min(1),
})

export const FOOTPRINT = { columns: 15, rows: 20 }

// One line of a sketch, as an SVG path on a 100 by 100 square. Colour and thickness aren't the sketch's to choose.
// Absolute commands only, so that the bounds can be checked; no A, because perfect arcs look technical.
const line = z
  .string()
  .max(2000)
  .regex(/^M[\d.\s,MLCQST]+$/, 'use only absolute M, L, C, Q, S and T commands')
  .refine((d) => (d.match(/[\d.]+/g) ?? []).every((n) => Number(n) <= 100), 'stay within 0 to 100')

const base = {
  schema: z.literal(1),
  by: id,
  at: z.iso.datetime(),
  run: z.string().optional(),
  supersedes: id.optional(),
}
const entity = { ...base, label: z.string().min(1) }
// A person with their institution, or an organisation that is the author itself, such as a company.
const author = z.union([z.strictObject({ person: id, org: orNotReported(id) }), z.strictObject({ org: id })])
const authors = orNotReported(z.array(author).min(1))

export const recordTypes = {
  question: z.strictObject({ ...entity, note: z.string().optional() }),
  claim: z.strictObject({
    ...entity,
    note: z.string().optional(),
    origin: z.union([z.literal('worded by us'), evidence, evidence.omit({ source: true }).extend({ url: z.url() })]).optional(),
  }),
  search: z.strictObject({
    ...base,
    about: id,
    lookedFor: z.enum(['anything', 'evidence for', 'evidence against', 'unpublished']),
    where: z.array(z.string()).min(1),
    query: z.string(),
    repeatable: z.boolean(),
    results: orNotReported(z.int().nonnegative()),
    screened: z.int().nonnegative(),
    added: z.array(id),
    leftOut: z.array(z.strictObject({ work: z.string(), title: z.string(), reason: z.string() })),
    note: z.string().optional(),
  }),
  // How a question looks on the map: a short name, and a drawing of its topic if it can be drawn.
  card: z.strictObject({
    ...base,
    about: id,
    short: z.string().min(1).max(30),
    sketch: z.strictObject({ alt: z.string().min(1), lines: z.array(line).min(1).max(10) }).optional(),
  }),
  paper: z.strictObject({
    ...entity,
    title: z.string(),
    form: z.enum(FORMS).optional(),
    doi: orNotReported(z.string().startsWith('10.')),
    url: z.url().optional(),
    year: orNotReported(z.int()),
    venue: orNotReported(id),
    authors,
    funding: orNotReported(z.array(z.string())),
    preregistered: orNotReported(z.boolean()).optional(),
    // Only on papers from before "reading" records existed. Use readLevel().
    read: z.enum(['full text', 'abstract only', 'not read']).optional(),
    foundVia: z.string(),
  }),
  // What the public can get, as checked on the date in "at". The latest one counts.
  access: z
    .strictObject({
      ...base,
      paper: id,
      status: z.enum(['open', 'free copy', 'paywalled', 'not found']),
      abstract: z.enum(['public', 'none found']),
      url: z.url().optional(),
      note: z.string().optional(),
    })
    .refine((a) => a.url || !FREE.includes(a.status), 'a free paper needs the url where it can be read')
    .refine((a) => a.note || a.status !== 'not found', 'say in the note where you looked'),
  // What the author of this record read. A private copy changes this, but not the access.
  reading: z.strictObject({
    ...base,
    paper: id,
    level: z.enum(['full text', 'abstract']),
    copy: z.enum(['publisher', 'repository', 'author page', 'index', 'provided privately']),
    version: orNotReported(z.enum(['published', 'accepted manuscript', 'preprint', 'thesis chapter'])),
    url: z.url().optional(),
    note: z.string().optional(),
  }),
  // The layout of a paper's first page, made by tools/footprint.ts: "#" is a title or figure, "-" is text.
  footprint: z.strictObject({
    ...base,
    paper: id,
    url: z.url().optional(), // Where the PDF came from, unless it was provided privately
    page: z.int().positive(),
    rows: z.array(z.string().regex(/^[#.-]+$/).length(FOOTPRINT.columns)).length(FOOTPRINT.rows),
  }),
  // What a paper cites, made by tools/references.ts. Public lists have gaps, so a missing work may still be cited.
  references: z.strictObject({
    ...base,
    paper: id,
    sources: z.array(z.enum(['Crossref', 'OpenAlex'])).min(1),
    entries: z.int().positive(), // How long the paper's list is, including works that couldn't be identified
    cites: z.array(z.string().regex(/^(10\.\S+|paper\/[a-z0-9.-]+)$/)).min(1), // DOIs, or our ID for a paper without one
  }),
  finding: z.strictObject({
    ...entity,
    paper: id,
    // Studies sharing this key are not independent evidence.
    study: z.string(),
    readFrom: z.enum(['full text', 'abstract', 'another paper']),
    kind: z.enum(FINDING_KINDS).optional(),
    comparison: z.string().optional(),
    measure: z.string().optional(),
    n: orNotReported(z.int().positive()),
    design: orNotReported(z.string()),
    ...findingFields,
    result: z.string(),
    evidence: z.array(evidence).min(1),
  }),
  // No longer used, and all retracted. Only here because old records are never deleted and still have to parse.
  interpretation: z.strictObject({ ...entity, about: id, text: z.string(), reliesOn: z.array(id).min(1) }),
  person: z.strictObject(entity),
  org: z.strictObject(entity),
  venue: z.strictObject({ ...entity, publisher: orNotReported(id) }),
  // Software that measures the topic or implements an intervention. It has versions instead of a fixed text.
  software: z.strictObject({
    ...entity,
    name: z.string().min(1),
    url: z.url(),
    licence: orNotReported(z.string()),
    year: orNotReported(z.int()),
    authors,
    foundVia: z.string(),
    note: z.string().optional(),
  }),
  agent: z.strictObject({ ...entity, tool: z.string(), model: z.string() }),
  assertion: z.strictObject({
    ...base,
    predicate: z.string(),
    subject: id,
    object: id.optional(),
    flag: z.string().optional(),
    check: z.string().optional(),
    answer: z.enum(['yes', 'no', "can't tell"]).optional(),
    strength: z.enum(['weak', 'moderate', 'strong']).optional(),
    also: z.array(id).optional(),
    label: z.string().min(1).optional(),
    reason: z.string().optional(),
    confidence: z.number().min(0).max(1).optional(),
    evidence: z.array(evidence).optional(),
  }),
}

export type RecordType = keyof typeof recordTypes
export type RecordOf<T extends RecordType> = z.infer<(typeof recordTypes)[T]> & { id: string; type: T }
export type AnyRecord = { [T in RecordType]: RecordOf<T> }[RecordType]

export const typeOf = (recordId: string) => recordId.split('/')[0]

export function parseRecord(recordId: string, json: unknown): AnyRecord {
  const type = typeOf(recordId)
  if (!Object.hasOwn(recordTypes, type)) throw new Error(`unknown record type "${type}"`)
  id.parse(recordId)
  const parsed = recordTypes[type as RecordType].safeParse(json)
  if (!parsed.success) throw new Error(z.prettifyError(parsed.error))
  return { ...parsed.data, id: recordId, type } as AnyRecord
}

export type Author = { person?: string; org: string }
/** A paper's or software's authors, or none if they are unknown. An organisation can be an author by itself. */
/** A finding's value for one of the extra fields that site.json names. */
export const findingField = (finding: RecordOf<'finding'>, key: string) => (finding as unknown as Record<string, string | undefined>)[key] ?? NOT_REPORTED

export const authorsOf = (work: RecordOf<'paper'> | RecordOf<'software'>): Author[] => (work.authors === NOT_REPORTED ? [] : work.authors)

/** The most anyone has read of a paper. */
export function readLevel(paper: RecordOf<'paper'>, records: Iterable<AnyRecord>) {
  const levels = [...records].flatMap((r) => (r.type === 'reading' && r.paper === paper.id ? [r.level] : []))
  if (paper.read === 'full text' || levels.includes('full text')) return 'full text'
  return paper.read === 'abstract only' || levels.length ? 'abstract only' : 'not read'
}

/** The latest check of whether a paper is free to read. */
export function latestAccess(paperId: string, records: Iterable<AnyRecord>): RecordOf<'access'> | undefined {
  const checks = [...records].filter((r): r is RecordOf<'access'> => r.type === 'access' && r.paper === paperId)
  return checks.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0]
}

/** Every record ID a record points to. */
export function references(r: AnyRecord): string[] {
  const refs = [r.by, r.supersedes]
  if ('evidence' in r) refs.push(...(r.evidence ?? []).map((e) => e.source))
  if (r.type === 'assertion') refs.push(r.subject, r.object, ...(r.also ?? []))
  if (r.type === 'search') refs.push(r.about, ...r.added)
  if (r.type === 'claim' && r.origin && typeof r.origin !== 'string' && 'source' in r.origin) refs.push(r.origin.source)
  if (r.type === 'finding' || r.type === 'access' || r.type === 'reading' || r.type === 'footprint' || r.type === 'references') refs.push(r.paper)
  if (r.type === 'references') refs.push(...r.cites.filter((c) => c.startsWith('paper/')))
  if (r.type === 'venue' && r.publisher !== NOT_REPORTED) refs.push(r.publisher)
  if (r.type === 'card') refs.push(r.about)
  if (r.type === 'interpretation') refs.push(r.about, ...r.reliesOn)
  if (r.type === 'paper' && r.venue !== NOT_REPORTED) refs.push(r.venue)
  if (r.type === 'paper' || r.type === 'software') for (const a of authorsOf(r)) refs.push(a.person, a.org === NOT_REPORTED ? undefined : a.org)
  return refs.filter((x) => x !== undefined)
}

/** Predicates whose assertions carry their own label: an open check's question, or a free relation's wording. */
export const LABELLED = ['open-check', 'relation']
/** Notes that should have a label, so that their cards say what they are about. Older ones lack it, which `npm run gaps` lists. */
export const MAY_BE_LABELLED = ['caveat', 'possible-explanation']
const EVIDENCED = ['proposes', 'uses-software', 'relation']

/** Vocabulary problems that the per-record shape can't express. */
export function assertionProblems(a: RecordOf<'assertion'>): string[] {
  const rule = Object.hasOwn(predicates, a.predicate) ? predicates[a.predicate] : undefined
  if (!rule) return [`unknown predicate "${a.predicate}"`]
  const problems: string[] = []
  const allowed = (types: string[], ref: string) => types.includes('*') || types.includes(typeOf(ref))
  if (!allowed(rule.subject, a.subject)) problems.push(`"${a.predicate}" can't have subject ${a.subject}`)
  if (rule.object && !a.object) problems.push(`"${a.predicate}" needs an object`)
  if (!rule.object && a.object) problems.push(`"${a.predicate}" takes no object`)
  if (rule.object && a.object && !allowed(rule.object, a.object)) problems.push(`"${a.predicate}" can't have object ${a.object}`)
  if (rule.flag && !(a.flag && Object.hasOwn(flags, a.flag))) problems.push(`needs a flag from vocabulary.json, got "${a.flag}"`)
  if (!rule.flag && a.flag) problems.push(`"${a.predicate}" takes no flag`)
  if (a.strength && !isStance(a.predicate)) problems.push(`"${a.predicate}" takes no strength`)
  if (a.also && !['open-check', 'caveat'].includes(a.predicate)) problems.push(`"${a.predicate}" takes no also`)
  if (a.label && ![...LABELLED, ...MAY_BE_LABELLED].includes(a.predicate)) problems.push(`"${a.predicate}" takes no label`)
  if (LABELLED.includes(a.predicate) && !a.label) problems.push(`"${a.predicate}" needs a label`)
  if (EVIDENCED.includes(a.predicate) && !a.evidence?.length) problems.push(`${a.predicate} needs evidence`)
  if (a.predicate === 'check') {
    const check = a.check && Object.hasOwn(checks, a.check) ? checks[a.check] : undefined
    if (!check) problems.push('needs a check from vocabulary.json')
    else if (!allowed(check.on, a.subject)) problems.push(`${a.check} can't have subject ${a.subject}`)
    if (!a.answer) problems.push('a check needs an answer')
  } else if (a.check !== undefined || a.answer !== undefined) problems.push(`"${a.predicate}" takes no check or answer`)
  if (!rule.fact && !a.reason) problems.push(`"${a.predicate}" needs a reason`)
  return problems
}

/** A function from any record ID to the ID of its newest version. */
export function newestVersion(all: AnyRecord[]): (recordId: string) => string {
  const replacedBy = new Map<string, string>()
  for (const r of all) if (r.supersedes) replacedBy.set(r.supersedes, r.id)
  return (recordId) => {
    const seen = new Set<string>()
    while (replacedBy.has(recordId) && !seen.has(recordId)) {
      seen.add(recordId)
      recordId = replacedBy.get(recordId)!
    }
    return recordId
  }
}

/** Drop superseded and retracted records, and point references at the newest version. */
export function currentRecords(all: AnyRecord[]): AnyRecord[] {
  const newest = newestVersion(all)
  const sources = <T extends { source: string }>(items: T[]) => items.map((e) => ({ ...e, source: newest(e.source) }))
  // Whoever endorsed the old wording hasn't seen the new one, so an endorsement doesn't move to the newest version.
  const outdated = (r: AnyRecord) => r.type === 'assertion' && r.predicate === 'endorses' && newest(r.subject) !== r.subject
  const live = all.filter((r) => newest(r.id) === r.id && !outdated(r)).map((r): AnyRecord => {
    if (r.type === 'assertion') return { ...r, subject: newest(r.subject), object: r.object && newest(r.object), also: r.also?.map(newest), evidence: r.evidence && sources(r.evidence) }
    if (r.type === 'search') return { ...r, about: newest(r.about), added: r.added.map(newest) }
    if (r.type === 'claim' && r.origin && typeof r.origin !== 'string' && 'source' in r.origin)
      return { ...r, origin: { ...r.origin, source: newest(r.origin.source) } }
    if (r.type === 'finding') return { ...r, paper: newest(r.paper), evidence: sources(r.evidence) }
    if (r.type === 'access' || r.type === 'reading' || r.type === 'footprint') return { ...r, paper: newest(r.paper) }
    if (r.type === 'references') return { ...r, paper: newest(r.paper), cites: r.cites.map(newest) }
    if (r.type === 'card') return { ...r, about: newest(r.about) }
    if (r.type === 'interpretation') return { ...r, about: newest(r.about), reliesOn: r.reliesOn.map(newest) }
    if (r.type === 'venue') return { ...r, publisher: r.publisher === NOT_REPORTED ? r.publisher : newest(r.publisher) }
    const authors = (list: RecordOf<'paper'>['authors']) => list === NOT_REPORTED ? list
      : list.map((a) => 'person' in a ? { person: newest(a.person), org: a.org === NOT_REPORTED ? a.org : newest(a.org) } : { org: newest(a.org) })
    if (r.type === 'paper') return { ...r, venue: newest(r.venue), authors: authors(r.authors) }
    if (r.type === 'software') return { ...r, authors: authors(r.authors) }
    return r
  })
  // A retraction can itself be retracted, so only live retractions count.
  const retractions = live.filter((r) => r.type === 'assertion' && r.predicate === 'retracts') as RecordOf<'assertion'>[]
  const isRetracted = (recordId: string, depth = 0): boolean =>
    depth < 20 && retractions.some((r) => r.subject === recordId && !isRetracted(r.id, depth + 1))
  return live.filter((r) => !isRetracted(r.id))
}

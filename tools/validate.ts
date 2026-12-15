// Validate everything in data/.
//   node tools/validate.ts             records, references and vocabulary
//   node tools/validate.ts --staged    also check the staged data commit (used by the git hook)
//   node tools/validate.ts --history   also check every past commit that touched data/ (used by CI)
import { execFileSync } from 'node:child_process'
import { globSync, readFileSync } from 'node:fs'
import { assertionProblems, checks, currentRecords, formOf, isStance, parseRecord, references, typeOf, type AnyRecord, type RecordOf } from '../src/model.ts'

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' })
const problems: string[] = []
const records = new Map<string, AnyRecord>()
const staged = process.argv.includes('--staged')

const isData = (file: string) => file.startsWith('data/')
const idOf = (file: string) => file.slice('data/'.length).replace(/\.json$/, '')
const lines = (out: string) => out.split('\0').filter(Boolean)

// The hook must judge what is being committed, not what is in the working tree.
const files = staged ? lines(git('ls-files', '-z', '--', 'data')) : globSync('data/**/*', { withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`)
for (const file of files) {
  if (!file.endsWith('.json')) {
    problems.push(`${file}: only .json records belong in data/`)
    continue
  }
  try {
    records.set(idOf(file), parseRecord(idOf(file), JSON.parse(staged ? git('show', `:${file}`) : readFileSync(file, 'utf8'))))
  } catch (e) {
    problems.push(`${file}: ${(e as Error).message}`)
  }
}

for (const r of records.values()) {
  for (const ref of references(r)) if (!records.has(ref)) problems.push(`${r.id}: refers to ${ref}, which doesn't exist`)
  if (r.type === 'assertion') for (const p of assertionProblems(r)) problems.push(`${r.id}: ${p}`)
  if (r.type === 'assertion' && r.predicate === 'endorses' && records.get(r.subject)?.by === r.by) problems.push(`${r.id}: ${r.by} can't endorse its own assertion`)
  if (!['agent', 'person'].includes(r.by.split('/')[0])) problems.push(`${r.id}: "by" must be an agent or a person`)
  if (r.supersedes && r.supersedes.split('/')[0] !== r.type) problems.push(`${r.id}: can only supersede another ${r.type}`)
}

const current = currentRecords([...records.values()])
for (const r of current) if (r.type === 'interpretation') problems.push(`${r.id}: interpretations are no longer used; add findings, claims and links instead`)
const taken = new Map<string, string>()
const unique = (key: string, r: AnyRecord) => {
  if (taken.has(key)) problems.push(`${r.id}: duplicates ${taken.get(key)}; supersede that one`)
  taken.set(key, r.id)
}
for (const r of current) {
  if (r.type === 'search') {
    if (!['claim', 'question'].includes(typeOf(r.about))) problems.push(`${r.id}: a search must be about a claim or question`)
    if (r.added.some((id) => !['paper', 'software'].includes(typeOf(id)))) problems.push(`${r.id}: added must list papers or software`)
    if (typeof r.results === 'number' && r.screened > r.results) problems.push(`${r.id}: screened exceeds results`)
    if (r.added.length + r.leftOut.length > r.screened) problems.push(`${r.id}: added and leftOut exceed screened`)
  }
  if (r.type === 'claim' && r.origin && typeof r.origin !== 'string' && 'source' in r.origin && typeOf(r.origin.source) !== 'paper')
    problems.push(`${r.id}: the origin source must be a paper`)
  if (r.type === 'assertion') {
    if (r.predicate === 'check') {
      unique(`check ${r.subject} ${r.check} ${r.by}`, r)
      const subject = records.get(r.subject)
      const kinds = checks[r.check ?? '']?.kinds
      const forms = checks[r.check ?? '']?.forms
      if (subject?.type === 'paper' && forms && !forms.includes(formOf(subject)))
        problems.push(`${r.id}: ${r.check} doesn't apply to a ${formOf(subject)}`)
      if (subject?.type === 'finding' && kinds && !kinds.includes(subject.kind ?? 'comparison'))
        problems.push(`${r.id}: ${r.check} doesn't apply to ${subject.kind ?? 'comparison'} findings`)
    }
    if (isStance(r.predicate)) unique(`stance ${r.subject} ${r.object} ${r.by}`, r)
    if (r.predicate === 'settles' && records.get(r.object!)?.type === 'assertion' && !current.some((a) => a.id === r.object && a.type === 'assertion' && a.predicate === 'open-check'))
      problems.push(`${r.id}: settles must point to a live open check`)
  }
  if (r.type !== 'card' && r.type !== 'footprint' && r.type !== 'references') continue
  const [subject, expected] = r.type === 'card' ? [r.about, 'question'] : [r.paper, 'paper']
  if (!subject.startsWith(`${expected}/`)) problems.push(`${r.id}: a ${r.type} must be about a ${expected}`)
  unique(`${r.type} ${subject}`, r)
}

function leadsTo(links: RecordOf<'assertion'>[], from: string, to: string, seen = new Set([from])): boolean {
  return links.some((a) => a.subject === from && (a.object === to || (!seen.has(a.object!) && leadsTo(links, a.object!, to, seen.add(a.object!)))))
}
for (const predicate of ['narrows-question', 'narrows-claim']) {
  const links = current.filter((r): r is RecordOf<'assertion'> => r.type === 'assertion' && r.predicate === predicate)
  for (const a of links) if (leadsTo(links, a.subject, a.subject)) problems.push(`${a.id}: ${a.subject} ends up being more specific than itself`)
}

/** Records are never edited, and their "by" matches the git author. */
function checkCommit(name: string, author: string, changes: string[]) {
  for (let i = 0; i < changes.length; i += 2) {
    const [status, file] = [changes[i], changes[i + 1]]
    if (!isData(file)) problems.push(`${name}: mixes data/ with ${file}`)
    else if (status !== 'A') problems.push(`${name}: changes ${file}. Records are never edited or deleted; add one that supersedes or retracts it`)
    else {
      const r = records.get(idOf(file))
      if (!r) continue // Already reported above.
      const by = records.get(r.by)
      const expected = by?.type === 'agent' ? `${by.tool} (${by.model}) <${by.tool}@agents.invalid>` : undefined
      if (expected ? author !== expected : author.endsWith('@agents.invalid>')) problems.push(`${name}: ${r.id} is by ${r.by}, but the git author is ${author}`)
    }
  }
}

if (staged) {
  const author = git('var', 'GIT_AUTHOR_IDENT').replace(/ \d+ [+-]\d+\s*$/, '')
  checkCommit('this commit', author, lines(git('diff', '--cached', '--name-status', '--no-renames', '-z')))
}
if (process.argv.includes('--history')) {
  for (const hash of git('log', '--no-merges', '--format=%H', '--', 'data').split('\n').filter(Boolean)) {
    const author = git('show', '-s', '--format=%an <%ae>', hash).trim()
    checkCommit(hash.slice(0, 7), author, lines(git('diff-tree', '--root', '--no-commit-id', '-r', '--name-status', '--no-renames', '-z', hash)))
  }
}

if (problems.length) {
  console.error(problems.join('\n') + `\n\n${problems.length} problem(s) in data/`)
  process.exit(1)
}
console.log(`data/ is valid: ${records.size} records`)

// A lens is a list of rules that set evidence aside. It lives in the URL, so a view can be shared.
import { authorsOf, checks, FREE, NOT_REPORTED, type RecordOf } from './model.ts'
import { checkAnswer, type Graph } from './rate.ts'
import { about, accessOf, get, labelOf, newest, records } from './store.ts'

export type Field = 'paper' | 'person' | 'org' | 'venue' | 'publisher' | 'check' | 'read' | 'access' | 'by' | 'smaller-than' | 'older-than'
export type Rule = { field: Field; value: string }

export const sameTarget = (a: Rule, b: Rule) => a.field === b.field && a.value === b.value

const READ_LABELS: Record<string, string> = { 'abstract': 'read only as an abstract', 'another paper': 'known only through another paper' }

export function describe(rule: Rule): string {
  switch (rule.field) {
    case 'check': return checks[rule.value]?.problem ?? rule.value
    case 'read': return READ_LABELS[rule.value] ?? rule.value
    case 'access': return 'paper not free to read'
    case 'smaller-than': return `fewer than ${rule.value} people`
    case 'older-than': return `published before ${rule.value}`
    case 'by': return `judged or extracted by ${labelOf(rule.value)}`
    case 'publisher': return `published by ${labelOf(rule.value)}`
    default: return labelOf(rule.value)
  }
}

function matches(rule: Rule, finding: RecordOf<'finding'>, rules: Rule[] = []): boolean {
  const paper = get('paper', finding.paper)
  switch (rule.field) {
    case 'paper': return finding.paper === rule.value
    case 'person': return !!paper && authorsOf(paper).some((a) => a.person === rule.value)
    case 'org': return !!paper && authorsOf(paper).some((a) => a.org === rule.value)
    case 'venue': return paper?.venue === rule.value
    case 'publisher': return get('venue', paper?.venue)?.publisher === rule.value
    case 'read': return finding.readFrom === rule.value
    // Papers nobody has checked yet are not assumed to be closed.
    case 'access': {
      const access = accessOf(finding.paper)
      return !!access && !FREE.includes(access.status)
    }
    case 'by': return finding.by === rule.value
    // An unknown sample size is not evidence of a small one; "read only as an abstract" covers those.
    case 'smaller-than': return finding.n !== NOT_REPORTED && finding.n < Number(rule.value)
    case 'older-than': return !!paper && paper.year !== NOT_REPORTED && paper.year < Number(rule.value)
    case 'check': {
      const venue = get('venue', paper?.venue)
      const subjects = [finding.id, paper?.id, venue?.id, venue?.publisher]
      const own = about(finding.id, 'check').filter((a) => a.check === rule.value && !rulesAgainst(rules, a).length)
      if (own.length) return checkAnswer(own).answer === 'no'
      const check = checks[rule.value]
      if (check?.kinds && !check.kinds.includes(finding.kind ?? 'comparison')) return false
      return subjects.slice(1).some((s) => s && checkAnswer(about(s, 'check').filter((a) => a.check === rule.value && !rulesAgainst(rules, a).length)).answer === 'no')
    }
  }
}

/** The rules that set a finding or assertion aside. Empty means it counts. */
export const rulesAgainst = (lens: Rule[], r: RecordOf<'finding'> | RecordOf<'assertion'>) =>
  lens.filter((rule) => (r.type === 'finding' ? matches(rule, r, lens) : rule.field === 'by' && rule.value === r.by))

const distinct = (values: (string | undefined)[]) => [...new Set(values.filter((v) => v !== undefined && v !== NOT_REPORTED))] as string[]

/** Everything a question's findings could be devalued by. */
export function choices(findings: RecordOf<'finding'>[]): { group: string; field: Field; values: string[] }[] {
  const papers = distinct(findings.map((f) => f.paper)).map((id) => get('paper', id)!)
  const judgments = findings.flatMap((f) => about(f.id))
  const judges = distinct([
    ...findings.map((f) => f.by), ...judgments.map((a) => a.by),
    ...papers.flatMap((p) => about(p.id, 'check').map((a) => a.by)),
    ...judgments.flatMap((a) => a.object?.startsWith('claim/') ? about(a.object, 'check').map((c) => c.by) : []),
  ])
  const venues = distinct(papers.map((p) => p.venue))
  const found = (field: Field, values: string[]) => values.filter((value) => findings.some((f) => matches({ field, value }, f)))
  return [
    { group: 'How it was read', field: 'read', values: found('read', Object.keys(READ_LABELS)) },
    { group: 'Access', field: 'access', values: found('access', ['closed']) },
    { group: 'Sample size', field: 'smaller-than', values: found('smaller-than', ['20', '50', '100']) },
    { group: 'Check answered no', field: 'check', values: found('check', Object.keys(checks)) },
    { group: 'Paper', field: 'paper', values: papers.map((p) => p.id) },
    { group: 'Publisher', field: 'publisher', values: distinct(venues.map((v) => get('venue', v)?.publisher)) },
    { group: 'Venue', field: 'venue', values: venues },
    { group: 'Institution', field: 'org', values: distinct(papers.flatMap((p) => authorsOf(p).map((a) => a.org))) },
    { group: 'Author', field: 'person', values: distinct(papers.flatMap((p) => authorsOf(p).map((a) => a.person))) },
    { group: 'Who entered it', field: 'by', values: judges },
  ]
}

const FIELDS: Field[] = ['paper', 'person', 'org', 'venue', 'publisher', 'check', 'read', 'access', 'by', 'smaller-than', 'older-than']

export const encode = (r: Rule) => `${r.field}:${r.value}`
export function decode(entries: string[]): Rule[] {
  return entries.flatMap((entry) => {
    const [field, value] = entry.split(':')
    return FIELDS.includes(field as Field) && value ? [{ field: field as Field, value: newest(value) }] : []
  })
}


const graphs = new WeakMap<Rule[], Graph>()
export function ratingGraph(lens: Rule[]): Graph {
  const existing = graphs.get(lens)
  if (existing) return existing
  const graph: Graph = {
    records,
    counts: (r) => r.type === 'finding' || r.type === 'assertion' ? !rulesAgainst(lens, r).length : !lens.some((rule) => rule.field === 'by' && rule.value === r.by),
  }
  graphs.set(lens, graph)
  return graph
}

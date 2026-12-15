import { checks, formOf, isStance, type AnyRecord, type RecordOf } from './model.ts'

// These are our choices for how recorded judgments affect ratings.
const STRENGTH = { weak: 1, moderate: 2, strong: 4 }
const READING = { 'full text': 1, abstract: 0.7, 'another paper': 0.4 }
const YES = { none: 1, weak: 1.1, moderate: 1.25, strong: 1, disqualifying: 1 }
const NO = { none: 1, weak: 0.8, moderate: 0.6, strong: 0.35, disqualifying: 0 }
const UNCHECKED = 0.7
const NARROWER = 0.5
const CONFLICT = 1 / 3
const SETTLED = { probability: 0.9, studies: 3 }
const MOSTLY = { probability: 0.8, studies: 2 }
const AMOUNT = { little: 1, some: 4, much: 10 }
const PRIOR = 1

export const STATES = ["can't be rated", 'proposed, untested', 'untested', "couldn't tell", 'conflicting', 'leans', 'mostly', 'settled'] as const
export type State = typeof STATES[number]
type Side = 'for' | 'against'
type Assertion = RecordOf<'assertion'>
type Finding = RecordOf<'finding'>
export type StudyRating = { study: string; for: number; against: number; via?: string; ignored?: string; steps: string[]; papers: string[]; pooled: boolean }
export type Rating = {
  state: State
  side?: Side
  amount: 'none' | 'barely any' | 'little' | 'some' | 'much'
  for: number
  against: number
  studies: StudyRating[]
  limits: string[]
}
export type Graph = { records: ReadonlyMap<string, AnyRecord>; counts: (record: AnyRecord) => boolean }

export const probabilityFor = (rating: Pick<Rating, 'for' | 'against'>) =>
  (rating.for + PRIOR) / (rating.for + rating.against + 2 * PRIOR)

export const opposite = (side: Side) => side === 'for' ? 'against' : 'for'
export const weightOf = (study: StudyRating) => study.for + study.against
const graphAssertions = new WeakMap<Graph, Assertion[]>()
function assertionsIn(graph: Graph) {
  const known = graphAssertions.get(graph)
  if (known) return known
  const assertions = [...graph.records.values()].filter((r): r is Assertion => r.type === 'assertion' && graph.counts(r))
  graphAssertions.set(graph, assertions)
  return assertions
}

export function checkAnswer(judgments: Assertion[]) {
  const answers = new Set(judgments.map((a) => a.answer))
  return { answer: answers.size > 1 ? "can't tell" as const : judgments[0]?.answer, disagreement: answers.size > 1, judgments }
}

const comparisonKind = (finding: Finding) => finding.kind ?? 'comparison'
const appliesTo = (rule: typeof checks[string], kind: ReturnType<typeof comparisonKind>) =>
  !rule.kinds || rule.kinds.includes(kind)

export function recordChecks(record: AnyRecord, graph: Graph) {
  const own = assertionsIn(graph).filter((a) => a.subject === record.id && a.predicate === 'check')
  const kinds = record.type === 'paper' ? new Set([...graph.records.values()].flatMap((r) =>
    r.type === 'finding' && r.paper === record.id ? [comparisonKind(r)] : [],
  )) : undefined
  return Object.entries(checks).flatMap(([key, rule]) => {
    if (!rule.on.includes(record.type)) return []
    if (record.type === 'paper' && rule.forms && !rule.forms.includes(formOf(record))) return []
    const judgments = own.filter((a) => a.check === key)
    if (record.type === 'finding' && !appliesTo(rule, comparisonKind(record))) return []
    if (kinds && rule.kinds && !judgments.length && ![...kinds].some((kind) => appliesTo(rule, kind))) return []
    return [{ key, rule, ...checkAnswer(judgments) }]
  })
}

/** A finding's own judgment takes precedence over a paper-wide judgment on the same check. */
export function findingChecks(finding: Finding, graph: Graph) {
  const paper = graph.records.get(finding.paper)
  const own = new Map(recordChecks(finding, graph).map((check) => [check.key, check]))
  const inherited = new Map(paper ? recordChecks(paper, graph).map((check) => [check.key, check]) : [])
  return Object.keys(checks).flatMap((key) => {
    const check = own.get(key)
    const paperCheck = inherited.get(key)
    const effective = check?.answer ? check : paperCheck ?? check
    return effective && appliesTo(effective.rule, comparisonKind(finding)) ? [effective] : []
  })
}

export function isProblem(check: ReturnType<typeof recordChecks>[number]) {
  return check.answer === 'no' && Boolean(check.rule.no && check.rule.no !== 'none')
}

/** Connected papers may share participants even when there's no direct link between the two. */
export function sharedDataGroups(links: Assertion[]) {
  const parent = new Map<string, string>()
  const group = (id: string): string => {
    while (parent.has(id)) id = parent.get(id)!
    return id
  }
  for (const link of links) if (link.predicate === 'may-share-data-with' && link.object) {
    const first = group(link.subject)
    const second = group(link.object)
    if (first !== second) parent.set(second, first)
  }
  return group
}

/** Different study keys in the same paper can represent different participants. */
export function independentGroups<T extends { papers: string[] }>(studies: T[], links: Assertion[]): T[][] {
  const group = sharedDataGroups(links)
  const shared = (a: T, b: T) => a.papers.some((p) => b.papers.some((q) => p !== q && group(p) === group(q)))
  const components: T[][] = []
  for (const study of studies) {
    const joined = components.filter((c) => c.some((other) => shared(study, other)))
    for (const c of joined) components.splice(components.indexOf(c), 1)
    components.push([study, ...joined.flat()])
  }
  return components
}

function routesTo(claim: string, links: Assertion[]) {
  const routes = new Map([[claim, 0]])
  for (const [id, depth] of routes) {
    for (const a of links) if (a.predicate === 'narrows-claim' && a.object === id && !routes.has(a.subject)) routes.set(a.subject, depth + 1)
  }
  return routes
}

function weighFinding(finding: Finding, links: Assertion[], graph: Graph, limits: Set<string>) {
  const stances = new Set(links.map((a) => a.predicate))
  const stance = stances.size > 1 ? 'inconclusive-on' : links[0].predicate
  const steps = [finding.label]
  let quality = UNCHECKED
  let unchecked = 0
  for (const check of findingChecks(finding, graph)) {
    if (!check.answer) {
      unchecked++
      continue
    }
    const factor = check.answer === 'yes' ? YES[check.rule.yes ?? 'none'] : check.answer === 'no' ? NO[check.rule.no ?? 'none'] : 1
    quality *= factor
    steps.push(`${check.rule.label} · ${check.answer}${check.disagreement ? ' (judges disagree)' : ''}`)
    if (check.disagreement) limits.add('Judges disagree on a check.')
  }
  if (unchecked) {
    steps.push(`${unchecked} applicable checks unchecked`)
    limits.add('Some applicable checks are unchecked.')
  }
  if (stances.size > 1) {
    steps.push('Judges disagree about the direction. Counts as inconclusive.')
    limits.add('Judges disagree on the direction of a finding.')
  }
  let strength = 0
  if (stance !== 'inconclusive-on') {
    const strengths = links.map((a) => a.strength ?? 'weak')
    const weakest = strengths.reduce((a, b) => STRENGTH[a] <= STRENGTH[b] ? a : b)
    strength = STRENGTH[weakest]
    const missing = links.some((a) => !a.strength)
    if (missing) limits.add('Some links have no strength recorded and count as weak.')
    steps.push(`${weakest} fit${missing ? ' (strength missing on a link)' : ''}${new Set(strengths).size > 1 ? ' (the lower judgment counts)' : ''}`)
    if (new Set(strengths).size > 1) limits.add('Judges disagree on the strength of a link.')
  } else {
    steps.push('Inconclusive on the claim')
  }
  steps.push(`Read from ${finding.readFrom}`)
  if (finding.readFrom !== 'full text') limits.add('Some findings were extracted without the full text.')
  if (!quality) steps.push('Disqualified by a check')
  const weight = strength * Math.min(1, quality) * READING[finding.readFrom]
  return { for: stance === 'supports' ? weight : 0, against: stance === 'opposes' ? weight : 0, steps, disqualified: quality === 0 }
}

type StudyCandidate = StudyRating & { depth: number }

const ratings = new WeakMap<Graph, Map<string, Rating>>()
export function rateClaim(claimId: string, graph: Graph): Rating {
  const known = ratings.get(graph) ?? new Map<string, Rating>()
  const existing = known.get(claimId)
  if (existing) return existing
  const rating = calculateClaim(claimId, graph)
  known.set(claimId, rating)
  ratings.set(graph, known)
  return rating
}

function calculateClaim(claimId: string, graph: Graph): Rating {
  const links = assertionsIn(graph)
  const routes = routesTo(claimId, links)
  const allLinks = [...graph.records.values()].filter((r): r is Assertion => r.type === 'assertion' && isStance(r.predicate) && routes.has(r.object!))
  const limits = new Set<string>()
  const byStudy = new Map<string, Map<string, Map<string, Assertion[]>>>()
  for (const a of allLinks) {
    const finding = graph.records.get(a.subject)
    if (finding?.type !== 'finding') continue
    const key = `${finding.kind === 'pooled' ? 'pooled' : 'individual'}:${finding.study}`
    const claims = byStudy.get(key) ?? new Map<string, Map<string, Assertion[]>>()
    const findings = claims.get(a.object!) ?? new Map<string, Assertion[]>()
    findings.set(finding.id, [...(findings.get(finding.id) ?? []), a])
    claims.set(a.object!, findings)
    byStudy.set(key, claims)
  }

  const candidates: StudyCandidate[] = []
  for (const claims of byStudy.values()) {
    const options = [...claims].sort(([a], [b]) => routes.get(a)! - routes.get(b)!)
    let chosen = false
    for (const [via, findings] of options) {
      const first = graph.records.get(findings.keys().next().value!) as Finding
      const depth = routes.get(via)!
      const study: StudyCandidate = { study: first.study, pooled: first.kind === 'pooled', depth, via: depth ? via : undefined, for: 0, against: 0, papers: [], steps: [] }
      const papers = new Set<string>()
      const ownLimits = new Set<string>()
      let n = 0
      let eligible = false
      for (const [id, stances] of findings) {
        const finding = graph.records.get(id) as Finding
        const paper = graph.records.get(finding.paper)
        const counted = stances.filter(graph.counts)
        if (!counted.length || !graph.counts(finding) || (paper && !graph.counts(paper))) {
          study.steps.push(`${finding.label} · left out`)
          continue
        }
        papers.add(finding.paper)
        const contribution = weighFinding(finding, counted, graph, ownLimits)
        study.for += contribution.for
        study.against += contribution.against
        study.steps.push(...contribution.steps)
        eligible ||= !contribution.disqualified
        n++
      }
      study.papers = papers.size ? [...papers] : [...new Set([...findings.keys()].map((id) => (graph.records.get(id) as Finding).paper))]
      if (!n) study.ignored = 'Left out'
      else if (chosen) study.ignored = 'A more direct route already counts this study'
      else {
        chosen = eligible
        for (const limit of ownLimits) limits.add(limit)
        if (!eligible) study.ignored = 'Disqualified by a check'
      }
      if (n) {
        study.for *= NARROWER ** depth / n
        study.against *= NARROWER ** depth / n
      }
      if (n > 1) study.steps.push(`Averaged over ${n} findings from the study`)
      if (depth) study.steps.push(`Evidence from a narrower claim counts half at each of ${depth} step${depth === 1 ? '' : 's'}`)
      candidates.push(study)
    }
  }

  const activeIndividuals = candidates.filter((s) => !s.pooled && !s.ignored)
  const heaviest = (a: StudyCandidate, b: StudyCandidate) => weightOf(b) - weightOf(a) || a.depth - b.depth || a.study.localeCompare(b.study)
  for (const component of independentGroups(activeIndividuals, links)) {
    for (const s of component.sort(heaviest).slice(1)) s.ignored = 'May share data with a study that contributes more weight'
  }
  const pooled = candidates.filter((s) => s.pooled && !s.ignored).sort(heaviest)
  for (const s of pooled.slice(activeIndividuals.length ? 0 : 1))
    s.ignored = activeIndividuals.length ? 'Individual evidence counts on this claim' : 'Another pooled result contributes more weight'

  for (const study of candidates) if (study.ignored) study.for = study.against = 0
  const F = candidates.reduce((sum, s) => sum + s.for, 0)
  const A = candidates.reduce((sum, s) => sum + s.against, 0)
  const total = F + A
  const n = candidates.filter((s) => weightOf(s) > 0).length
  const amount = !total ? 'none' : total < AMOUNT.little ? 'barely any' : total < AMOUNT.some ? 'little' : total < AMOUNT.much ? 'some' : 'much'
  const side = F >= A ? 'for' : 'against'
  const p = probabilityFor({ for: F, against: A })
  const probability = side === 'for' ? p : 1 - p
  const searches = [...graph.records.values()].filter((r) => r.type === 'search' && r.about === claimId && r.lookedFor === `evidence ${opposite(side)}` && graph.counts(r))
  const claimChecks = links.filter((a) => a.subject === claimId && a.predicate === 'check')
  const no = (key: string) => checkAnswer(claimChecks.filter((a) => a.check === key)).answer === 'no'
  for (const key of ['clear', 'can-lose', 'fair']) {
    const result = checkAnswer(claimChecks.filter((a) => a.check === key))
    if (result.disagreement) limits.add(`Judges disagree on the claim check “${checks[key].label}”.`)
    if (result.answer === 'no') limits.add(checks[key].problem + '.')
  }

  let state: State
  if (no('clear') || no('can-lose')) state = "can't be rated"
  else if (!candidates.some((s) => s.ignored !== 'Left out')) state = links.some((a) => a.predicate === 'proposes' && a.object === claimId) ? 'proposed, untested' : 'untested'
  else if (!total) state = "couldn't tell"
  else if (Math.abs(F - A) / total < CONFLICT) state = 'conflicting'
  else if (probability >= SETTLED.probability && n >= SETTLED.studies && searches.some((r) => r.type === 'search' && r.repeatable)) state = 'settled'
  else if (probability >= MOSTLY.probability && n >= MOSTLY.studies && searches.length) state = 'mostly'
  else state = 'leans'

  if (state === 'leans' || state === 'mostly') {
    if (!searches.length) limits.add(`Nobody has recorded a search for evidence ${opposite(side)} the claim.`)
    else if (!searches.some((s) => s.type === 'search' && s.repeatable)) limits.add('No repeatable search for the opposite evidence.')
    if (n < MOSTLY.studies) limits.add('Fewer than two independent studies contribute weight.')
    else if (n < SETTLED.studies) limits.add('Fewer than three independent studies contribute weight.')
    if (probability < (state === 'leans' ? MOSTLY : SETTLED).probability) limits.add('The weight in one direction is below the next rating threshold.')
  }
  return { state, side: ['leans', 'mostly', 'settled'].includes(state) ? side : undefined, amount, for: F, against: A, studies: candidates, limits: [...limits] }
}

export function rateQuestion(claimIds: string[], graph: Graph): Record<State, number> {
  const counts = Object.fromEntries(STATES.map((state) => [state, 0])) as Record<State, number>
  for (const id of new Set(claimIds)) counts[rateClaim(id, graph).state]++
  return counts
}

export function ratingText(rating: Rating) {
  const studies = rating.studies.filter((s) => weightOf(s) > 0).length
  const state = rating.state[0].toUpperCase() + rating.state.slice(1)
  return `${state}${rating.side ? ` ${rating.side}` : ''} · ${rating.amount === 'none' ? 'no' : rating.amount} evidence, ${studies} ${studies === 1 ? 'study' : 'studies'}`
}

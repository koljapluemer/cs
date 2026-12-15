import assert from 'node:assert/strict'
import { test } from 'node:test'
import { site, type AnyRecord, type RecordOf } from './model.ts'
import { rateClaim, rateQuestion, recordChecks, weightOf } from './rate.ts'

const base = { schema: 1 as const, by: 'agent/test', at: '2026-12-14T00:00:00Z' }
type A = RecordOf<'assertion'>
const claim = 'claim/test'
const link = (predicate: string, subject: string, object?: string, extra?: Partial<A>): A =>
  ({ ...base, id: `assertion/${predicate}-${subject}-${object}`, type: 'assertion', predicate, subject, object, ...extra })
const finding = (name: string, study = name, paper = study, kind?: RecordOf<'finding'>['kind']): RecordOf<'finding'> =>
  ({ ...base, id: `finding/${name}`, type: 'finding', label: name, paper: `paper/${paper}`, study, kind, n: 100,
    readFrom: 'full text', design: 'not reported', ...Object.fromEntries(site.findingFields.map(({ key }) => [key, 'not reported'])), result: '', evidence: [] })
const evidence = (f: RecordOf<'finding'>, predicate = 'supports', target = claim) =>
  [f, link(predicate, f.id, target, { strength: 'strong' })] as const
const graph = (records: AnyRecord[], leftOut: string[] = []) =>
  ({ records: new Map(records.map((r) => [r.id, r])), counts: (r: AnyRecord) => !leftOut.includes(r.id) })
const search = (repeatable: boolean, lookedFor: RecordOf<'search'>['lookedFor'] = 'evidence against'): RecordOf<'search'> =>
  ({ ...base, id: 'search/test', type: 'search', about: claim, lookedFor, where: ['Index'], query: 'example',
    repeatable, results: 0, screened: 0, added: [], leftOut: [] })

test('separates untested, proposed, inconclusive and conflicting', () => {
  assert.equal(rateClaim(claim, graph([])).state, 'untested')
  assert.equal(rateClaim(claim, graph([link('proposes', 'paper/proposer', claim)])).state, 'proposed, untested')
  assert.equal(rateClaim(claim, graph([...evidence(finding('a'), 'inconclusive-on')])).state, "couldn't tell")
  const rating = rateClaim(claim, graph([...evidence(finding('a')), ...evidence(finding('b'), 'opposes')]))
  assert.equal(rating.state, 'conflicting')
  assert.equal(rating.amount, 'some')
})

test('a negative check weakens only the finding it applies to', () => {
  const a = finding('a')
  const b = finding('b')
  const own = [...evidence(a), ...evidence(b)]
  const before = rateClaim(claim, graph(own))
  const after = rateClaim(claim, graph([...own, link('check', a.id, undefined, { check: 'free-of-confounds', answer: 'no' })]))
  assert.equal(after.against, 0)
  assert.ok(after.for < before.for && after.for > 0)
  assert.equal(after.studies.find((s) => s.study === 'b')?.for, before.studies.find((s) => s.study === 'b')?.for)
})

test('two measures from the same study count once, including an inconclusive measure', () => {
  const rating = rateClaim(claim, graph([...evidence(finding('a', 'one')), ...evidence(finding('b', 'one'), 'inconclusive-on')]))
  assert.equal(rating.studies.length, 1)
  assert.equal(rating.for, 1.4)
})

test('shared papers and narrower routes count once, and pooled evidence is a fallback', () => {
  const a = finding('a')
  const b = finding('b')
  const pooled = finding('pool', 'pool', 'pool', 'pooled')
  const broad = 'claim/broad'
  const records = [
    ...evidence(a), ...evidence(a, 'opposes', broad), ...evidence(b),
    ...evidence(pooled, 'supports', broad),
    link('narrows-claim', claim, broad),
    link('may-share-data-with', a.paper, 'paper/intermediate'),
    link('may-share-data-with', 'paper/intermediate', b.paper),
  ]
  const rating = rateClaim(broad, graph(records))
  assert.equal(rating.against, 2.8)
  assert.equal(rating.for, 0)
  assert.equal(rating.studies.filter((s) => weightOf(s) > 0).length, 1)
  const narrower = rateClaim(broad, graph(records, [a.id]))
  assert.equal(narrower.for, 1.4)
  assert.equal(narrower.studies.find((s) => s.for)?.via, claim)
  assert.equal(rateClaim(broad, graph(records, [a.id, b.id])).for, 2.8)
})

test('strength and stance disagreement, scoped checks, and exclusions use current judgments', () => {
  const a = finding('a')
  const paper = { ...base, type: 'paper', id: a.paper, label: 'Paper' } as RecordOf<'paper'>
  const yes = link('check', paper.id, undefined, { check: 'free-of-confounds', answer: 'yes' })
  const no = link('check', a.id, undefined, { check: 'free-of-confounds', answer: 'no' })
  const weaker = link('supports', a.id, claim, { id: 'assertion/weaker', by: 'agent/other', strength: 'weak' })
  const against = link('opposes', a.id, claim, { by: 'agent/third', strength: 'strong' })
  const records = [...evidence(a), paper, yes, no, weaker, against]
  assert.equal(rateClaim(claim, graph(records)).state, "couldn't tell")
  assert.equal(rateClaim(claim, graph(records, [against.id])).for, 0.7 * 0.35)
  assert.equal(rateClaim(claim, graph(records, [against.id, no.id])).for, 0.7 * 1.25)
})

test('mostly and settled require multiple studies and a search for the opposite', () => {
  const records = Array.from({ length: 4 }, (_, n) => evidence(finding(String(n)))).flat()
  assert.equal(rateClaim(claim, graph([...records.slice(0, 2), search(true)])).state, 'leans')
  assert.equal(rateClaim(claim, graph(records)).state, 'leans')
  assert.equal(rateClaim(claim, graph([...records, search(true, 'anything')])).state, 'leans')
  assert.equal(rateClaim(claim, graph([...records, search(false)])).state, 'mostly')
  assert.equal(rateClaim(claim, graph([...records, search(true)])).state, 'settled')
  assert.equal(rateQuestion([claim, claim], graph(records)).leans, 1)
})

test('claim checks can block rating or add a wording notice without changing evidence', () => {
  const records = [...evidence(finding('a'))]
  const fair = link('check', claim, undefined, { check: 'fair', answer: 'no' })
  const clear = link('check', claim, undefined, { check: 'clear', answer: 'no' })
  const rating = rateClaim(claim, graph([...records, fair]))
  assert.equal(rating.state, 'leans')
  assert.ok(rating.limits.includes('Potentially misleading wording.'))
  assert.equal(rateClaim(claim, graph([...records, clear])).state, "can't be rated")
})

test('paper-only retraction excludes its findings from the weighted count', () => {
  const a = finding('a')
  const paper = { ...base, type: 'paper', id: a.paper, label: 'Paper' } as RecordOf<'paper'>
  const retracted = link('check', paper.id, undefined, { check: 'not-retracted', answer: 'no' })
  const rating = rateClaim(claim, graph([...evidence(a), paper, retracted]))
  assert.equal(rating.for, 0)
  assert.equal(rating.state, "couldn't tell")
  assert.equal(rating.studies[0].ignored, 'Disqualified by a check')
})

test('checks about how a study was run apply to papers, not to talks, but still to results reported in a talk', () => {
  const work = (form?: RecordOf<'paper'>['form']): RecordOf<'paper'> =>
    ({ ...base, id: `paper/${form ?? 'paper'}`, type: 'paper', label: 'p', title: 't', form, doi: 'not reported', year: 2024,
      venue: 'not reported', authors: 'not reported', funding: 'not reported', foundVia: '' })
  const keys = (r: AnyRecord, records: AnyRecord[] = []) => recordChecks(r, graph([r, ...records])).map((c) => c.key)
  assert.ok(keys(work()).includes('preregistered'))
  assert.ok(!keys(work('talk')).includes('preregistered'))
  assert.ok(keys(work('talk')).includes('no-stake'))
  const talk = work('talk')
  const result = finding('telemetry', 'telemetry', 'talk')
  assert.ok(keys(result, [talk]).includes('numbers-agree'))
})

import { Fragment } from 'react'
import { ratingGraph, type Rule } from './lens.ts'
import type { AnyRecord, RecordOf } from './model.ts'
import { isProblem, recordChecks } from './rate.ts'
import { labelOf } from './store.ts'

type Check = ReturnType<typeof recordChecks>[number]
const answerOf = (check: Check) => check.answer ?? 'unchecked'

function Mark({ check }: { check: Check }) {
  const title = [check.rule.question, answerOf(check), ...(check.disagreement ? ['Judges disagree'] : []), ...check.judgments.map((a) => a.reason)].join('\n')
  return (
    <svg className={`check-mark ${isProblem(check) ? 'problem' : ''}`} viewBox="0 0 12 12" role="img" aria-label={title}>
      <title>{title}</title>
      <circle cx="6" cy="6" r="4.25" fill={check.answer === 'yes' ? 'currentColor' : 'none'} />
      {check.answer === 'no' && <path d="M3 3l6 6M9 3L3 9" />}
      {check.answer === "can't tell" && <path d="M6 1.75a4.25 4.25 0 0 1 0 8.5z" fill="currentColor" stroke="none" />}
    </svg>
  )
}

export function CheckMarks({ record, lens }: { record: AnyRecord; lens: Rule[] }) {
  return <span className="check-marks" role="group" aria-label="Checks">{recordChecks(record, ratingGraph(lens)).map((check) => <Mark key={check.key} check={check} />)}</span>
}

export function Evidence({ items }: { items: RecordOf<'finding'>['evidence'] }) {
  return items.map((e, i) => <blockquote key={i}>{e.quote}<footer>{labelOf(e.source)}, {e.locator}</footer></blockquote>)
}

export function CheckDetails({ record, lens }: { record: AnyRecord; lens: Rule[] }) {
  const checks = recordChecks(record, ratingGraph(lens))
  if (!checks.length) return null
  const unchecked = checks.filter((check) => !check.answer)
  return (
    <section>
      <h3>Checks</h3>
      <CheckMarks record={record} lens={lens} />
      {checks.filter((check) => check.answer).map((check) => (
        <div key={check.key} className="check-detail">
          <b>{check.rule.question}</b>
          <div className="quiet">{answerOf(check)}{check.disagreement && ' · judges disagree'}</div>
          {check.judgments.map((a) => <Fragment key={a.id}>
            <p>{check.disagreement && <b>{a.answer} · </b>}{a.reason}</p>
            {a.evidence && <Evidence items={a.evidence} />}
            <p className="byline">Judged by {labelOf(a.by)}</p>
          </Fragment>)}
        </div>
      ))}
      {unchecked.length > 0 && <details><summary>{unchecked.length} unchecked</summary><ul>{unchecked.map((check) => <li key={check.key}>{check.rule.question}</li>)}</ul></details>}
    </section>
  )
}

// A claim's evidence at a glance: one dot per independent study, so thin evidence looks thin.
import { ChevronDown, Info } from 'lucide-react'
import { pooledOn, studiesOn, type Study } from './graph.ts'
import type { Rule } from './lens.ts'
import type { RecordOf } from './model.ts'
import { labelOf } from './store.ts'
import { Icon } from './icons.tsx'

const noLens: Rule[] = []
const LINKS = [['contradicts', 'Findings conflict'], ['possible-explanation', 'Possible explanations'], ['reported-in', 'Reported in'], ['published-in', 'Published in'], ['affiliation', 'An author’s institution'], ['written-by', 'Written by']]
const STANCE_LABELS: Record<string, string> = { supports: 'for', opposes: 'against', 'inconclusive-on': 'inconclusive', mixed: 'mixed' }

const tally = (studies: Study[]) =>
  Object.keys(STANCE_LABELS).flatMap((stance) => {
    const own = studies.filter((s) => s.stance === stance)
    return own.length ? [{ stance, total: own.length, counted: own.filter((s) => s.counted).length }] : []
  })

const describeStudy = (s: Study) =>
  [
    s.papers.map(labelOf).join('; '),
    STANCE_LABELS[s.stance],
    s.readInFull ? 'read in full' : 'not read in full',
    ...(s.flags ? [`${s.flags} weighted check${s.flags > 1 ? 's' : ''} answered no`] : []),
    ...(s.counted ? [] : ['left out']),
  ].join('\n')

type Look = Pick<Study, 'stance' | 'readInFull' | 'flags' | 'counted' | 'pooled'>

/** The same signs as the stance icons, drawn so that they can also be hollow and carry a flag. */
function Dot({ look: { stance, readInFull, flags, counted, pooled }, title }: { look: Look; title?: string }) {
  return (
    <svg viewBox="0 0 18 18" className={`dot ${stance} ${readInFull ? 'full' : ''} ${counted ? '' : 'off'}`} aria-hidden>
      {title && <title>{title}</title>}
      {pooled ? <rect className="ring" x="2.5" y="4.5" width="11" height="11" rx="1" /> : <circle className="ring" cx="8" cy="10" r="6.25" />}
      {stance === 'inconclusive-on' && readInFull && <circle className="core" cx="8" cy="10" r="3.5" />}
      {stance === 'mixed' && <path className="half" d="M8 3.75a6.25 6.25 0 0 1 0 12.5z" />}
      {(stance === 'supports' || stance === 'opposes') && <path className="sign" d={stance === 'supports' ? 'M5 10h6M8 7v6' : 'M5 10h6'} />}
      {flags > 0 && <path className="pennant" d="M11 0.75v8M11 0.75l6.25 2.75L11 6.25z" />}
    </svg>
  )
}

/** Pass `claim` where the claim's text isn't next to the dots, so that hovering tells what they are about. */
export function StudyDots({ studies, pooled = [], claim }: { studies: Study[]; pooled?: Study[]; claim?: string }) {
  if (!studies.length && !pooled.length) return <span className="quiet">No studies yet</span>
  const words = tally(studies).map((t) => `${t.counted} ${STANCE_LABELS[t.stance]}`).join(', ')
  return (
    <span className="dots" role="img" aria-label={`${claim ?? 'Studies'}: ${[words, pooled.length ? `${pooled.length} pooled results` : ''].filter(Boolean).join(', ')}`}>
      {!studies.length && <span className="quiet">Only pooled results</span>}
      {[...studies, ...pooled].map((s) => <Dot key={`${s.pooled}:${s.study}`} look={s} title={claim ? `${claim}\n\n${describeStudy(s)}` : describeStudy(s)} />)}
    </span>
  )
}

/** One group per claim, because "for" and "against" only mean something for a specific claim. */
export function ClaimDots({ claims }: { claims: RecordOf<'claim'>[] }) {
  const rows = claims.map((claim) => ({ claim, studies: studiesOn(claim.id, noLens) })).filter((r) => r.studies.length)
  return rows.length > 0 && <span className="claim-dots">{rows.map(({ claim, studies }) => <StudyDots key={claim.id} studies={studies} claim={claim.label} />)}</span>
}

/** The dots and what they add up to, where there is room for words. */
export function TallyLine({ claim, lens }: { claim: string; lens: Rule[] }) {
  const studies = studiesOn(claim, lens)
  return (
    <span className="tally">
      <StudyDots studies={studies} pooled={pooledOn(claim, lens)} />
      {tally(studies).map((t) => (
        <span key={t.stance} className={t.counted ? '' : 'off'}>
          {t.counted} {STANCE_LABELS[t.stance]}
          {t.counted < t.total && <small> (of {t.total})</small>}
        </span>
      ))}
    </span>
  )
}

const LEGEND: [Partial<Look>, string][] = [
  [{ stance: 'supports' }, 'for the claim'],
  [{ stance: 'opposes' }, 'against it'],
  [{ stance: 'inconclusive-on' }, 'inconclusive'],
  [{ stance: 'mixed' }, 'mixed results'],
  [{ readInFull: false }, 'hollow: we haven’t read it in full'],
  [{ flags: 1 }, 'a weighted check was answered no'],
  [{ pooled: true }, 'pooled result'],
]

export function Legend({ grouped = false }: { grouped?: boolean }) {
  return (
    <>
      <button className="btn btn-sm" popoverTarget="legend" style={{ anchorName: '--legend' }}><Info className="icon" aria-hidden /> Legend <ChevronDown className="icon" aria-hidden /></button>
      <div id="legend" popover="auto" className="menu-panel legend" style={{ positionAnchor: '--legend' }}>
        <p>Each circle is one study.</p>
        <ul>{LEGEND.map(([look, text]) => <li key={text}><Dot look={{ stance: 'supports', readInFull: true, flags: 0, counted: true, ...look }} /> {text}</li>)}</ul>
        <p className="quiet">Unchecked items have no pennant.{grouped && ' Each group of dots is about one claim; hover to see which. The broadest questions only show a count.'}</p>
        {!grouped && <>
          <p>Icons on the lines say how cards are linked.</p>
          <ul>{LINKS.map(([icon, text]) => <li key={icon}><Icon of={icon} /> {text}</li>)}</ul>
        </>}
        {!grouped && <p className="quiet">Point at a paper to see its links to the others. Arrows lead to the papers it cites. Public reference lists have gaps, so there may be more.</p>}
        {grouped && <p className="quiet">Bigger cards have more studies, counting those under more specific questions. More studies doesn’t mean a clearer answer.</p>}
      </div>
    </>
  )
}

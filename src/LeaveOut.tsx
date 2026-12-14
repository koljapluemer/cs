import { Check, ChevronDown, Search, X } from 'lucide-react'
import { useState } from 'react'
import { Icon } from './icons.tsx'
import { choices, describe, encode, type Rule } from './lens.ts'
import type { RecordOf } from './model.ts'

type Props = { findings: RecordOf<'finding'>[]; lens: Rule[]; toggle: (rule: Rule) => void; clear: () => void }

/** Pick what to leave out, and see what is left out now. */
export function LeaveOut({ findings, lens, toggle, clear }: Props) {
  const [query, setQuery] = useState('')
  const active = new Set(lens.map(encode))
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const groups = choices(findings)
    .map((c) => ({
      ...c,
      rules: c.values
        .map((value) => ({ field: c.field, value }))
        .filter((rule) => words.every((w) => `${c.group} ${describe(rule)}`.toLowerCase().includes(w))),
    }))
    .filter((g) => g.rules.length)

  return (
    <>
      <button className="btn btn-sm" popoverTarget="leave-out" style={{ anchorName: '--leave-out' }}>
        <Icon of="left-out" /> Leave out <ChevronDown className="icon" aria-hidden />
      </button>
      <div id="leave-out" popover="auto" className="menu-panel" style={{ positionAnchor: '--leave-out' }} onToggle={(e) => e.newState === 'closed' && setQuery('')}>
        <label className="input input-sm w-full">
          <Search className="icon" aria-hidden />
          <input type="search" placeholder="Search papers, authors, red flags…" aria-label="Search what to leave out" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="leave-out-choices">
          {groups.map((g) => (
            <section key={g.field} aria-label={g.group}>
              <h3>{g.group}</h3>
              {g.rules.map((rule) => {
                const on = active.has(encode(rule))
                return (
                  <button key={encode(rule)} aria-pressed={on} onClick={() => toggle(rule)}>
                    <span>{describe(rule)}</span>
                    {on && <Check className="icon" aria-hidden />}
                  </button>
                )
              })}
            </section>
          ))}
          {!groups.length && <p className="quiet">Nothing matches “{query}”.</p>}
        </div>
      </div>
      {lens.map((rule) => (
        <button key={encode(rule)} className="btn btn-sm btn-soft" onClick={() => toggle(rule)} title="Count this again">
          <Icon of="left-out" /> <span className="truncate">{describe(rule)}</span> <X className="icon" aria-hidden />
        </button>
      ))}
      {lens.length > 1 && <button className="btn btn-sm btn-ghost" onClick={clear}>Count everything</button>}
    </>
  )
}

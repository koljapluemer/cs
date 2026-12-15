// Everything that can be clicked on a card: a row of buttons on its top edge and pills on its right. The card itself does nothing.
import { useViewportStore } from '@xyflow/react'
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Icon } from './icons.tsx'

export type Action = { label: string; icon: LucideIcon; pressed?: boolean; external?: boolean } & ({ href: string } | { onClick: (button: HTMLElement) => void })

/** Shown while the card is hovered, tapped or focused. */
export function ActionRow({ actions }: { actions: Action[] }) {
  return (
    <div className="action-row nodrag nopan">
      {actions.map((a) => {
        const Glyph = a.icon
        const common = { title: a.label, 'aria-label': a.label, children: <Glyph className="icon" aria-hidden /> }
        return 'href' in a
          ? <a key={a.label} href={a.href} {...(a.external ? { target: '_blank', rel: 'noreferrer' } : {})} {...common} />
          : <button key={a.label} aria-pressed={a.pressed} onClick={(e) => a.onClick(e.currentTarget)} {...common} />
      })}
    </div>
  )
}

export type Pill = { key: string; open: boolean; count: number; label: string; toggle: () => void; icon?: string }

/** Unfold more of the graph, where the lines to it start. */
export function Pills({ pills, className = '' }: { pills: Pill[]; className?: string }) {
  return pills.length > 0 && (
    <div className={`pills ${className} nodrag nopan`}>
      {pills.map((p) => {
        const label = `${p.open ? 'Hide' : 'Show'} ${p.label}`
        return (
          <button key={p.key} className={p.icon} aria-expanded={p.open} aria-label={label} title={label} onClick={p.toggle}>
            {p.icon && <Icon of={p.icon} />}
            {p.open ? <ChevronLeft className="icon" aria-hidden /> : <>{p.count || null}<ChevronRight className="icon" aria-hidden /></>}
          </button>
        )
      })}
    </div>
  )
}

/** Tells the style sheet how far the graph is zoomed, so that buttons can stay readable. Goes inside the graph. */
export function ZoomForStyles() {
  const zoom = useViewportStore((s) => s.transform[2])
  const marker = useRef<HTMLSpanElement>(null)
  useEffect(() => marker.current?.closest<HTMLElement>('.react-flow')?.style.setProperty('--zoom', String(zoom)), [zoom])
  return <span ref={marker} hidden />
}

/** Cards only take focus on touch screens, where a tap has to stand in for hovering. */
export const TOUCH = matchMedia('(hover: none)').matches

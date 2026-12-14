// Details of one record, beside its card. The graph stays visible and usable.
import { useInternalNode, useViewportStore } from '@xyflow/react'
import { ArrowLeft, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

const GAP = 12

/** `anchor` is the card it belongs to. Without one, it goes to the corner. Give it a key per record, so that it starts at the top. */
export function DetailsPopup({ anchor, back, close, children }: { anchor?: string; back?: () => void; close: () => void; children: ReactNode }) {
  const node = useInternalNode(anchor ?? '')
  const [x, y, zoom] = useViewportStore((s) => s.transform)
  const width = useViewportStore((s) => s.width)
  const height = useViewportStore((s) => s.height)
  const popup = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })

  useLayoutEffect(() => {
    const measure = () => popup.current && setSize({ width: popup.current.offsetWidth, height: popup.current.offsetHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(popup.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => popup.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    // Escape closes an open menu first.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector(':popover-open') && close()
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  const card = node && {
    left: node.internals.positionAbsolute.x * zoom + x,
    right: (node.internals.positionAbsolute.x + (node.measured.width ?? 0)) * zoom + x,
    top: node.internals.positionAbsolute.y * zoom + y,
  }
  const within = (value: number, max: number) => Math.max(GAP, Math.min(value, max - GAP))
  const right = card ? card.right + GAP : width
  const left = card ? card.left - GAP - size.width : 0
  const fits = right + size.width + GAP <= width
  const beside = fits || width - right > left + size.width ? right : left
  const place = { left: within(beside, width - size.width), top: within(card?.top ?? GAP, height - size.height) }

  return (
    <div ref={popup} className="details" role="dialog" aria-label="Details" tabIndex={-1} style={place}>
      <div className="details-bar">
        {back && <button className="btn btn-sm btn-ghost" onClick={back}><ArrowLeft className="icon" aria-hidden /> Back</button>}
        <button className="btn btn-sm btn-ghost btn-square ml-auto" aria-label="Close" title="Close" onClick={close}><X className="icon" aria-hidden /></button>
      </div>
      <div className="details-text">{children}</div>
    </div>
  )
}

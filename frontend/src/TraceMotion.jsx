import { CornerDownLeft, Send } from 'lucide-react'
import { useCallback, useRef } from 'react'

export function useTraceMotion() {
  const map = useRef(null)
  const packet = useRef(null)

  const move = useCallback(async (from, to, returning) => {
    const root = map.current
    const token = packet.current
    if (!root?.getClientRects().length || !token || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const start = root.querySelector(`[data-anchor="${from}"]`)
    const end = root.querySelector(`[data-anchor="${to}"]`)
    if (!start || !end) return
    const origin = root.getBoundingClientRect()
    const a = start.getBoundingClientRect()
    const b = end.getBoundingClientRect()
    const x1 = a.left + a.width / 2 - origin.left
    const y1 = a.top + a.height / 2 - origin.top
    const x2 = b.left + b.width / 2 - origin.left
    const y2 = b.top + b.height / 2 - origin.top
    const mid = (y1 + y2) / 2
    const point = (x, y) => `translate(${x}px, ${y}px) translate(-50%, -50%)`
    token.dataset.returning = String(returning)
    end.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
    const animation = token.animate([
      { transform: point(x1, y1), opacity: .92, offset: 0 },
      { transform: point(x1, mid), opacity: 1, offset: .34 },
      { transform: point(x2, mid), opacity: 1, offset: .66 },
      { transform: point(x2, y2), opacity: .92, offset: .92 },
      { transform: point(x2, y2), opacity: 0, offset: 1 },
    ], { duration: 235, easing: 'ease-out' })
    await animation.finished.catch(() => {})
  }, [])

  return { map, packet, move }
}

export function TracePacket({ packet }) {
  return <span className="trace-packet" ref={packet} aria-hidden="true">
    <Send className="packet-query" size={14} />
    <CornerDownLeft className="packet-response" size={15} />
  </span>
}

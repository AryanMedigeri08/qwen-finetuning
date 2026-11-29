import { Check, CircleAlert } from 'lucide-react'
import { formatTime } from './flowModel'

export function Timing({ phase, now }) {
  if (phase.status === 'idle') return <span className="stage-time idle" aria-label="Waiting">—</span>
  const live = phase.status === 'running'
  const elapsed = (phase.ms ?? 0) + (live ? Math.max(0, now - phase.startedAt) : 0)
  const Icon = phase.status === 'failed' ? CircleAlert : Check
  return <span className={`stage-time ${phase.status}`}>
    {live ? <span className="pulse-dot" /> : <Icon size={12} aria-hidden="true" />}
    {formatTime(elapsed)}
  </span>
}

export function Stage({ id, icon: Icon, title, detail, phase, now, children }) {
  return <div className={`stage-card ${phase.status}`}>
    <span className={`stage-icon ${id}`} data-anchor={id}><Icon size={17} aria-hidden="true" /></span>
    <div className="stage-copy">
      <h3>{title}</h3>
      <p>{detail}</p>
      {children}
    </div>
    <Timing phase={phase} now={now} />
  </div>
}

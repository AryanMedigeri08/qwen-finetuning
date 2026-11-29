import { Orbit } from 'lucide-react'
import { formatTime } from './flowModel'
import { Timing } from './Stage'

const purposes = { classify: 'Intent classification', draft: 'Policy draft generation' }

export function QwenOrb({ phase, now, demo, run }) {
  const current = phase.entries.at(-1)
  const activity = current ? purposes[current.purpose] : demo ? 'Offline demo runtime' : 'Qwen2.5-1.5B · QLoRA'
  return <section className={`qwen-card ${phase.status}`} aria-label="Fine-tuned Qwen model">
    <div className="orb-field">
      <div className="orb-halo" aria-hidden="true" />
      <span className="qwen-orb" data-anchor="qwen"><Orbit size={26} strokeWidth={1.5} aria-hidden="true" /></span>
    </div>
    <div className="qwen-copy">
      <h3>Fine-tuned Qwen</h3>
      <p>{activity}</p>
      {!current && run?.status === 'done' && <span className="model-note">Skipped</span>}
      {phase.entries.length > 1 && <ul className="model-calls">
        {phase.entries.map((entry) => <li key={entry.key}>{purposes[entry.purpose]} · {formatTime(entry.ms)}</li>)}
      </ul>}
    </div>
    <Timing phase={phase} now={now} />
  </section>
}

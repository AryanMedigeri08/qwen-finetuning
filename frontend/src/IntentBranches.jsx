import { BookOpen, ChevronDown, CornerDownRight, Wrench } from 'lucide-react'
import { readable, summarize } from './flowModel'
import { Timing } from './Stage'

const paths = [
  { id: 'knowledge', label: 'Knowledge', icon: BookOpen, detail: 'Store policy' },
  { id: 'action', label: 'Action', icon: Wrench, detail: 'Account tools' },
  { id: 'end', label: 'Direct', icon: CornerDownRight, detail: 'Clarify or reply' },
]

export function IntentBranches({ intents, run, stages, now }) {
  const selected = run?.branch
  const intentName = readable(run?.intent)
  const groups = Map.groupBy(intents, (intent) => intent.category)
  return <section className="branch-section" aria-label="Intent branches">
    <div className="branch-heading">
      <span>Intent branches</span>
      {intentName && <strong>{intentName}</strong>}
    </div>
    <div className="branches">
      {paths.map(({ id, icon: Icon, label, detail }) => {
        const phase = summarize(stages, id)
        return <div key={id} className={`route-card ${selected === id ? 'selected' : ''} ${phase.status}`}
          aria-current={selected === id ? 'step' : undefined}>
          <span className={`route-icon ${id}`} data-anchor={id}><Icon size={15} aria-hidden="true" /></span>
          <h3>{label}</h3>
          <p>{detail}</p>
          {phase.status !== 'idle' && <Timing phase={phase} now={now} />}
        </div>
      })}
    </div>
    <details className="intent-catalog">
      <summary><ChevronDown size={13} aria-hidden="true" /> All supported intents <span>{intents.length}</span></summary>
      <div className="intent-groups">
        {[...groups].map(([category, entries]) => <div key={category}>
          <h4>{readable(category)}</h4>
          <ul>
            {entries.map((intent) => <li key={intent.id} className={intent.id === run?.intent ? 'selected-intent' : ''}>
              {readable(intent.id)} <small>{readable(intent.branch)}</small>
            </li>)}
          </ul>
        </div>)}
      </div>
    </details>
  </section>
}

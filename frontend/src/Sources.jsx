import { BookOpenText, ChevronDown } from 'lucide-react'

export function Sources({ citations }) {
  if (!citations?.length) return null
  return <div className="sources">
    {citations.map(({ id, title, text }) => <details key={id} className="citation">
      <summary><BookOpenText size={14} aria-hidden="true" />{title}<ChevronDown size={14} aria-hidden="true" /></summary>
      <p>{text}</p>
      <small>{id}</small>
    </details>)}
  </div>
}

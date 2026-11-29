import { Activity, CircleAlert, RotateCcw, Sparkles, UserRound } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Sources } from './Sources'

export function Messages({ conversation, onTrace }) {
  const latest = useRef(null)
  const count = conversation.messages.length
  const { active, confirmation, error } = conversation
  useEffect(() => {
    latest.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [count, active, confirmation, error])

  return <div className="messages">
    <div role="log" aria-label="Conversation" aria-live="polite">
      {conversation.messages.map(({ role, id, text, citations }) => {
        const assistant = role === 'assistant'
        const Icon = assistant ? Sparkles : UserRound
        return <article className={`message ${role}`} key={`${id}-${role}`}>
          <span className="message-avatar"><Icon size={17} aria-hidden="true" /></span>
          <div className="message-content">
            <h2>{assistant ? 'Sahayak Assistant' : 'You'}</h2>
            <div className="message-bubble">{text}</div>
            <Sources citations={citations} />
            {assistant && <button type="button" className="message-trace" disabled={active} onClick={() => onTrace(id)}>
              <Activity size={14} aria-hidden="true" /> View trace
            </button>}
          </div>
        </article>
      })}
    </div>
    {active && <div className="working" role="status"><span /><span /><span /> Sahayak is working on your request</div>}
    {confirmation && !active && <div className="confirmation">
      {confirmation.address && <p>New shipping address: {confirmation.address}</p>}
      <div>
        <button type="button" className="solid-button" onClick={() => conversation.send('yes')}>Confirm action</button>
        <button type="button" className="quiet-button" onClick={() => conversation.send('no')}>Decline</button>
      </div>
    </div>}
    {error && <div className="message-error" role="alert">
      <CircleAlert size={17} /> <span>{error.message}</span>
      {error.replayable && <button type="button" className="quiet-button" onClick={conversation.retry}><RotateCcw size={14} /> Retry connection</button>}
    </div>}
    <div ref={latest} />
  </div>
}

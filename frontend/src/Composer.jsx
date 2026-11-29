import { LockKeyhole, MessageSquareText, Send } from 'lucide-react'
import { useState } from 'react'

const MAX_QUERY = 2000

export function Composer({ onSend, busy, ready }) {
  const [value, setValue] = useState('')

  function submit(event) {
    event?.preventDefault()
    if (busy || !ready || !value.trim()) return
    onSend(value)
    setValue('')
  }

  return <div className="composer-area">
    <form className="composer" onSubmit={submit}>
      <label className="sr-only" htmlFor="support-query">Your message</label>
      <MessageSquareText size={20} className="composer-icon" aria-hidden="true" />
      <textarea id="support-query" rows={2} value={value} maxLength={MAX_QUERY} disabled={!ready}
        onChange={(event) => setValue(event.target.value)} placeholder="Ask about an order or store policy…"
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event)
        }} />
      <button type="submit" className="send-button" aria-label="Send message" disabled={!ready || busy || !value.trim()}>
        <Send size={18} aria-hidden="true" />
      </button>
    </form>
    <div className="composer-footnote">
      <span><LockKeyhole size={13} aria-hidden="true" /> Demo accounts and transactions are fictional.</span>
      <span>{value.length > 1750 ? `${value.length} / ${MAX_QUERY}` : 'Enter to send · Shift+Enter for a new line'}</span>
    </div>
  </div>
}

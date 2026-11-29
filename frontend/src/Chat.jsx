import { PanelLeftOpen, Plus } from 'lucide-react'
import { Composer } from './Composer'
import { Messages } from './Messages'
import { Welcome } from './Welcome'

export function Chat({ open, onOpen, onTrace, conversation, ready, connectionError, customer }) {
  const { messages, active, send, reset } = conversation
  return <main className="chat-main" aria-label="Support chat">
    <div className="chat-toolbar">
      <div className="chat-location">
        <button type="button" className="icon-button open-flow" aria-expanded={open} aria-controls="orchestration"
          aria-label={open ? 'Hide orchestration' : 'Show orchestration'} onClick={onOpen}>
          <PanelLeftOpen size={19} aria-hidden="true" />
        </button>
        <span>Support chat</span>
      </div>
      <button type="button" className="quiet-button new-chat" onClick={reset} disabled={active || !messages.length}>
        <Plus size={16} aria-hidden="true" /> New chat
      </button>
    </div>
    <div className="chat-scroll">
      <div className="chat-width">
        {connectionError && <p className="connection-error" role="alert">{connectionError}</p>}
        {messages.length ? <Messages conversation={conversation} onTrace={onTrace} />
          : <Welcome onPrompt={send} disabled={!ready || active} customer={customer} />}
      </div>
    </div>
    <div className="chat-width"><Composer key={customer} onSend={send} busy={active} ready={ready} /></div>
  </main>
}

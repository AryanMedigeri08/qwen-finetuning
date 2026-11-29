import { useState } from 'react'
import { About } from './About'
import { Chat } from './Chat'
import { Experiments } from './Experiments'
import { Orchestration } from './Orchestration'
import { Records } from './Records'
import { useTraceMotion } from './TraceMotion'
import { WorkspaceHeader } from './WorkspaceHeader'
import { useApiData } from './useApiData'
import { useConversation } from './useConversation'

export function App() {
  const { data: bootstrap, error, retry } = useApiData('/api/bootstrap')
  const [page, setPage] = useState('chat')
  const [customer, setCustomer] = useState(null)
  const [chatEpoch, setChatEpoch] = useState(0)
  const [traceOpen, setTraceOpen] = useState(() => matchMedia('(min-width: 961px)').matches)
  const [selectedTrace, setSelectedTrace] = useState(null)
  const motion = useTraceMotion()
  const account = customer ?? bootstrap?.customers[0]?.id
  const conversation = useConversation(account, motion.move)

  function reset() {
    conversation.reset()
    setSelectedTrace(null)
    setChatEpoch((epoch) => epoch + 1)
  }

  function send(query) {
    setSelectedTrace(null)
    return conversation.send(query)
  }

  return <div className="app">
    <WorkspaceHeader page={page} onPage={setPage} mode={bootstrap?.mode} customers={bootstrap?.customers ?? []}
      customer={account} busy={conversation.active} onCustomer={(value) => { reset(); setCustomer(value) }} />
    <div className="chat-layout" hidden={page !== 'chat'}>
      <Orchestration open={traceOpen} setOpen={setTraceOpen} runs={conversation.runs} selected={selectedTrace}
        onSelect={setSelectedTrace} intents={bootstrap?.intents ?? []} mode={bootstrap?.mode} motion={motion} />
      <Chat key={chatEpoch} open={traceOpen} onOpen={() => setTraceOpen(!traceOpen)} ready={!!account}
        connectionError={error && <>{error} <button type="button" className="quiet-button" onClick={retry}>Reconnect</button></>}
        conversation={{ ...conversation, reset, send }} customer={account}
        onTrace={(id) => { setTraceOpen(true); setSelectedTrace(conversation.active ? null : id) }} />
    </div>
    {page === 'records' && <Records customer={account} />}
    {page === 'experiments' && <Experiments />}
    {page === 'about' && <About />}
  </div>
}

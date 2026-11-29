import { useEffect, useRef, useState } from 'react'
import { openTurn } from './api'
import { NEW_RUN, anchorFor, traceEvent } from './flowModel'

const blank = () => ({ messages: [], runs: [], active: false, confirmation: null, error: null })

export function useConversation(customer, move) {
  const [chat, setChat] = useState(blank)
  const session = useRef(null)
  const request = useRef(null)
  const failed = useRef(null)

  function reset() {
    request.current?.abort()
    request.current = null
    session.current = null
    failed.current = null
    setChat(blank())
  }

  useEffect(() => () => request.current?.abort(), [])

  async function send(query, retry = false) {
    query = query.trim()
    if (!customer || !query || request.current) return
    const controller = new AbortController()
    request.current = controller
    const sendAt = performance.now()
    session.current ??= crypto.randomUUID()
    const id = retry ? failed.current.id : crypto.randomUUID()
    let run = { ...NEW_RUN, id, query }
    let position = 'query'
    let serverFailed = false
    failed.current = null
    setChat((current) => ({
      ...current,
      active: true,
      confirmation: null,
      error: null,
      messages: retry ? current.messages : [...current.messages, { role: 'user', id, text: query }],
      runs: [...current.runs.filter((entry) => entry.id !== id), run],
    }))

    function update(event, receivedAt) {
      run = traceEvent(run, event, receivedAt)
      if (controller.signal.aborted) return
      setChat((current) => ({ ...current, runs: current.runs.map((entry) => entry.id === id ? run : entry) }))
    }

    async function travel(target, response = false) {
      if (target && target !== position && !controller.signal.aborted) {
        const previous = position
        position = target
        await move(previous, target, response)
      }
    }

    // Read ahead so animation never adds to the observed arrival time of backend events.
    async function collect(inbox) {
      try {
        for await (const event of await openTurn({ session: session.current, turn: id, customer, query }, controller.signal)) {
          inbox.add({ event, receivedAt: performance.now() })
        }
      } catch (error) {
        inbox.error = error
      } finally {
        inbox.add(null)
      }
    }

    const queue = []
    let wake
    const inbox = { add(item) { queue.push(item); wake?.() } }
    void collect(inbox)
    try {
      while (!controller.signal.aborted) {
        if (!queue.length) await new Promise((resolve) => { wake = resolve })
        const item = queue.shift()
        if (!item) break
        const { event, receivedAt } = item
        if (event.type === 'accepted') {
          update({ type: 'stage_started', stage: 'query', key: 'query' }, sendAt)
          update({ type: 'stage_finished', stage: 'query', key: 'query', ms: receivedAt - sendAt })
        }
        if (event.type === 'heartbeat') continue
        if (event.type === 'stage_started') {
          await travel(anchorFor(event.stage), ['verifier', 'escalate', 'delivery'].includes(event.stage))
        }
        if (event.type === 'stage_finished' && event.stage === 'qwen' && event.purpose === 'classify') {
          update(event, receivedAt)
          await travel('router')
          continue
        }
        if (event.type === 'error') {
          serverFailed = true
          throw new Error(event.message)
        }
        if (event.type === 'stage_finished' && event.stage === 'router' && event.branch === 'end') {
          update(event, receivedAt)
          await travel('end')
          continue
        }
        if (event.type === 'reply') {
          if (controller.signal.aborted) return
          update(event, receivedAt)
          setChat((current) => ({
            ...current,
            messages: [...current.messages, { role: 'assistant', id, text: event.answer, citations: event.citations }],
            confirmation: event.confirmation ? { address: event.new_address } : null,
          }))
          return
        }
        update(event, receivedAt)
      }
      if (!controller.signal.aborted) throw inbox.error ?? new Error('The connection ended before a reply arrived.')
    } catch (error) {
      if (controller.signal.aborted) return
      update({ type: 'error' })
      // An accepted turn can be replayed from the server cache without re-running account actions.
      if (!serverFailed) failed.current = { id, query }
      setChat((current) => ({ ...current, error: { message: error.message, replayable: !!failed.current } }))
    } finally {
      if (request.current === controller) {
        request.current = null
        setChat((current) => ({ ...current, active: false }))
      }
    }
  }

  return { ...chat, reset, send, retry: () => failed.current && send(failed.current.query, true) }
}

export async function getJson(path, signal) {
  const response = await fetch(path, { signal })
  if (!response.ok) throw new Error('Could not load this workspace data.')
  return response.json()
}

export async function* readEvents(body) {
  if (!body) throw new Error('The runtime did not send an event stream.')
  const reader = body.pipeThrough(new TextDecoderStream()).getReader()
  let pending = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      pending += value
      let boundary = pending.indexOf('\n')
      while (boundary >= 0) {
        const line = pending.slice(0, boundary).trim()
        pending = pending.slice(boundary + 1)
        if (line) yield JSON.parse(line)
        boundary = pending.indexOf('\n')
      }
    }
    if (pending.trim()) yield JSON.parse(pending)
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

export async function openTurn(body, signal) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(typeof data.detail === 'string' ? data.detail : 'The chat runtime did not accept this request.')
  }
  return readEvents(response.body)
}

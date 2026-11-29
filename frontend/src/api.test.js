import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readEvents } from './api.js'

test('split NDJSON preserves UTF-8 and event order', async () => {
  const bytes = new TextEncoder().encode('{"type":"accepted"}\n\n{"type":"reply","answer":"₹399"}')
  const body = new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte))
      controller.close()
    },
  })
  const events = []
  for await (const event of readEvents(body)) events.push(event)
  assert.deepEqual(events, [{ type: 'accepted' }, { type: 'reply', answer: '₹399' }])
})

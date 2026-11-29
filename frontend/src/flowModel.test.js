import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NEW_RUN, summarize, traceEvent } from './flowModel.js'

test('routing, repeated verification, and delivery retain their own timings', () => {
  const events = [
    { type: 'stage_started', stage: 'router', key: 'router:0' },
    { type: 'stage_finished', stage: 'router', key: 'router:0', ms: 30, intent: 'check_refund_policy', branch: 'knowledge' },
    { type: 'stage_started', stage: 'verifier', key: 'verifier:2' },
    { type: 'stage_finished', stage: 'verifier', key: 'verifier:2', ms: 1.5, verdict: 'REVISE' },
    { type: 'stage_started', stage: 'verifier', key: 'verifier:4' },
    { type: 'stage_finished', stage: 'verifier', key: 'verifier:4', ms: .5, verdict: 'PASS' },
    { type: 'stage_started', stage: 'delivery', key: 'delivery' },
    { type: 'stage_finished', stage: 'delivery', key: 'delivery', ms: 2 },
  ]
  const pending = events.reduce((run, event) => traceEvent(run, event, 100), NEW_RUN)
  assert.equal(pending.status, 'running')
  assert.equal(pending.branch, 'knowledge')
  assert.equal(summarize(pending.stages, 'qwen').status, 'idle')
  assert.equal(summarize(pending.stages, 'verifier').ms, 2)
  const completed = traceEvent(pending, { type: 'reply', ms: 36, steps: 5 })
  assert.equal(completed.status, 'done')
  assert.equal(completed.verdict, 'PASS')
})

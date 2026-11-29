export const NEW_RUN = {
  status: 'running', stages: [], intent: null, branch: null, verdict: null,
}

export const readable = (value) => (value ?? '').toLowerCase().replaceAll('_', ' ').replace(/^./, (initial) => initial.toUpperCase())

export function formatTime(ms) {
  if (ms == null) return '—'
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`
  if (ms > 0 && ms < 1) return '<1 ms'
  return `${Math.round(ms)} ms`
}

export function traceEvent(run, event, now = performance.now()) {
  const { type, stage, key, ms } = event
  if (type === 'stage_started') {
    return { ...run, stages: [...run.stages, { ...event, startedAt: now, status: 'running' }] }
  }
  if (type === 'stage_finished' || type === 'stage_failed') {
    const stages = run.stages.map((item) => item.key === key
      ? { ...item, ...event, status: type === 'stage_failed' ? 'failed' : 'done' }
      : item)
    const next = { ...run, stages }
    if (stage === 'router' && type === 'stage_finished') {
      Object.assign(next, { intent: event.intent, branch: event.branch, category: event.category, confidence: event.confidence })
    }
    if (stage === 'verifier') next.verdict = event.verdict
    return next
  }
  if (type === 'reply') return { ...run, status: 'done', ms, steps: event.steps }
  if (type === 'error') {
    const stages = run.stages.map((item) => item.status === 'running'
      ? { ...item, status: 'failed', ms: now - item.startedAt }
      : item)
    return { ...run, status: 'failed', stages }
  }
  return run
}

export function summarize(stages, stage) {
  const entries = stages.filter((item) => item.stage === stage)
  if (!entries.length) return { status: 'idle', ms: null, entries }
  const active = entries.findLast((item) => item.status === 'running')
  return {
    status: active?.status ?? entries.at(-1).status,
    startedAt: active?.startedAt,
    ms: entries.reduce((sum, item) => sum + (item.ms ?? 0), 0),
    entries,
  }
}

export function anchorFor(stage) {
  if (stage === 'runtime') return 'query'
  return stage
}

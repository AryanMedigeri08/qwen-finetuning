import * as Collapsible from '@radix-ui/react-collapsible'
import { ArrowDownToLine, AudioLines, Clock3, GitBranch, Layers3, MessageCircle, PanelLeftClose, ScanLine, ShieldCheck, Wrench } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatTime, readable, summarize } from './flowModel'
import { IntentBranches } from './IntentBranches'
import { QwenOrb } from './QwenOrb'
import { Stage, Timing } from './Stage'
import { TracePacket } from './TraceMotion'

export function Orchestration({ open, setOpen, runs, selected, onSelect, intents, mode, motion }) {
  const [now, setNow] = useState(() => performance.now())
  const run = runs.find((entry) => entry.id === selected) ?? runs.at(-1)
  const active = run?.status === 'running' && open
  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => setNow(performance.now()), 75)
    return () => clearInterval(timer)
  }, [active])
  const stages = run?.stages ?? []
  const phase = (name) => summarize(stages, name)
  const query = phase('query')
  const runtime = phase('runtime')
  const router = phase('router')
  const tools = phase('tool')
  const verifier = phase('verifier')
  const escalation = phase('escalate')
  const toolName = tools.entries.at(-1)?.name

  return <Collapsible.Root open={open} onOpenChange={setOpen} asChild>
    <aside className={`trace-shell ${open ? 'open' : ''}`} aria-label="Orchestration">
      <Collapsible.Content className="trace-panel" id="orchestration">
        <div className="trace-header">
          <span className="trace-symbol"><GitBranch size={20} aria-hidden="true" /></span>
          <div>
            <h2>Orchestration</h2>
            <p>Live query flow</p>
          </div>
          <Collapsible.Trigger className="icon-button collapse-button" aria-label="Hide orchestration">
            <PanelLeftClose size={18} />
          </Collapsible.Trigger>
        </div>
        <div className="trace-session">
          <span className={`trace-state ${run?.status ?? 'idle'}`} role="status">
            <span className="status-dot" /> {run?.status === 'running' ? 'In progress' : run?.status === 'done' ? 'Delivered' : run?.status === 'failed' ? 'Interrupted' : 'Ready'}
          </span>
          <label className="run-select">
            <span className="sr-only">Select query trace</span>
            <select value={selected ?? ''} disabled={run?.status === 'running'} onChange={(event) => onSelect(event.target.value || null)}>
              <option value="">Latest query</option>
              {runs.toReversed().map((entry) => <option key={entry.id} value={entry.id}>{entry.query}</option>)}
            </select>
          </label>
        </div>
        <div className="trace-scroll">
          <div className="trace-map" ref={motion.map}>
            <Stage id="query" icon={MessageCircle} title="Query received" detail="Message from chat" phase={query} now={now}>
              {runtime.status !== 'idle' && <div className="runtime-time"><span>Runtime preparation</span><Timing phase={runtime} now={now} /></div>}
            </Stage>
            <Stage id="router" icon={ScanLine} title="Intent classifier"
              detail={run?.confidence != null
                ? [readable(run.category), `${Math.round(run.confidence * 100)}% routing confidence`].filter(Boolean).join(' · ')
                : 'Identifies the support request'} phase={router} now={now} />
            <IntentBranches intents={intents} run={run} stages={stages} now={now} />
            <Stage id="tool" icon={Wrench} title="Tool execution" detail={toolName ? readable(toolName) : 'Policy search or account lookup'} phase={tools} now={now}>
              {tools.entries.length > 0 && <ul className="tool-calls">
                {tools.entries.map((entry) => <li key={entry.key}><span>{readable(entry.name)}{entry.ok === false ? ` · ${readable(entry.code)}` : ''}</span>
                  <Timing phase={{ ...entry, ms: entry.ms ?? 0 }} now={now} /></li>)}
              </ul>}
            </Stage>
            <QwenOrb phase={phase('qwen')} now={now} demo={mode === 'demo'} run={run} />
            <Stage id="verifier" icon={ShieldCheck} title="Response verifier"
              detail={run?.verdict ? readable(run.verdict) : 'Checks evidence and tool limits'} phase={verifier} now={now}>
              {verifier.entries.length > 1 && <div className="verification-passes">{verifier.entries.map((entry) =>
                <span key={entry.key}>{readable(entry.verdict) || 'Checking'} · {formatTime(entry.ms)}</span>)}</div>}
            </Stage>
            {(run?.status === 'running' || escalation.status !== 'idle') && <Stage id="escalate" icon={AudioLines} title="Human handoff" detail="Escalates to support" phase={escalation} now={now} />}
            <Stage id="delivery" icon={ArrowDownToLine} title="Response delivered" detail="Returns to the conversation" phase={phase('delivery')} now={now} />
            <TracePacket packet={motion.packet} />
          </div>
        </div>
        <div className="trace-footer">
          <span><Clock3 size={15} /> Runtime <strong>{formatTime(run?.ms)}</strong></span>
          <span><Layers3 size={15} /> Graph steps <strong>{run?.steps ?? '—'}</strong></span>
        </div>
      </Collapsible.Content>
    </aside>
  </Collapsible.Root>
}

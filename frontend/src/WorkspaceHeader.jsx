import { BookOpen, Database, FlaskConical, MessageCircle, ShoppingBag } from 'lucide-react'

const destinations = [
  { id: 'chat', label: 'Chat', icon: MessageCircle },
  { id: 'records', label: 'Records', icon: Database },
  { id: 'experiments', label: 'Experiments', icon: FlaskConical },
  { id: 'about', label: 'About', icon: BookOpen },
]

export function WorkspaceHeader({ page, onPage, mode, customers, customer, onCustomer, busy }) {
  return <header className="topbar">
    <a href="#chat" className="brand" onClick={(event) => { event.preventDefault(); onPage('chat') }}>
      <span className="brand-icon"><ShoppingBag size={21} strokeWidth={1.8} aria-hidden="true" /></span>
      <span className="brand-name">KharidiKart<small>Sahayak Support</small></span>
    </a>
    <nav className="workspace-nav" aria-label="Workspace">
      {destinations.map(({ id, label, icon: Icon }) => <button type="button" key={id}
        className={page === id ? 'active' : ''} aria-current={page === id ? 'page' : undefined} onClick={() => onPage(id)}>
        <Icon size={16} aria-hidden="true" />{label}
      </button>)}
    </nav>
    <div className="workspace-controls">
      <span className={`mode-chip ${mode ?? ''}`}>{mode ? <><span className="status-dot" /> {mode === 'demo' ? 'Offline demo' : 'Qwen live'}</> : 'Connecting'}</span>
      <label className="account-select">
        <span className="account-icon" aria-hidden="true">{customer?.slice(-2) ?? '—'}</span>
        <span className="sr-only">Demo account</span>
        <select value={customer ?? ''} onChange={(event) => onCustomer(event.target.value)} disabled={busy || !customers.length}>
          {!customers.length && <option value="">Demo account</option>}
          {customers.map(({ id, city }) => <option key={id} value={id}>{id} · {city}</option>)}
        </select>
      </label>
    </div>
  </header>
}

import { CreditCard, PackageSearch, RotateCcw, Sparkles } from 'lucide-react'

const prompts = [
  { label: 'Track an order', detail: 'Check shipping progress', sample: 'Where is order KK-10001?', generic: 'I need help tracking an order.', Icon: PackageSearch, color: 'mint' },
  { label: 'Refund timelines', detail: 'Find out when to expect it', sample: 'How long does a UPI refund take?', Icon: RotateCcw, color: 'lilac' },
  { label: 'Payment methods', detail: 'See ways to pay at checkout', sample: 'What payment methods do you accept?', Icon: CreditCard, color: 'peach' },
]

export function Welcome({ onPrompt, disabled, customer }) {
  return <div className="welcome">
    <section className="welcome-hero">
      <div className="hero-geometry" aria-hidden="true">
        <div className="hero-orbit one" /><div className="hero-orbit two" /><div className="hero-orbit three" />
        <div className="hero-constellation"><Sparkles size={30} strokeWidth={1.35} /></div>
        <span className="orbit-dot first" /><span className="orbit-dot second" />
      </div>
      <div className="hero-content">
        <span className="hero-label"><Sparkles size={14} aria-hidden="true" /> Sahayak Assistant</span>
        <h1>How can we help?</h1>
        <p>Get help with orders, refunds, payments, and store policies.</p>
      </div>
    </section>
    <section className="prompt-section" aria-labelledby="prompt-heading">
      <h2 id="prompt-heading">Try asking about</h2>
      <div className="prompt-grid">
        {prompts.map(({ label, detail, sample, generic, Icon, color }) => <button key={label}
          type="button" className="prompt-card" disabled={disabled}
          onClick={() => onPrompt(generic && customer !== 'C0001' ? generic : sample)}>
          <span className={`prompt-icon ${color}`}><Icon size={20} aria-hidden="true" /></span>
          <strong>{label}</strong><span className="prompt-detail">{detail}</span>
        </button>)}
      </div>
    </section>
  </div>
}

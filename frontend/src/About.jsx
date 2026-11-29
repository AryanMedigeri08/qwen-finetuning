import { BookOpen, ExternalLink } from 'lucide-react'

export function About() {
  return <main className="workspace-page about-page">
    <div className="page-title"><span className="prompt-icon mint"><BookOpen size={21} /></span>
      <div><h1>About Sahayak</h1><p>A support research prototype for the fictional KharidiKart storefront.</p></div>
    </div>
    <article className="data-card">
      <h2>How it works</h2>
      <p>Sahayak combines Qwen2.5-1.5B-Instruct and a QLoRA adapter with a LangGraph workflow, a policy index, and a mock order database.</p>
      <ul>
        <li>The <strong>Intent classifier</strong> routes the customer request.</li>
        <li><strong>Knowledge</strong> looks up store policies and <strong>Action</strong> uses account tools.</li>
        <li>The <strong>Verifier</strong> checks the response against evidence and workflow limits.</li>
      </ul>
      <h2>Research resources</h2>
      <div className="about-links">
        <a href="https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct">Qwen base model <ExternalLink size={14} /></a>
        <a href="https://huggingface.co/aryan22medigeri/llm-qwen2.5-1.5b-qlora">Sahayak adapter <ExternalLink size={14} /></a>
        <a href="https://huggingface.co/datasets/bitext/Bitext-customer-support-llm-chatbot-training-dataset">Bitext dataset <ExternalLink size={14} /></a>
      </div>
    </article>
  </main>
}

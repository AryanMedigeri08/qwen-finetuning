import { FlaskConical } from 'lucide-react'
import { readable } from './flowModel'
import { useApiData } from './useApiData'

function ResultTable({ title, rows }) {
  if (!rows?.length) return null
  const columns = Object.keys(rows[0])
  return <section className="data-card">
    <h2>{title}</h2>
    <div className="table-scroll" tabIndex={0} aria-label={title}><table>
      <thead><tr>{columns.map((column) => <th scope="col" key={column}>{readable(column)}</th>)}</tr></thead>
      <tbody>{rows.map((row, index) => <tr key={index}>{columns.map((column) =>
        <td key={column}>{row[column] || '—'}</td>)}</tr>)}</tbody>
    </table></div>
  </section>
}

export function Experiments() {
  const { data, error, retry } = useApiData('/api/experiments')
  const retrieval = data?.retrieval
  return <main className="workspace-page">
    <div className="page-title"><span className="prompt-icon lilac"><FlaskConical size={21} /></span>
      <div><h1>Experiments</h1><p>Published scenario, model, and policy-retrieval evaluations.</p></div>
    </div>
    {error && <p role="alert">{error} <button type="button" className="quiet-button" onClick={retry}>Retry</button></p>}
    {!error && !data && <p role="status">Loading experiment results…</p>}
    {retrieval && <section className="metric-grid" aria-label="Policy retrieval">
      <div><strong>{retrieval.n}</strong><span>Retrieval questions</span></div>
      <div><strong>{(retrieval.recall_at_3 * 100).toFixed(1)}%</strong><span>Recall at 3</span></div>
      <div><strong>{retrieval.mrr_at_3.toFixed(3)}</strong><span>Mean reciprocal rank at 3</span></div>
    </section>}
    <ResultTable title="Scenario evaluation" rows={data?.main} />
    <ResultTable title="Exploratory CPU comparison" rows={data?.cpu} />
    <ResultTable title="QLoRA language evaluation" rows={data?.training} />
    {data?.figures.length > 0 && <section className="figure-grid" aria-label="Evaluation figures">
      {data.figures.map(({ name, caption }) => <figure className="data-card" key={name}>
        <img src={`/api/figures/${name}`} alt={caption} loading="lazy" /><figcaption>{caption}</figcaption>
      </figure>)}
    </section>}
  </main>
}

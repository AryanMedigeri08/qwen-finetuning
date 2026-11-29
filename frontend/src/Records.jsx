import { Database } from 'lucide-react'
import { useApiData } from './useApiData'

const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)

const orderColumns = [
  ['Order', 'order_id'], ['Status', 'status'], ['Total', 'amount_inr', money], ['Payment', 'payment_mode'], ['Delivery date', 'eta'],
]
const refundColumns = [
  ['Refund', 'refund_id'], ['Order', 'order_id'], ['Status', 'status'], ['Amount', 'amount_inr', money], ['Working days', 'eta_days'],
]

function RecordTable({ label, columns, rows, rowId }) {
  return <section className="data-card">
    <h2>{label}</h2>
    {rows.length ? <div className="table-scroll" tabIndex={0} aria-label={label}><table>
      <thead><tr>{columns.map(([name]) => <th key={name} scope="col">{name}</th>)}</tr></thead>
      <tbody>{rows.map((row) => <tr key={row[rowId]}>{columns.map(([name, field, render]) =>
        <td key={name}>{render ? render(row[field]) : row[field]}</td>)}</tr>)}</tbody>
    </table></div> : <p className="empty-records">No {label.toLowerCase()} for this account.</p>}
  </section>
}

export function Records({ customer }) {
  const { data, error, retry } = useApiData(customer ? `/api/records/${customer}` : null)
  return <main className="workspace-page">
    <div className="page-title"><span className="prompt-icon mint"><Database size={21} /></span>
      <div><h1>Demo records</h1><p>Orders and refunds for {customer ?? 'the selected account'}.</p></div>
    </div>
    {data ? <>
      <RecordTable label="Orders" columns={orderColumns} rows={data.orders} rowId="order_id" />
      <RecordTable label="Refunds" columns={refundColumns} rows={data.refunds} rowId="refund_id" />
    </> : error ? <p role="alert">{error} <button type="button" className="quiet-button" onClick={retry}>Retry</button></p>
      : <p role="status">Loading demo records…</p>}
  </main>
}

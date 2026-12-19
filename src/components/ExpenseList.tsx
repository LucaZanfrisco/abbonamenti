import type { Expense } from '../types'
import { formatMonth, formatShortDate, monthKey, parseISODate } from '../lib/dates'
import { formatEuro } from '../lib/money'
import { sumAmounts } from '../lib/ledger'
import { CategoryBadge } from './SubscriptionList'

interface Props {
  /** Già ordinati dal più recente. */
  expenses: Expense[]
  emptyMessage: string
  /** Raggruppa per mese, con il totale di ogni mese. */
  groupByMonth?: boolean
  onEdit: (expense: Expense) => void
}

export function ExpenseList({ expenses, emptyMessage, groupByMonth = false, onEdit }: Props) {
  if (expenses.length === 0) return <p className="empty">{emptyMessage}</p>

  if (!groupByMonth) return <Rows expenses={expenses} onEdit={onEdit} />

  const groups = new Map<string, Expense[]>()
  for (const e of expenses) {
    const key = monthKey(e.date)
    groups.set(key, [...(groups.get(key) ?? []), e])
  }

  return (
    <div className="expense-groups">
      {[...groups.entries()].map(([key, items]) => (
        <section key={key} className="expense-group">
          <header className="expense-group-header">
            <h3>{formatMonth(key)}</h3>
            <strong>{formatEuro(sumAmounts(items))}</strong>
          </header>
          <Rows expenses={items} onEdit={onEdit} />
        </section>
      ))}
    </div>
  )
}

function Rows({ expenses, onEdit }: { expenses: Expense[]; onEdit: (e: Expense) => void }) {
  return (
    <ul className="expense-list">
      {expenses.map((e) => (
        <li key={e.id}>
          <button className="expense-item" onClick={() => onEdit(e)}>
            <span className="expense-date">{formatShortDate(parseISODate(e.date))}</span>
            <span className="expense-main">
              <span className="expense-desc">
                {e.source === 'subscription' && (
                  <span className="sub-mark" title="Addebito di un abbonamento" aria-label="Abbonamento">
                    ↻
                  </span>
                )}
                {e.description || '—'}
              </span>
              <span className="expense-meta">
                <CategoryBadge category={e.category} />
                {e.paymentMethod && <small>{e.paymentMethod}</small>}
              </span>
            </span>
            <strong className="expense-amount">{formatEuro(e.amount)}</strong>
          </button>
        </li>
      ))}
    </ul>
  )
}

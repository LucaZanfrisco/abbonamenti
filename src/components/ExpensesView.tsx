import { useState } from 'react'
import type { Expense } from '../types'
import { formatMonth, monthKey, shiftMonth, startOfToday } from '../lib/dates'
import { formatEuro } from '../lib/money'
import { byDateDesc, sumAmounts } from '../lib/ledger'
import { CategoryBars } from './CategoryBars'
import { ExpenseList } from './ExpenseList'

interface Props {
  /** Solo le spese inserite a mano. */
  expenses: Expense[]
  onAdd: () => void
  onEdit: (expense: Expense) => void
}

export function ExpensesView({ expenses, onAdd, onEdit }: Props) {
  const currentMonth = monthKey(startOfToday())
  const [month, setMonth] = useState(currentMonth)

  const inMonth = expenses.filter((e) => monthKey(e.date) === month).sort(byDateDesc)
  const previous = expenses.filter((e) => monthKey(e.date) === shiftMonth(month, -1))
  const total = sumAmounts(inMonth)
  const previousTotal = sumAmounts(previous)

  return (
    <div className="expenses-view">
      <div className="month-nav">
        <button className="icon-button" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mese precedente">
          ‹
        </button>
        <h2>{formatMonth(month)}</h2>
        <button
          className="icon-button"
          onClick={() => setMonth(shiftMonth(month, 1))}
          disabled={month >= currentMonth}
          aria-label="Mese successivo"
        >
          ›
        </button>
      </div>

      <section className="stats">
        <div className="stat">
          <span className="stat-label">Spese del mese</span>
          <strong className="stat-value">{formatEuro(total)}</strong>
          {previousTotal > 0 ? (
            <Delta current={total} previous={previousTotal} />
          ) : (
            <small>{countLabel(inMonth.length)}</small>
          )}
        </div>
        <div className="stat">
          <span className="stat-label">{formatMonth(shiftMonth(month, -1))}</span>
          <strong className="stat-value">{formatEuro(previousTotal)}</strong>
          <small>{countLabel(previous.length)}</small>
        </div>
      </section>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-header">
            <h2>Spese</h2>
            <button className="button small primary" onClick={onAdd}>
              + Nuova spesa
            </button>
          </div>
          <ExpenseList
            expenses={inMonth}
            emptyMessage={
              month === currentMonth
                ? 'Nessuna spesa questo mese. Aggiungi la spesa al supermercato, una bolletta, un pieno…'
                : 'Nessuna spesa in questo mese.'
            }
            onEdit={onEdit}
          />
        </section>
        {inMonth.length > 0 && (
          <section className="panel">
            <h2>Per categoria</h2>
            <CategoryBars items={inMonth} />
          </section>
        )}
      </div>
    </div>
  )
}

function countLabel(n: number): string {
  return `${n} ${n === 1 ? 'spesa' : 'spese'}`
}

/** "+12% rispetto al mese prima" (in testo, non solo colore). */
export function Delta({ current, previous }: { current: number; previous: number }) {
  const pct = Math.round(((current - previous) / previous) * 100)
  if (pct === 0) return <small>uguale al mese prima</small>
  return (
    <small className={pct > 0 ? 'delta up' : 'delta down'}>
      {pct > 0 ? '▲' : '▼'} {Math.abs(pct)}% {pct > 0 ? 'in più' : 'in meno'} rispetto al mese prima
    </small>
  )
}

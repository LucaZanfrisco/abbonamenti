import { useMemo, useState } from 'react'
import type { Expense } from '../types'
import { formatMonth, monthKey, shiftMonth, startOfToday } from '../lib/dates'
import { formatEuro } from '../lib/money'
import { byDateDesc, sumAmounts } from '../lib/ledger'
import { UNCATEGORIZED } from '../lib/categories'
import { ExpenseList } from './ExpenseList'
import { MonthChart, type MonthTotals } from './MonthChart'

type Kind = 'all' | 'subscription' | 'manual'

const KINDS: { id: Kind; label: string }[] = [
  { id: 'all', label: 'Tutto' },
  { id: 'subscription', label: 'Abbonamenti' },
  { id: 'manual', label: 'Spese' },
]

const CHART_MONTHS = 12

interface Props {
  expenses: Expense[]
  onEdit: (expense: Expense) => void
  onExportCSV: (expenses: Expense[]) => void
}

function uniqueSorted(values: string[]): string[] {
  return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b, 'it'))
}

export function HistoryView({ expenses, onEdit, onExportCSV }: Props) {
  const [kind, setKind] = useState<Kind>('all')
  const [category, setCategory] = useState('')
  const [method, setMethod] = useState('')
  const [month, setMonth] = useState<string | null>(null)

  const ofKind = useMemo(
    () => (kind === 'all' ? expenses : expenses.filter((e) => e.source === kind)),
    [expenses, kind],
  )
  const categories = uniqueSorted(ofKind.map((e) => e.category || UNCATEGORIZED))
  const methods = uniqueSorted(ofKind.map((e) => e.paymentMethod).filter(Boolean))

  // Il grafico segue tutti i filtri tranne il mese, che si sceglie proprio dal grafico.
  const filtered = ofKind.filter(
    (e) => (!category || (e.category || UNCATEGORIZED) === category) && (!method || e.paymentMethod === method),
  )
  const visible = (month ? filtered.filter((e) => monthKey(e.date) === month) : filtered).sort(byDateDesc)

  const currentMonth = monthKey(startOfToday())
  const chartMonths: MonthTotals[] = Array.from({ length: CHART_MONTHS }, (_, i) => {
    const key = shiftMonth(currentMonth, i - CHART_MONTHS + 1)
    const items = filtered.filter((e) => monthKey(e.date) === key)
    return {
      key,
      subscriptions: sumAmounts(items.filter((e) => e.source === 'subscription')),
      manual: sumAmounts(items.filter((e) => e.source === 'manual')),
    }
  })

  const filtersActive = kind !== 'all' || category || method || month

  if (expenses.length === 0) {
    return (
      <p className="empty">
        Lo storico è vuoto. Qui compariranno da soli gli addebiti degli abbonamenti e le spese che inserisci.
      </p>
    )
  }

  return (
    <div className="history-view">
      <div className="filters">
        <div className="segmented" role="group" aria-label="Tipo">
          {KINDS.map((k) => (
            <button
              key={k.id}
              className={kind === k.id ? 'active' : ''}
              aria-pressed={kind === k.id}
              onClick={() => {
                setKind(k.id)
                setCategory('')
                setMethod('')
              }}
            >
              {k.label}
            </button>
          ))}
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Categoria">
          <option value="">Tutte le categorie</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Metodo di pagamento">
          <option value="">Tutti i metodi</option>
          {methods.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      <section className="panel">
        <div className="panel-header">
          <h2>Ultimi {CHART_MONTHS} mesi</h2>
          <small className="muted">Tocca un mese per vederne il dettaglio</small>
        </div>
        <MonthChart months={chartMonths} selected={month} onSelect={setMonth} />
      </section>

      <div className="history-summary">
        <div>
          <strong>{formatEuro(sumAmounts(visible))}</strong>
          <span>
            {' '}
            in {visible.length} {visible.length === 1 ? 'pagamento' : 'pagamenti'}
            {month && ` · ${formatMonth(month)}`}
          </span>
        </div>
        <div className="history-actions">
          {filtersActive && (
            <button
              className="button small secondary"
              onClick={() => {
                setKind('all')
                setCategory('')
                setMethod('')
                setMonth(null)
              }}
            >
              Azzera filtri
            </button>
          )}
          <button className="button small secondary" onClick={() => onExportCSV(visible)} disabled={visible.length === 0}>
            Esporta CSV
          </button>
        </div>
      </div>

      <ExpenseList expenses={visible} groupByMonth emptyMessage="Nessun pagamento con questi filtri." onEdit={onEdit} />
    </div>
  )
}

import type { Expense, Subscription } from '../types'
import {
  addDays,
  daysBetween,
  formatMonth,
  formatShortDate,
  monthKey,
  relativeDays,
  renewalsBetween,
  shiftMonth,
  startOfToday,
} from '../lib/dates'
import {
  formatEuro,
  monthlyCost,
  monthlySavings,
  priceOn,
  upcomingIncrease,
  yearlyCost,
} from '../lib/money'
import { PAYMENTS_PER_YEAR } from '../types'
import { sumAmounts } from '../lib/ledger'
import { CategoryBars } from './CategoryBars'

interface Props {
  subscriptions: Subscription[]
  expenses: Expense[]
  onEdit: (sub: Subscription) => void
  onAdd: () => void
  onAddExpense: () => void
  onOpenHistory: () => void
}

const UPCOMING_DAYS = 30
/** Con quanto anticipo segnalare la fine di uno sconto, per avere il tempo di disdire. */
const DISCOUNT_WARNING_DAYS = 60

export function Dashboard({ subscriptions, expenses, onEdit, onAdd, onAddExpense, onOpenHistory }: Props) {
  const active = subscriptions.filter((s) => s.active)

  if (active.length === 0 && expenses.length === 0) {
    return (
      <div className="welcome">
        <h2>Benvenuto</h2>
        <p>
          Aggiungi i tuoi abbonamenti per vedere quanto spendi e quando arriveranno i prossimi addebiti, e
          registra le altre spese per avere tutto in un unico storico.
        </p>
        <div className="welcome-actions">
          <button className="button primary" onClick={onAdd}>
            + Abbonamento
          </button>
          <button className="button secondary" onClick={onAddExpense}>
            + Spesa
          </button>
        </div>
      </div>
    )
  }

  const today = startOfToday()

  return (
    <div className="dashboard">
      <MonthSpending subscriptions={active} expenses={expenses} today={today} onOpenHistory={onOpenHistory} />
      {active.length > 0 ? (
        <SubscriptionsOverview subscriptions={active} today={today} onEdit={onEdit} />
      ) : (
        <p className="empty">
          Nessun abbonamento attivo.{' '}
          <button className="link-button" onClick={onAdd}>
            Aggiungine uno
          </button>
        </p>
      )}
    </div>
  )
}

interface MonthSpendingProps {
  subscriptions: Subscription[]
  expenses: Expense[]
  today: Date
  onOpenHistory: () => void
}

/** Quanto è stato speso davvero questo mese (storico) e quanto si prevede a fine mese. */
function MonthSpending({ subscriptions, expenses, today, onOpenHistory }: MonthSpendingProps) {
  const month = monthKey(today)
  const thisMonth = expenses.filter((e) => monthKey(e.date) === month)
  const lastMonth = expenses.filter((e) => monthKey(e.date) === shiftMonth(month, -1))
  const spent = sumAmounts(thisMonth)
  const fromSubs = sumAmounts(thisMonth.filter((e) => e.source === 'subscription'))
  const fromManual = sumAmounts(thisMonth.filter((e) => e.source === 'manual'))

  // Addebiti degli abbonamenti ancora da arrivare entro fine mese.
  const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0)
  const pending = subscriptions
    .flatMap((sub) => renewalsBetween(sub.renewalAnchor, sub.frequency, addDays(today, 1), monthEnd).map((date) => priceOn(sub, date)))
    .reduce((sum, value) => sum + value, 0)

  const manualThisMonth = thisMonth.filter((e) => e.source === 'manual')

  return (
    <>
      <h2 className="section-title first">Questo mese · {formatMonth(month)}</h2>
      <section className="stats">
        <button className="stat stat-button" onClick={onOpenHistory}>
          <span className="stat-label">Speso finora</span>
          <strong className="stat-value">{formatEuro(spent)}</strong>
          <small>
            abbonamenti {formatEuro(fromSubs)} · spese {formatEuro(fromManual)}
          </small>
        </button>
        <div className="stat">
          <span className="stat-label">Previsto a fine mese</span>
          <strong className="stat-value">{formatEuro(spent + pending)}</strong>
          <small>{pending > 0 ? `+${formatEuro(pending)} di abbonamenti in arrivo` : 'nessun altro addebito previsto'}</small>
        </div>
        <div className="stat">
          <span className="stat-label">Mese scorso</span>
          <strong className="stat-value">{formatEuro(sumAmounts(lastMonth))}</strong>
          <small>{formatMonth(shiftMonth(month, -1))}, intero mese</small>
        </div>
      </section>
      {manualThisMonth.length > 0 && (
        <section className="panel spending-panel">
          <h2>Spese del mese per categoria</h2>
          <CategoryBars items={manualThisMonth} />
        </section>
      )}
    </>
  )
}

interface OverviewProps {
  subscriptions: Subscription[]
  today: Date
  onEdit: (sub: Subscription) => void
}

function SubscriptionsOverview({ subscriptions: active, today, onEdit }: OverviewProps) {
  const end = addDays(today, UPCOMING_DAYS)

  const monthly = active.reduce((sum, s) => sum + monthlyCost(s), 0)
  const yearly = active.reduce((sum, s) => sum + yearlyCost(s), 0)

  const upcoming = active
    .flatMap((sub) => renewalsBetween(sub.renewalAnchor, sub.frequency, today, end).map((date) => ({ sub, date })))
    .sort((a, b) => a.date.getTime() - b.date.getTime() || a.sub.name.localeCompare(b.sub.name, 'it'))
  const upcomingTotal = upcoming.reduce((sum, u) => sum + priceOn(u.sub, u.date), 0)

  const savingsMonthly = active.reduce((sum, s) => sum + monthlySavings(s, today), 0)

  const discountWarningEnd = addDays(today, DISCOUNT_WARNING_DAYS)
  const endingDiscounts = active
    .map((sub) => ({ sub, date: upcomingIncrease(sub, today) }))
    .filter((d): d is { sub: Subscription; date: Date } => d.date !== null && d.date <= discountWarningEnd)
    .sort((a, b) => a.date.getTime() - b.date.getTime())

  return (
    <>
      <h2 className="section-title">Abbonamenti</h2>
      <section className="stats">
        <div className="stat">
          <span className="stat-label">Al mese</span>
          <strong className="stat-value">{formatEuro(monthly)}</strong>
        </div>
        <div className="stat">
          <span className="stat-label">All'anno</span>
          <strong className="stat-value">{formatEuro(yearly)}</strong>
        </div>
        <div className="stat">
          <span className="stat-label">Prossimi {UPCOMING_DAYS} giorni</span>
          <strong className="stat-value">{formatEuro(upcomingTotal)}</strong>
        </div>
        <div className="stat">
          <span className="stat-label">Abbonamenti attivi</span>
          <strong className="stat-value">{active.length}</strong>
        </div>
        {savingsMonthly > 0 && (
          <div className="stat savings">
            <span className="stat-label">Risparmio con gli sconti</span>
            <strong className="stat-value">{formatEuro(savingsMonthly)}/mese</strong>
            <small>{formatEuro(savingsMonthly * 12)} all'anno</small>
          </div>
        )}
      </section>

      {endingDiscounts.length > 0 && (
        <section className="panel discount-panel">
          <h2>Sconti in scadenza</h2>
          <ul className="upcoming">
            {endingDiscounts.map(({ sub, date }) => {
              const increase = sub.fullPrice! - sub.amount
              const increaseMonthly = (increase * PAYMENTS_PER_YEAR[sub.frequency]) / 12
              return (
                <li key={sub.id}>
                  <button className="upcoming-item discount" onClick={() => onEdit(sub)}>
                    <span className="upcoming-date">
                      <span>{formatShortDate(date)}</span>
                      <small>{relativeDays(date, today)}</small>
                    </span>
                    <span className="upcoming-name">
                      <span>{sub.name}</span>
                      <small>
                        da {formatEuro(sub.amount)} a {formatEuro(sub.fullPrice!)}
                        {sub.frequency !== 'monthly' && ` · +${formatEuro(increaseMonthly)}/mese`}
                      </small>
                    </span>
                    <strong className="increase">+{formatEuro(increase)}</strong>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="dashboard-grid">
        <section className="panel">
          <h2>Prossimi addebiti</h2>
          {upcoming.length === 0 ? (
            <p className="empty">Nessun addebito nei prossimi {UPCOMING_DAYS} giorni.</p>
          ) : (
            <ul className="upcoming">
              {upcoming.map(({ sub, date }) => {
                const days = daysBetween(today, date)
                const level = days <= 2 ? 'urgent' : days <= 7 ? 'soon' : ''
                const price = priceOn(sub, date)
                // Segnala il prezzo pieno solo finché il primo addebito a prezzo pieno non è passato.
                const becomesFull = upcomingIncrease(sub, today) !== null && price > sub.amount
                return (
                  <li key={`${sub.id}-${date.getTime()}`}>
                    <button className={`upcoming-item ${level}`} onClick={() => onEdit(sub)}>
                      <span className="upcoming-date">
                        <span>{formatShortDate(date)}</span>
                        <small>{relativeDays(date, today)}</small>
                      </span>
                      <span className="upcoming-name">
                        <span>{sub.name}</span>
                        {becomesFull ? (
                          <small className="full-price-tag">prezzo pieno (prima {formatEuro(sub.amount)})</small>
                        ) : (
                          sub.paymentMethod && <small>{sub.paymentMethod}</small>
                        )}
                      </span>
                      <strong>{formatEuro(price)}</strong>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Spesa mensile per categoria</h2>
          <CategoryBars items={active.map((sub) => ({ category: sub.category, amount: monthlyCost(sub, today) }))} />
        </section>
      </div>
    </>
  )
}

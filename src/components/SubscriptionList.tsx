import type { CSSProperties } from 'react'
import { FREQUENCY_LABELS, type Subscription } from '../types'
import { daysBetween, formatDate, nextRenewal, parseISODate, relativeDays, startOfToday } from '../lib/dates'
import { discountActive, effectivePrice, firstFullPriceRenewal, formatEuro, monthlyCost, upcomingIncrease } from '../lib/money'
import { categoryHue, UNCATEGORIZED } from '../lib/categories'

interface Props {
  subscriptions: Subscription[]
  emptyMessage: string
  onEdit: (sub: Subscription) => void
  onSetActive: (sub: Subscription, active: boolean) => void
  onDelete: (sub: Subscription) => void
}

export function CategoryBadge({ category }: { category: string }) {
  const hue = categoryHue(category)
  return (
    <span className="badge" style={{ '--hue': hue } as CSSProperties}>
      {category || UNCATEGORIZED}
    </span>
  )
}

export function SubscriptionList({ subscriptions, emptyMessage, onEdit, onSetActive, onDelete }: Props) {
  if (subscriptions.length === 0) {
    return <p className="empty">{emptyMessage}</p>
  }

  const today = startOfToday()

  return (
    <ul className="sub-list">
      {subscriptions.map((sub) => {
        const next = nextRenewal(sub.renewalAnchor, sub.frequency, today)
        const days = daysBetween(today, next)
        const soon = sub.active && days <= 7
        const price = effectivePrice(sub, today)
        const onDiscount = discountActive(sub, today)
        const fullFrom = firstFullPriceRenewal(sub)
        const increaseOn = upcomingIncrease(sub, today)
        return (
          <li key={sub.id} className={`sub-card ${sub.active ? '' : 'inactive'}`}>
            <div className="sub-main">
              <div className="sub-title">
                <h3>{sub.name}</h3>
                <div className="badges">
                  <CategoryBadge category={sub.category} />
                  {onDiscount && (
                    <span className="badge discount">
                      {sub.discountEndsAt
                        ? `Scontato fino al ${formatDate(parseISODate(sub.discountEndsAt))}`
                        : 'Scontato'}
                    </span>
                  )}
                </div>
              </div>
              <div className="sub-price">
                {onDiscount && <s className="full-price">{formatEuro(sub.fullPrice!)}</s>}
                <strong>{formatEuro(price)}</strong>
                <span>{FREQUENCY_LABELS[sub.frequency].toLowerCase()}</span>
              </div>
            </div>

            <dl className="sub-details">
              {sub.active ? (
                <div>
                  <dt>Prossimo addebito</dt>
                  <dd className={soon ? 'soon' : ''}>
                    {formatDate(next)} · {relativeDays(next, today)}
                  </dd>
                </div>
              ) : (
                <div>
                  <dt>Disattivato il</dt>
                  <dd>{sub.cancelledAt ? formatDate(parseISODate(sub.cancelledAt)) : '—'}</dd>
                </div>
              )}
              {sub.active && increaseOn && (
                <div>
                  <dt>{onDiscount ? 'Prezzo pieno dal' : 'Rincaro dal'}</dt>
                  <dd className="discount-end">
                    {formatDate(increaseOn)} · {relativeDays(increaseOn, today)}
                    {!onDiscount && ` (ora ${formatEuro(sub.amount)})`}
                  </dd>
                </div>
              )}
              {sub.active && !increaseOn && fullFrom && (
                <div>
                  <dt>Sconto terminato</dt>
                  <dd>{formatDate(parseISODate(sub.discountEndsAt!))}</dd>
                </div>
              )}
              {sub.frequency !== 'monthly' && (
                <div>
                  <dt>Equivale a</dt>
                  <dd>{formatEuro(monthlyCost(sub))}/mese</dd>
                </div>
              )}
              {sub.paymentMethod && (
                <div>
                  <dt>Pagamento</dt>
                  <dd>{sub.paymentMethod}</dd>
                </div>
              )}
            </dl>

            {sub.notes && <p className="sub-notes">{sub.notes}</p>}

            <div className="sub-actions">
              <button className="button small secondary" onClick={() => onEdit(sub)}>
                Modifica
              </button>
              {sub.cancelUrl && (
                <a className="button small secondary" href={sub.cancelUrl} target="_blank" rel="noreferrer">
                  Pagina disdetta ↗
                </a>
              )}
              {sub.active ? (
                <button className="button small secondary" onClick={() => onSetActive(sub, false)}>
                  Disattiva
                </button>
              ) : (
                <>
                  <button className="button small secondary" onClick={() => onSetActive(sub, true)}>
                    Riattiva
                  </button>
                  <button className="button small danger" onClick={() => onDelete(sub)}>
                    Elimina
                  </button>
                </>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

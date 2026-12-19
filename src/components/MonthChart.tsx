import { formatMonth, formatShortMonth } from '../lib/dates'
import { formatEuro } from '../lib/money'

export interface MonthTotals {
  /** 'YYYY-MM' */
  key: string
  subscriptions: number
  manual: number
}

interface Props {
  months: MonthTotals[]
  selected: string | null
  onSelect: (key: string | null) => void
}

/**
 * Spesa per mese, barre impilate: abbonamenti in basso, spese generiche sopra.
 * Ogni barra è un pulsante (seleziona il mese) con il dettaglio al passaggio del mouse o al tocco.
 */
export function MonthChart({ months, selected, onSelect }: Props) {
  const max = Math.max(...months.map((m) => m.subscriptions + m.manual), 0)
  const showSubs = months.some((m) => m.subscriptions > 0)
  const showManual = months.some((m) => m.manual > 0)
  const labelled = selected ?? months[months.length - 1]?.key

  return (
    <figure className="month-chart">
      {showSubs && showManual && (
        <figcaption className="chart-legend">
          <span>
            <i className="swatch series-subs" /> Abbonamenti
          </span>
          <span>
            <i className="swatch series-manual" /> Spese
          </span>
        </figcaption>
      )}

      <div className="chart-plot">
        {months.map((m) => {
          const total = m.subscriptions + m.manual
          const height = max > 0 ? (total / max) * 100 : 0
          const isSelected = selected === m.key
          return (
            <button
              key={m.key}
              className={`chart-col ${isSelected ? 'selected' : ''} ${selected && !isSelected ? 'dimmed' : ''}`}
              onClick={() => onSelect(isSelected ? null : m.key)}
              aria-pressed={isSelected}
              aria-label={`${formatMonth(m.key)}: ${formatEuro(total)}`}
            >
              <span className="chart-bar-area">
                {m.key === labelled && total > 0 && <span className="chart-value">{formatEuro(total)}</span>}
                <span className="chart-stack" style={{ height: `${height}%` }}>
                  {m.manual > 0 && <span className="seg series-manual" style={{ flexGrow: m.manual }} />}
                  {m.subscriptions > 0 && <span className="seg series-subs" style={{ flexGrow: m.subscriptions }} />}
                </span>
              </span>
              <span className="chart-label">{formatShortMonth(m.key)}</span>
              <span className="chart-tooltip" role="tooltip">
                <strong>{formatMonth(m.key)}</strong>
                {showSubs && (
                  <span>
                    <i className="swatch series-subs" /> Abbonamenti <b>{formatEuro(m.subscriptions)}</b>
                  </span>
                )}
                {showManual && (
                  <span>
                    <i className="swatch series-manual" /> Spese <b>{formatEuro(m.manual)}</b>
                  </span>
                )}
                <span className="tooltip-total">
                  Totale <b>{formatEuro(total)}</b>
                </span>
              </span>
            </button>
          )
        })}
      </div>

      <details className="chart-table">
        <summary>Mostra come tabella</summary>
        <table>
          <thead>
            <tr>
              <th>Mese</th>
              <th>Abbonamenti</th>
              <th>Spese</th>
              <th>Totale</th>
            </tr>
          </thead>
          <tbody>
            {[...months].reverse().map((m) => (
              <tr key={m.key}>
                <td>{formatMonth(m.key)}</td>
                <td>{formatEuro(m.subscriptions)}</td>
                <td>{formatEuro(m.manual)}</td>
                <td>{formatEuro(m.subscriptions + m.manual)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}

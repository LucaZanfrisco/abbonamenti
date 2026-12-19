import type { CSSProperties } from 'react'
import { formatEuro } from '../lib/money'
import { categoryHue, UNCATEGORIZED } from '../lib/categories'

/** Barre orizzontali per categoria, dalla più costosa. Le voci senza categoria vanno in "Senza categoria". */
export function CategoryBars({ items, suffix = '' }: { items: { category: string; amount: number }[]; suffix?: string }) {
  const totals = new Map<string, number>()
  for (const { category, amount } of items) {
    const key = category || UNCATEGORIZED
    totals.set(key, (totals.get(key) ?? 0) + amount)
  }
  const rows = [...totals.entries()].sort((a, b) => b[1] - a[1])
  const max = rows[0]?.[1] || 1

  return (
    <ul className="categories">
      {rows.map(([name, value]) => (
        <li key={name}>
          <div className="category-row">
            <span>{name}</span>
            <span>
              {formatEuro(value)}
              {suffix}
            </span>
          </div>
          <div className="bar">
            <div
              className="bar-fill"
              style={
                {
                  width: `${(value / max) * 100}%`,
                  '--hue': categoryHue(name === UNCATEGORIZED ? '' : name),
                } as CSSProperties
              }
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

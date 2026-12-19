import type { Expense } from '../types'

function cell(value: string): string {
  return /[;"\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/**
 * Storico in CSV per Excel in italiano: separatore ";", virgola decimale, date gg/mm/aaaa.
 * Il BOM iniziale fa riconoscere a Excel gli accenti (UTF-8).
 */
export function expensesToCSV(expenses: Expense[]): string {
  const header = ['Data', 'Descrizione', 'Importo', 'Categoria', 'Metodo di pagamento', 'Tipo', 'Note']
  const rows = expenses.map((e) => {
    const [y, m, d] = e.date.split('-')
    return [
      `${d}/${m}/${y}`,
      e.description,
      e.amount.toFixed(2).replace('.', ','),
      e.category,
      e.paymentMethod,
      e.source === 'subscription' ? 'Abbonamento' : 'Spesa',
      e.notes,
    ]
  })
  return '\uFEFF' + [header, ...rows].map((row) => row.map(cell).join(';')).join('\r\n') + '\r\n'
}

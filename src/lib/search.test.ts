import { describe, expect, it } from 'vitest'
import type { Expense } from '../types'
import { expensesToCSV } from './csv'
import { matchesExpense } from './search'

const e: Expense = {
  id: '1',
  date: '2026-12-03',
  amount: 14.99,
  description: 'Disney+',
  category: 'Streaming',
  paymentMethod: 'Visa …1234',
  notes: 'piano "famiglia"; condiviso',
  source: 'subscription',
}

describe('ricerca nello storico', () => {
  it('per importo e per testo, senza accenti', () => {
    expect(matchesExpense(e, '14,99')).toBe(true)
    expect(matchesExpense(e, '14')).toBe(true)
    expect(matchesExpense(e, '14,98')).toBe(false)
    expect(matchesExpense(e, 'disney visa')).toBe(true)
    expect(matchesExpense({ ...e, description: 'Caffè' }, 'caffe')).toBe(true)
  })
})

describe('CSV', () => {
  it('formato italiano con virgolette dove servono', () => {
    const lines = expensesToCSV([e]).replace('\uFEFF', '').trim().split('\r\n')
    expect(lines[0]).toBe('Data;Descrizione;Importo;Categoria;Metodo di pagamento;Tipo;Note')
    expect(lines[1]).toBe('03/12/2026;Disney+;14,99;Streaming;Visa …1234;Abbonamento;"piano ""famiglia""; condiviso"')
  })
})

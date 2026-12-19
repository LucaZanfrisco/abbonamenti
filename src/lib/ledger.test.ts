import { describe, expect, it } from 'vitest'
import type { AppData, Subscription } from '../types'
import { addDays } from './dates'
import { recordPayments, removeExpense, setSubscriptionActive, sumAmounts, updateSubscription } from './ledger'

const d = (s: string) => new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)))

function sub(over: Partial<Subscription> = {}): Subscription {
  return {
    id: 's1',
    name: 'Netflix',
    amount: 12.99,
    frequency: 'monthly',
    renewalAnchor: '2026-12-05',
    paymentMethod: 'Visa',
    category: 'Streaming',
    notes: '',
    cancelUrl: '',
    active: true,
    createdAt: '2026-11-01T10:00:00Z',
    ...over,
  }
}

const data = (s: Subscription): AppData => ({ subscriptions: [s], expenses: [] })
const dates = (d: AppData) => d.expenses.map((e) => e.date).sort()

describe('registrazione automatica dei pagamenti', () => {
  it('dal 1° gennaio: ricostruisce anche i mesi prima della data di riferimento', () => {
    const { data: out, created } = recordPayments(data(sub({ startDate: '2026-01-01' })), d('2026-12-19'))
    expect(created).toHaveLength(12)
    expect(dates(out)[0]).toBe('2026-01-05')
    expect(dates(out)[11]).toBe('2026-12-05')
    expect(out.subscriptions[0].recordedThrough).toBe('2026-12-19')
    const first = out.expenses[0]
    expect(first).toMatchObject({ id: 'sub:s1:2026-01-05', amount: 12.99, description: 'Netflix', category: 'Streaming', source: 'subscription', subscriptionId: 's1' })
  })

  it('un nuovo abbonamento senza primo addebito parte dalla data del prossimo rinnovo', () => {
    const s = sub({ renewalAnchor: '2026-12-28' })
    const { data: out, created } = recordPayments(data(s), d('2026-12-19'))
    expect(created).toHaveLength(0)
    expect(recordPayments(out, d('2026-12-28')).created.map((e) => e.date)).toEqual(['2026-12-28'])
  })

  it('senza novità restituisce lo stesso oggetto (niente render inutili)', () => {
    const once = recordPayments(data(sub({ startDate: '2026-01-01' })), d('2026-12-19')).data
    expect(recordPayments(once, d('2026-12-19')).data).toBe(once)
  })

  it('recupera gli addebiti dopo mesi senza aprire l\u2019app', () => {
    const s = sub({ startDate: '2026-01-01', recordedThrough: '2026-09-30' })
    expect(recordPayments(data(s), d('2026-12-19')).created.map((e) => e.date)).toEqual([
      '2026-10-05',
      '2026-11-05',
      '2026-12-05',
    ])
  })

  it('un pagamento eliminato non ricompare', () => {
    const once = recordPayments(data(sub({ startDate: '2026-01-01' })), d('2026-12-19')).data
    const without = removeExpense(once, 'sub:s1:2026-03-05')
    const later = recordPayments(without, addDays(d('2026-12-19'), 3)).data
    expect(dates(later)).not.toContain('2026-03-05')
    expect(later.expenses).toHaveLength(11)
  })

  it('usa il prezzo scontato fino alla fine dello sconto, poi il pieno', () => {
    const s = sub({ amount: 5, fullPrice: 10, discountEndsAt: '2026-10-31', startDate: '2026-09-01' })
    const out = recordPayments(data(s), d('2026-12-19')).data
    expect(out.expenses.map((e) => [e.date, e.amount])).toEqual([
      ['2026-09-05', 5],
      ['2026-10-05', 5],
      ['2026-11-05', 10],
      ['2026-12-05', 10],
    ])
  })

  it('modificare il prezzo non cambia i pagamenti già registrati', () => {
    const once = recordPayments(data(sub({ startDate: '2026-11-01' })), d('2026-12-19')).data
    const { id: _id, createdAt: _c, active: _a, recordedThrough: _r, ...input } = once.subscriptions[0]
    const edited = updateSubscription(once, 's1', { ...input, amount: 15.99 })
    const later = recordPayments(edited, d('2027-01-05')).data
    expect(later.expenses.map((e) => e.amount)).toEqual([12.99, 12.99, 15.99])
  })

  it('un abbonamento disattivato si ferma alla data di disattivazione', () => {
    const s = sub({ startDate: '2026-01-01', active: false, cancelledAt: '2026-04-20' })
    expect(dates(recordPayments(data(s), d('2026-12-19')).data)).toEqual([
      '2026-01-05',
      '2026-02-05',
      '2026-03-05',
      '2026-04-05',
    ])
  })

  it('riattivandolo non registra il periodo in cui era disattivato', () => {
    const s = sub({ startDate: '2026-01-01', active: false, cancelledAt: '2026-04-20' })
    const archived = recordPayments(data(s), d('2026-12-19')).data
    const reactivated = setSubscriptionActive(archived, 's1', true, d('2026-12-19'))
    const later = recordPayments(reactivated, d('2027-01-10')).data
    expect(dates(later).slice(-2)).toEqual(['2026-04-05', '2027-01-05'])
  })

  it('spostare in avanti il primo addebito toglie i pagamenti automatici precedenti', () => {
    const once = recordPayments(data(sub({ startDate: '2026-01-01' })), d('2026-12-19')).data
    const manual = { ...once, expenses: [...once.expenses, { id: 'm', date: '2026-02-01', amount: 3, description: 'Caffè', category: '', paymentMethod: '', notes: '', source: 'manual' as const }] }
    const { id: _id, createdAt: _c, active: _a, recordedThrough: _r, ...input } = manual.subscriptions[0]
    const out = updateSubscription(manual, 's1', { ...input, startDate: '2026-06-01' })
    expect(out.expenses.filter((e) => e.source === 'subscription').map((e) => e.date)[0]).toBe('2026-06-05')
    expect(out.expenses.some((e) => e.id === 'm')).toBe(true)
  })

  it('spostare indietro il primo addebito aggiunge i pagamenti mancanti', () => {
    const once = recordPayments(data(sub({ startDate: '2026-06-01' })), d('2026-12-19')).data
    const { id: _id, createdAt: _c, active: _a, recordedThrough: _r, ...input } = once.subscriptions[0]
    const out = recordPayments(updateSubscription(once, 's1', { ...input, startDate: '2026-04-01' }), d('2026-12-19')).data
    expect(dates(out)).toHaveLength(9)
    expect(dates(out)[0]).toBe('2026-04-05')
  })

  it('somma in centesimi senza errori di arrotondamento', () => {
    const e = (amount: number) => ({ id: String(amount), date: '2026-01-01', amount, description: '', category: '', paymentMethod: '', notes: '', source: 'manual' as const })
    expect(sumAmounts([e(0.1), e(0.2)])).toBe(0.3)
  })
})

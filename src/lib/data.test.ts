import { describe, expect, it } from 'vitest'
import { parseAppData, serializeAppData } from './data'

const today = new Date(2026, 11, 19)
const sub = { id: 'a', name: 'Netflix', amount: 12.99, frequency: 'monthly', renewalAnchor: '2026-12-05' }

describe('formato dati', () => {
  it('converte la versione 1: lo storico parte dal 1° gennaio', () => {
    const data = parseAppData({ version: 1, subscriptions: [sub] }, today)
    expect(data.expenses).toEqual([])
    expect(data.subscriptions[0].startDate).toBe('2026-01-01')
    expect(data.subscriptions[0].active).toBe(true)
  })

  it('accetta una lista semplice di abbonamenti', () => {
    expect(parseAppData([sub], today).subscriptions[0].startDate).toBe('2026-01-01')
  })

  it('la versione 2 non viene toccata e fa il giro completo', () => {
    const v2 = {
      version: 2,
      subscriptions: [{ ...sub, startDate: '2026-06-01', recordedThrough: '2026-12-18' }],
      expenses: [
        { id: 'x', date: '2026-12-01', amount: 40, description: 'Spesa', category: 'Spesa alimentare', paymentMethod: '', notes: '', source: 'manual' },
      ],
    }
    const data = parseAppData(v2, today)
    expect(data.subscriptions[0].startDate).toBe('2026-06-01')
    expect(parseAppData(JSON.parse(serializeAppData(data)), today)).toEqual(data)
  })

  it('scarta le spese con id doppio e rifiuta quelle non valide', () => {
    const e = { id: 'x', date: '2026-12-01', amount: 1 }
    expect(parseAppData({ version: 2, subscriptions: [], expenses: [e, e] }, today).expenses).toHaveLength(1)
    expect(() => parseAppData({ version: 2, subscriptions: [], expenses: [{ date: 'ieri', amount: 1 }] }, today)).toThrow(
      'Spesa n. 1 non valida',
    )
    expect(() => parseAppData({ foo: 1 }, today)).toThrow('Formato file non riconosciuto')
  })
})

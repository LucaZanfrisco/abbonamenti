import { describe, expect, it } from 'vitest'
import { monthKey, nextRenewal, occurrencesBetween, renewalsBetween, shiftMonth, toISODate } from './dates'

const iso = (dates: Date[]) => dates.map(toISODate)
const d = (s: string) => new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)))

describe('rinnovi', () => {
  it('fine mese: il 31 gennaio diventa 28 febbraio e torna al 31 marzo', () => {
    expect(iso(renewalsBetween('2026-01-31', 'monthly', d('2026-01-01'), d('2026-04-30')))).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ])
  })

  it('anno bisestile: annuale dal 29 febbraio', () => {
    expect(iso(renewalsBetween('2028-02-29', 'yearly', d('2028-01-01'), d('2032-12-31')))).toEqual([
      '2028-02-29',
      '2029-02-28',
      '2030-02-28',
      '2031-02-28',
      '2032-02-29',
    ])
  })

  it('una data di riferimento futura è il prossimo rinnovo', () => {
    expect(toISODate(nextRenewal('2026-12-28', 'weekly', d('2026-12-19')))).toBe('2026-12-28')
  })

  it('renewalsBetween non va prima della data di riferimento', () => {
    expect(iso(renewalsBetween('2026-03-10', 'monthly', d('2026-01-01'), d('2026-04-30')))).toEqual([
      '2026-03-10',
      '2026-04-10',
    ])
  })

  it('occurrencesBetween ricostruisce anche i rinnovi precedenti', () => {
    expect(iso(occurrencesBetween('2026-03-10', 'monthly', d('2026-01-01'), d('2026-04-30')))).toEqual([
      '2026-01-10',
      '2026-02-10',
      '2026-03-10',
      '2026-04-10',
    ])
    expect(iso(occurrencesBetween('2026-12-28', 'weekly', d('2026-12-01'), d('2026-12-19')))).toEqual([
      '2026-12-07',
      '2026-12-14',
    ])
    expect(iso(occurrencesBetween('2026-01-15', 'quarterly', d('2026-01-16'), d('2026-04-14')))).toEqual([])
  })

  it('mesi', () => {
    expect(monthKey(d('2026-12-19'))).toBe('2026-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
  })
})

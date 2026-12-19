import { useEffect, useRef, useState, type FormEvent } from 'react'
import { FREQUENCY_LABELS, type Frequency, type Subscription, type SubscriptionInput } from '../types'
import { addDays, formatDate, nextRenewal, parseISODate, startOfToday, toISODate } from '../lib/dates'
import { formatEuro, parseAmount } from '../lib/money'
import { DEFAULT_CATEGORIES } from '../lib/categories'

interface Props {
  /** Abbonamento da modificare; null per crearne uno nuovo. */
  editing: Subscription | null
  categories: string[]
  paymentMethods: string[]
  onSave: (input: SubscriptionInput) => void
  onClose: () => void
}

export function SubscriptionForm({ editing, categories, paymentMethods, onSave, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  // In modifica mostriamo il prossimo rinnovo calcolato, non la data di riferimento originale.
  const initialNext = editing ? toISODate(nextRenewal(editing.renewalAnchor, editing.frequency)) : ''

  const [name, setName] = useState(editing?.name ?? '')
  const [amount, setAmount] = useState(editing ? String(editing.amount).replace('.', ',') : '')
  const [frequency, setFrequency] = useState<Frequency>(editing?.frequency ?? 'monthly')
  const [renewal, setRenewal] = useState(initialNext || toISODate(startOfToday()))
  const [paymentMethod, setPaymentMethod] = useState(editing?.paymentMethod ?? '')
  const [category, setCategory] = useState(editing?.category ?? '')
  const [notes, setNotes] = useState(editing?.notes ?? '')
  const [cancelUrl, setCancelUrl] = useState(editing?.cancelUrl ?? '')
  const [discounted, setDiscounted] = useState(editing?.fullPrice !== undefined)
  const [fullPrice, setFullPrice] = useState(
    editing?.fullPrice !== undefined ? String(editing.fullPrice).replace('.', ',') : '',
  )
  const [discountEnd, setDiscountEnd] = useState(editing?.discountEndsAt ?? '')
  const [startDate, setStartDate] = useState(editing?.startDate ?? '')
  const [error, setError] = useState('')

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  const allCategories = Array.from(new Set([...DEFAULT_CATEGORIES, ...categories])).sort((a, b) =>
    a.localeCompare(b, 'it'),
  )

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const parsedAmount = parseAmount(amount)
    if (!name.trim()) return setError('Inserisci il nome')
    if (parsedAmount === null || parsedAmount <= 0) return setError('Importo non valido (es. 9,99)')
    if (!renewal) return setError('Inserisci la data del prossimo rinnovo')

    let parsedFullPrice: number | undefined
    if (discounted) {
      const value = parseAmount(fullPrice)
      if (value === null || value <= 0) return setError('Prezzo pieno non valido (es. 12,99)')
      if (parsedAmount !== null && value <= parsedAmount) {
        return setError('Il prezzo pieno deve essere più alto del prezzo scontato')
      }
      parsedFullPrice = Math.round(value * 100) / 100
    }

    let url = cancelUrl.trim()
    if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`

    // Se data e frequenza non sono cambiate, manteniamo la data di riferimento originale
    // per non perdere il giorno esatto del mese (es. il 31).
    const keepAnchor = editing && renewal === initialNext && frequency === editing.frequency

    onSave({
      name: name.trim(),
      amount: Math.round(parsedAmount * 100) / 100,
      frequency,
      renewalAnchor: keepAnchor ? editing.renewalAnchor : renewal,
      paymentMethod: paymentMethod.trim(),
      category: category.trim(),
      notes: notes.trim(),
      cancelUrl: url,
      // Valori espliciti (anche undefined) così, togliendo lo sconto, i vecchi dati vengono cancellati.
      fullPrice: parsedFullPrice,
      discountEndsAt: discounted && discountEnd ? discountEnd : undefined,
      // Vuoto = non cambiare (per un abbonamento nuovo: si parte dal prossimo rinnovo).
      startDate: startDate || undefined,
    })
  }

  return (
    <dialog ref={dialogRef} className="dialog" onClose={onClose} onCancel={onClose}>
      <form onSubmit={handleSubmit} className="form">
        <header className="dialog-header">
          <h2>{editing ? 'Modifica abbonamento' : 'Nuovo abbonamento'}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Chiudi">
            ✕
          </button>
        </header>

        <label className="field">
          <span>Nome *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="es. Netflix" autoFocus />
        </label>

        <div className="field-row">
          <label className="field">
            <span>{discounted ? 'Prezzo scontato (€) *' : 'Importo (€) *'}</span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              placeholder="9,99"
            />
          </label>
          <label className="field">
            <span>Frequenza *</span>
            <select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
              {Object.entries(FREQUENCY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="field">
          <span>Prossimo rinnovo *</span>
          <input type="date" value={renewal} onChange={(e) => setRenewal(e.target.value)} />
          <small>I rinnovi successivi vengono calcolati in automatico.</small>
        </label>

        <label className="field">
          <span>Primo addebito (per lo storico)</span>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <small>
            {editing
              ? 'Lo storico registra i pagamenti da questa data. Se la sposti in avanti, gli addebiti automatici precedenti vengono tolti.'
              : 'Se l’abbonamento è già attivo da tempo, indica quando è iniziato: lo storico registrerà anche i pagamenti passati. Vuoto = dal prossimo rinnovo.'}
          </small>
        </label>

        <fieldset className={`discount-box ${discounted ? 'open' : ''}`}>
          <label className="checkbox">
            <input type="checkbox" checked={discounted} onChange={(e) => setDiscounted(e.target.checked)} />
            <span>Sto pagando un prezzo scontato</span>
          </label>
          {discounted && (
            <>
              <div className="field-row">
                <label className="field">
                  <span>Prezzo pieno (€) *</span>
                  <input
                    value={fullPrice}
                    onChange={(e) => setFullPrice(e.target.value)}
                    inputMode="decimal"
                    placeholder="12,99"
                  />
                </label>
                <label className="field">
                  <span>Sconto valido fino al</span>
                  <input type="date" value={discountEnd} onChange={(e) => setDiscountEnd(e.target.value)} />
                </label>
              </div>
              <DiscountPreview
                renewal={renewal}
                frequency={frequency}
                discountEnd={discountEnd}
                amount={parseAmount(amount)}
                fullPrice={parseAmount(fullPrice)}
              />
            </>
          )}
        </fieldset>

        <div className="field-row">
          <label className="field">
            <span>Metodo di pagamento</span>
            <input
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              list="payment-methods"
              placeholder="es. Visa …1234, PayPal"
            />
            <datalist id="payment-methods">
              {paymentMethods.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </label>
          <label className="field">
            <span>Categoria</span>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              list="categories"
              placeholder="es. Streaming"
            />
            <datalist id="categories">
              {allCategories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
        </div>

        <label className="field">
          <span>Link per disdire</span>
          <input
            value={cancelUrl}
            onChange={(e) => setCancelUrl(e.target.value)}
            inputMode="url"
            placeholder="https://…"
          />
        </label>

        <label className="field">
          <span>Note</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="es. piano famiglia condiviso con…, account email…"
          />
        </label>

        {error && <p className="form-error">{error}</p>}

        <footer className="dialog-footer">
          <button type="button" className="button secondary" onClick={onClose}>
            Annulla
          </button>
          <button type="submit" className="button primary">
            {editing ? 'Salva' : 'Aggiungi'}
          </button>
        </footer>
      </form>
    </dialog>
  )
}

interface PreviewProps {
  renewal: string
  frequency: Frequency
  discountEnd: string
  amount: number | null
  fullPrice: number | null
}

/** Mostra quando scatterà il prezzo pieno, per controllare subito che la data sia giusta. */
function DiscountPreview({ renewal, frequency, discountEnd, amount, fullPrice }: PreviewProps) {
  if (!discountEnd) {
    return <small className="discount-preview">Senza data di fine, lo sconto viene considerato senza scadenza.</small>
  }
  if (!renewal) return null
  const firstFull = nextRenewal(renewal, frequency, addDays(parseISODate(discountEnd), 1))
  const price = fullPrice !== null ? formatEuro(fullPrice) : 'il prezzo pieno'
  const diff = amount !== null && fullPrice !== null && fullPrice > amount ? ` (+${formatEuro(fullPrice - amount)})` : ''
  return (
    <small className="discount-preview">
      Gli addebiti fino al {formatDate(parseISODate(discountEnd))} sono scontati. Dal{' '}
      <strong>{formatDate(firstFull)}</strong> pagherai <strong>{price}</strong>
      {diff}.
    </small>
  )
}

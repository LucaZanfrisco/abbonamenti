import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Expense, ExpenseInput } from '../types'
import { startOfToday, toISODate } from '../lib/dates'
import { parseAmount } from '../lib/money'

interface Props {
  /** Pagamento da modificare; null per una spesa nuova. */
  editing: Expense | null
  categories: string[]
  paymentMethods: string[]
  onSave: (input: ExpenseInput) => void
  onDelete: (expense: Expense) => void
  onClose: () => void
}

export function ExpenseForm({ editing, categories, paymentMethods, onSave, onDelete, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [amount, setAmount] = useState(editing ? String(editing.amount).replace('.', ',') : '')
  const [date, setDate] = useState(editing?.date ?? toISODate(startOfToday()))
  const [description, setDescription] = useState(editing?.description ?? '')
  const [category, setCategory] = useState(editing?.category ?? '')
  const [paymentMethod, setPaymentMethod] = useState(editing?.paymentMethod ?? '')
  const [notes, setNotes] = useState(editing?.notes ?? '')
  const [error, setError] = useState('')
  const fromSubscription = editing?.source === 'subscription'

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const parsed = parseAmount(amount)
    if (parsed === null || parsed <= 0) return setError('Importo non valido (es. 12,50)')
    if (!date) return setError('Inserisci la data')
    if (!description.trim()) return setError('Inserisci una descrizione')
    onSave({
      amount: Math.round(parsed * 100) / 100,
      date,
      description: description.trim(),
      category: category.trim(),
      paymentMethod: paymentMethod.trim(),
      notes: notes.trim(),
    })
  }

  const title = fromSubscription ? 'Addebito abbonamento' : editing ? 'Modifica spesa' : 'Nuova spesa'

  return (
    <dialog ref={dialogRef} className="dialog" onClose={onClose} onCancel={onClose}>
      <form onSubmit={handleSubmit} className="form">
        <header className="dialog-header">
          <h2>{title}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Chiudi">
            ✕
          </button>
        </header>

        {fromSubscription && (
          <p className="form-hint">
            Registrato in automatico dall'abbonamento. Le modifiche valgono solo per questo pagamento.
          </p>
        )}

        <div className="field-row">
          <label className="field">
            <span>Importo (€) *</span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              placeholder="12,50"
              autoFocus={!editing}
            />
          </label>
          <label className="field">
            <span>Data *</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>

        <label className="field">
          <span>Descrizione *</span>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="es. Spesa al supermercato, bolletta luce"
          />
        </label>

        <div className="field-row">
          <label className="field">
            <span>Categoria</span>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              list="expense-categories"
              placeholder={fromSubscription ? 'es. Streaming' : 'es. Spesa alimentare'}
            />
            <datalist id="expense-categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className="field">
            <span>Metodo di pagamento</span>
            <input
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              list="expense-payment-methods"
              placeholder="es. Bancomat, contanti"
            />
            <datalist id="expense-payment-methods">
              {paymentMethods.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </label>
        </div>

        <label className="field">
          <span>Note</span>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </label>

        {error && <p className="form-error">{error}</p>}

        <footer className="dialog-footer">
          {editing && (
            <button type="button" className="button danger push-left" onClick={() => onDelete(editing)}>
              Elimina
            </button>
          )}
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

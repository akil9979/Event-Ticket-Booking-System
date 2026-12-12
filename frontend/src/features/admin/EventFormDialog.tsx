import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { EventItem } from '../events/event.api'
import type { EventPayload } from './admin.api'

type EventFormDialogProps = {
  event: EventItem | null
  onClose: () => void
  onSave: (payload: EventPayload) => Promise<void>
}

const FORM_FIELDS = [
  ['eventCode', 'Event code', 'text'],
  ['name', 'Event name', 'text'],
  ['venue', 'Venue', 'text'],
  ['category', 'Category', 'text'],
  ['startsAt', 'Event date and time', 'datetime-local'],
  ['ticketPrice', 'Ticket price', 'number'],
] as const

function localDateTime(value?: string) {
  if (!value) return ''

  const date = new Date(value)
  const twoDigits = (number: number) => String(number).padStart(2, '0')

  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}T${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`
}

export function EventFormDialog({ event, onClose, onSave }: EventFormDialogProps) {
  const [values, setValues] = useState({
    eventCode: event?.eventCode ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? '',
    startsAt: localDateTime(event?.startsAt),
    ticketPrice: event?.ticketPrice ?? '',
    availableSeats: '',
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const firstInputRef = useRef<HTMLInputElement>(null)
  const editing = Boolean(event)

  useEffect(() => {
    firstInputRef.current?.focus()

    function handleKeyDown(keyboardEvent: KeyboardEvent) {
      if (keyboardEvent.key === 'Escape' && !saving) {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, saving])

  function change(name: keyof typeof values, value: string) {
    setValues({ ...values, [name]: value })
    setError('')
  }

  async function submit(formEvent: FormEvent) {
    formEvent.preventDefault()

    const hasMissingRequiredField =
      !values.eventCode ||
      !values.name ||
      !values.venue ||
      !values.category ||
      !values.startsAt ||
      !values.ticketPrice ||
      (!editing && values.availableSeats === '')

    if (hasMissingRequiredField) {
      setError('All required fields must be completed.')
      return
    }

    const seats = Number(values.availableSeats)
    if (!editing && (!Number.isInteger(seats) || seats < 0)) {
      setError('Available seats must be a whole number of zero or more.')
      return
    }

    if (Number(values.ticketPrice) < 0) {
      setError('Ticket price cannot be negative.')
      return
    }

    setSaving(true)
    try {
      await onSave({
        eventCode: values.eventCode,
        name: values.name,
        venue: values.venue,
        category: values.category,
        startsAt: new Date(values.startsAt).toISOString(),
        ticketPrice: values.ticketPrice,
        ...(!editing ? { availableSeats: seats } : {}),
      })
    } catch (err) {
      setError((err as Error).message)
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-form-title"
        onSubmit={submit}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h2 id="event-form-title" className="text-xl font-bold">
          {editing ? 'Edit Event' : 'Add Event'}
        </h2>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {FORM_FIELDS.map(([key, label, type], index) => (
            <label key={key} className="text-sm font-medium text-slate-700">
              {label}
              <input
                ref={index === 0 ? firstInputRef : undefined}
                aria-label={label}
                type={type}
                value={values[key]}
                onChange={(changeEvent) => change(key, changeEvent.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 p-2"
              />
            </label>
          ))}
          {!editing && (
            <label className="text-sm font-medium text-slate-700">
              Available seats
              <input
                aria-label="Available seats"
                type="number"
                value={values.availableSeats}
                onChange={(changeEvent) => change('availableSeats', changeEvent.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 p-2"
              />
            </label>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-4 text-sm text-rose-700">
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border px-4 py-2"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white"
          >
            {saving ? 'Saving…' : 'Save Event'}
          </button>
        </div>
      </form>
    </div>
  )
}

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Calendar, CheckCircle2, Loader2, MapPin, Minus, Plus, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Modal } from '../../components/Modal'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/AuthContext'
import { getCategoryImage } from '../events/categoryImages'
import type { EventItem } from '../events/event.api'
import {
  calculateTotalAmount,
  createBooking,
  formatInr,
  type BookingResponse,
} from './booking.api'

type BookingDialogProps = {
  event: EventItem
  onClose: () => void
  onSuccess: () => Promise<void> | void
}

export function BookingDialog({ event, onClose, onSuccess }: BookingDialogProps) {
  const navigate = useNavigate()
  const { user, sessionVersion, handleUnauthorized } = useAuth()
  const [quantityInput, setQuantityInput] = useState('1')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [confirmedBooking, setConfirmedBooking] = useState<BookingResponse | null>(null)
  const submittingRef = useRef(false)
  const quantityInputRef = useRef<HTMLInputElement | null>(null)

  const parsedQuantity = Number(quantityInput)
  const isWholePositive =
    quantityInput.trim() !== '' &&
    Number.isInteger(parsedQuantity) &&
    parsedQuantity >= 1 &&
    parsedQuantity <= event.availableSeats

  const displayedTotal = isWholePositive
    ? formatInr(calculateTotalAmount(event.ticketPrice, parsedQuantity))
    : formatInr('0.00')

  useEffect(() => {
    quantityInputRef.current?.focus()
  }, [])

  function adjustQuantity(delta: number) {
    const base = Number.isInteger(parsedQuantity) && parsedQuantity >= 1 ? parsedQuantity : 1
    const next = Math.min(event.availableSeats, Math.max(1, base + delta))
    setQuantityInput(String(next))
    setError('')
  }

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    if (submittingRef.current || !user) return

    if (!isWholePositive) {
      setError(`Enter a whole number between 1 and ${event.availableSeats}.`)
      return
    }

    const requestSessionVersion = sessionVersion
    submittingRef.current = true
    setSubmitting(true)
    setError('')

    try {
      const booking = await createBooking(event.id, parsedQuantity)
      setConfirmedBooking(booking)
      await onSuccess()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        if (handleUnauthorized(requestSessionVersion)) navigate('/login')
        return
      }
      setError((err as Error).message)
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  const categoryImage = getCategoryImage(event.category)

  return (
    <Modal labelledBy="booking-dialog-title" onClose={onClose} disableClose={submitting}>
      <div className="-mx-6 -mt-6 mb-5 aspect-[16/6] overflow-hidden rounded-t-2xl bg-indigo-950">
        <img
          src={categoryImage.src}
          alt={categoryImage.alt}
          className="h-full w-full object-cover"
        />
      </div>

      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="inline-block rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-700">
            {event.category}
          </span>
          <h2 id="booking-dialog-title" className="mt-2 text-xl font-bold text-slate-900">
            {event.name}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close dialog"
          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-3 space-y-1.5 text-sm text-slate-600">
        <p className="flex items-center gap-2">
          <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
          <span>{event.venue}</span>
        </p>
        <p className="flex items-center gap-2">
          <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
          <span>{new Date(event.startsAt).toLocaleString()}</span>
        </p>
      </div>

      {confirmedBooking ? (
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex items-center gap-2 font-semibold text-emerald-800">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>Booking Confirmed</span>
          </div>
          <p className="mt-2 text-sm text-emerald-900">
            Reserved {confirmedBooking.ticketQuantity}{' '}
            {confirmedBooking.ticketQuantity === 1 ? 'ticket' : 'tickets'} for{' '}
            <strong>{formatInr(confirmedBooking.totalPrice)}</strong>.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-4 w-full rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800"
          >
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm">
            <div>
              <span className="text-slate-500">Price per ticket</span>
              <p className="font-semibold text-slate-900">{formatInr(event.ticketPrice)}</p>
            </div>
            <div className="text-right">
              <span className="text-slate-500">Availability</span>
              <p className="font-semibold text-slate-900">
                {event.availableSeats} {event.availableSeats === 1 ? 'seat' : 'seats'} available
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="ticket-quantity" className="block text-sm font-medium text-slate-700">
              Ticket quantity
            </label>
            <div className="mt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => adjustQuantity(-1)}
                disabled={submitting || !isWholePositive || parsedQuantity <= 1}
                aria-label="Decrease quantity"
                className="rounded-xl border border-slate-300 p-2.5 text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                ref={quantityInputRef}
                id="ticket-quantity"
                type="number"
                min={1}
                max={event.availableSeats}
                step={1}
                value={quantityInput}
                onChange={(changeEvent) => {
                  setQuantityInput(changeEvent.target.value)
                  setError('')
                }}
                disabled={submitting}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-center text-base font-semibold text-slate-900 focus:border-violet-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => adjustQuantity(1)}
                disabled={
                  submitting || (isWholePositive && parsedQuantity >= event.availableSeats)
                }
                aria-label="Increase quantity"
                className="rounded-xl border border-slate-300 p-2.5 text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 pt-4">
            <span className="text-sm font-medium text-slate-600">Total price</span>
            <span className="text-xl font-bold text-slate-900">{displayedTotal}</span>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{submitting ? 'Booking…' : 'Confirm Booking'}</span>
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}

import { Loader2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { canCancelBooking } from './BookingCard'
import type { BookingHistoryItem } from './booking.api'

type CancelBookingDialogProps = {
  booking: BookingHistoryItem
  onClose: () => void
  onConfirm: (booking: BookingHistoryItem) => Promise<void>
}

export function CancelBookingDialog({ booking, onClose, onConfirm }: CancelBookingDialogProps) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const submittingRef = useRef(false)

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !submittingRef.current) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  async function handleConfirm() {
    if (submittingRef.current) return

    if (!canCancelBooking(booking)) {
      setError(
        'This booking can no longer be cancelled because the event has started or the booking is no longer confirmed.',
      )
      return
    }

    submittingRef.current = true
    setSubmitting(true)
    setError('')

    try {
      await onConfirm(booking)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={() => !submitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-booking-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="cancel-booking-title" className="text-xl font-bold text-slate-900">
              Cancel booking?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              This will cancel your reservation for <strong>{booking.event.name}</strong> (
              {booking.ticketQuantity} {booking.ticketQuantity === 1 ? 'ticket' : 'tickets'}). This
              action cannot be undone.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
          >
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700"
          >
            Keep Booking
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleConfirm()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? 'Cancelling…' : 'Confirm Cancellation'}
          </button>
        </div>
      </div>
    </div>
  )
}

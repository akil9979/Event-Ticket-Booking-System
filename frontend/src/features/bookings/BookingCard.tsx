import { Calendar, MapPin, ReceiptText, Ticket } from 'lucide-react'
import { formatInr, type BookingHistoryItem } from './booking.api'

type BookingCardProps = {
  booking: BookingHistoryItem
  onCancel: (booking: BookingHistoryItem) => void
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export function canCancelBooking(booking: BookingHistoryItem) {
  return booking.status === 'CONFIRMED' && new Date(booking.event.startsAt).getTime() > Date.now()
}

export function BookingCard({ booking, onCancel }: BookingCardProps) {
  const cancellable = canCancelBooking(booking)
  const badgeClasses =
    booking.status === 'CONFIRMED'
      ? 'rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700'
      : 'rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600'

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Booking</p>
          <h2 className="mt-1 text-lg font-bold text-slate-900">{booking.event.name}</h2>
        </div>
        <span className={badgeClasses}>{booking.status}</span>
      </div>

      <div className="mt-4 space-y-2 text-sm text-slate-600">
        <p className="flex gap-2">
          <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
          {booking.event.venue}
        </p>
        <p className="flex gap-2">
          <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
          {formatDateTime(booking.event.startsAt)}
        </p>
        <p className="flex gap-2">
          <Ticket className="h-4 w-4 shrink-0 text-slate-400" />
          {booking.ticketQuantity} {booking.ticketQuantity === 1 ? 'ticket' : 'tickets'}
        </p>
        <p className="flex gap-2">
          <ReceiptText className="h-4 w-4 shrink-0 text-slate-400" />
          Booked {formatDateTime(booking.bookedAt)}
        </p>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 border-y border-slate-100 py-4 text-sm">
        <div>
          <dt className="text-slate-500">Price per ticket</dt>
          <dd className="mt-1 font-semibold text-slate-900">{formatInr(booking.unitPrice)}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Booking total</dt>
          <dd className="mt-1 font-semibold text-slate-900">{formatInr(booking.totalPrice)}</dd>
        </div>
      </dl>

      {booking.cancelledAt && (
        <p className="mt-3 text-sm text-slate-500">
          Cancelled {formatDateTime(booking.cancelledAt)}
        </p>
      )}
      {cancellable && (
        <button
          type="button"
          onClick={() => onCancel(booking)}
          className="mt-4 w-full rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
        >
          Cancel Booking
        </button>
      )}
    </article>
  )
}

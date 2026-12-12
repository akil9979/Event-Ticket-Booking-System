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
      ? 'rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white'
      : 'rounded-md bg-slate-600 px-2.5 py-1 text-xs font-semibold text-white'

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition hover:border-violet-200 hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-violet-700">Booking</p>
            <h2 className="mt-1 text-lg font-bold text-slate-900">{booking.event.name}</h2>
          </div>
          <span className={badgeClasses}>{booking.status}</span>
        </div>

        <div className="mt-4 space-y-2 text-sm text-slate-600">
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <span>{booking.event.venue}</span>
          </p>
          <p className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <span>{formatDateTime(booking.event.startsAt)}</span>
          </p>
          <p className="flex items-center gap-2">
            <ReceiptText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <span>Booked {formatDateTime(booking.bookedAt)}</span>
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <div className="flex items-center gap-2 rounded-lg bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-700">
          <Ticket className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {booking.ticketQuantity} {booking.ticketQuantity === 1 ? 'ticket' : 'tickets'} •{' '}
            {formatInr(booking.unitPrice)} each
          </span>
        </div>

        <dl className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Price per ticket</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">{formatInr(booking.unitPrice)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Booking total</dt>
            <dd className="mt-0.5 font-bold text-slate-900">{formatInr(booking.totalPrice)}</dd>
          </div>
        </dl>

        {booking.cancelledAt && (
          <p className="text-xs text-slate-500">Cancelled {formatDateTime(booking.cancelledAt)}</p>
        )}
        {cancellable && (
          <button
            type="button"
            onClick={() => onCancel(booking)}
            className="w-full rounded-xl border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
          >
            Cancel Booking
          </button>
        )}
      </div>
    </article>
  )
}

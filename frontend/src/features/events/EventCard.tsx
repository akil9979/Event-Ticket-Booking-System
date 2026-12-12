import { Calendar, MapPin, Ticket } from 'lucide-react'
import { formatInr } from '../bookings/booking.api'
import { getCategoryImage } from './categoryImages'
import type { EventItem } from './event.api'

type EventCardProps = {
  event: EventItem
  onBook: (event: EventItem) => void
  actionLabel?: string
}

function getAvailabilityBadge(availableSeats: number, hasStarted: boolean) {
  if (hasStarted) {
    return { label: 'Event Started', classes: 'bg-slate-600 text-white' }
  }
  if (availableSeats === 0) {
    return { label: 'Sold out', classes: 'bg-rose-700 text-white' }
  }
  if (availableSeats <= 10) {
    return { label: 'Selling Fast', classes: 'bg-amber-600 text-white' }
  }
  return { label: 'Available', classes: 'bg-emerald-700 text-white' }
}

export function EventCard({ event, onBook, actionLabel = 'Book Tickets' }: EventCardProps) {
  const hasStarted = new Date(event.startsAt) <= new Date()
  const isDisabled = hasStarted || event.availableSeats === 0
  const badge = getAvailabilityBadge(event.availableSeats, hasStarted)
  const categoryImage = getCategoryImage(event.category)

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs transition duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-lg">
      <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
        <img
          src={categoryImage.src}
          alt={categoryImage.alt}
          loading="lazy"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h2 className="line-clamp-1 text-base font-bold text-slate-900">{event.name}</h2>

          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className={`rounded-md px-2 py-0.5 font-semibold ${badge.classes}`}>
              {badge.label}
            </span>
            <span className="font-medium text-slate-600">{event.category}</span>
            <span aria-hidden="true" className="text-slate-300">
              •
            </span>
            <b className="text-sm font-bold text-slate-900">{formatInr(event.ticketPrice)}</b>
          </div>

          <div className="mt-2.5 space-y-1 text-xs text-slate-500">
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="truncate">{event.venue}</span>
            </p>
            <p className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>{new Date(event.startsAt).toLocaleString()}</span>
            </p>
          </div>
        </div>

        <div className="mt-3.5 space-y-2.5">
          <p
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
              event.availableSeats === 0
                ? 'bg-rose-50 text-rose-700'
                : 'bg-violet-50 text-violet-700'
            }`}
          >
            <Ticket className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {event.availableSeats === 0
                ? 'No seats left'
                : `${event.availableSeats} ${event.availableSeats === 1 ? 'seat' : 'seats'} available`}
            </span>
          </p>

          <button
            type="button"
            disabled={isDisabled}
            onClick={() => onBook(event)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
          >
            <Ticket className="h-4 w-4" aria-hidden="true" />
            <span>{actionLabel}</span>
          </button>
        </div>
      </div>
    </article>
  )
}

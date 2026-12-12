import { Calendar, MapPin, Ticket } from 'lucide-react'
import eventCollage from '../../assets/event-collage.png'
import { formatInr } from '../bookings/booking.api'
import type { EventItem } from './event.api'

type EventCardProps = {
  event: EventItem
  onBook: (event: EventItem) => void
}

function getAvailabilityBadge(availableSeats: number, hasStarted: boolean) {
  if (hasStarted) {
    return { label: 'Event Started', classes: 'bg-slate-100 text-slate-600' }
  }
  if (availableSeats === 0) {
    return { label: 'Sold out', classes: 'bg-rose-50 text-rose-700' }
  }
  if (availableSeats <= 10) {
    return { label: 'Selling Fast', classes: 'bg-amber-50 text-amber-700' }
  }
  return { label: 'Available', classes: 'bg-emerald-50 text-emerald-700' }
}

function getCategoryImagePosition(category: string) {
  const normalized = category.toLowerCase()
  if (normalized.includes('sport')) return '50% 75%'
  if (normalized.includes('theatre')) return '90% 75%'
  if (normalized.includes('tech')) return '75% 25%'
  return '45% 25%'
}

export function EventCard({ event, onBook }: EventCardProps) {
  const hasStarted = new Date(event.startsAt) <= new Date()
  const isDisabled = hasStarted || event.availableSeats === 0
  const badge = getAvailabilityBadge(event.availableSeats, hasStarted)
  const imagePosition = getCategoryImagePosition(event.category)

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-indigo-100 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-xl">
      <div className="relative aspect-[16/8] overflow-hidden bg-indigo-950">
        <img
          src={eventCollage}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          style={{ objectPosition: imagePosition }}
        />
        <div className="absolute inset-0 bg-linear-to-t from-slate-950/60 via-transparent to-transparent" />
        <span className={`absolute bottom-3 right-3 rounded-full px-2.5 py-1 text-xs font-semibold ${badge.classes}`}>
          {badge.label}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-700">
              {event.category}
            </span>
          </div>

          <h2 className="mt-3 text-lg font-bold text-slate-900">{event.name}</h2>

          <div className="mt-2 space-y-1.5 text-sm text-slate-600">
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
              <span>{event.venue}</span>
            </p>
            <p className="flex items-center gap-2">
              <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
              <span>{new Date(event.startsAt).toLocaleString()}</span>
            </p>
          </div>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="flex items-baseline justify-between gap-2">
            <b className="text-lg font-bold text-slate-900">{formatInr(event.ticketPrice)}</b>
            <p className={event.availableSeats === 0 ? 'text-sm font-medium text-rose-600' : 'text-sm text-slate-600'}>
              {event.availableSeats === 0
                ? 'No seats left'
                : `${event.availableSeats} ${event.availableSeats === 1 ? 'seat' : 'seats'} available`}
            </p>
          </div>

          <button
            type="button"
            disabled={isDisabled}
            onClick={() => onBook(event)}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
          >
            <Ticket className="h-4 w-4" />
            <span>Book Tickets</span>
          </button>
        </div>
      </div>
    </article>
  )
}

import type { EventItem } from './event.api'

export function EventCard({ event }: { event: EventItem }) {
  return (
    <article className="rounded-2xl bg-white p-5 shadow">
      <span className="text-sm font-medium text-violet-700">{event.category}</span>
      <h2 className="mt-3 text-xl font-bold">{event.name}</h2>
      <p className="text-slate-600">{event.venue}</p>
      <p className="text-sm text-slate-500">{new Date(event.startsAt).toLocaleString()}</p>
      <b className="mt-2 block">₹{Number(event.ticketPrice).toLocaleString('en-IN')}</b>
      <p className={event.availableSeats === 0 ? 'text-rose-600' : 'text-slate-700'}>
        {event.availableSeats === 0 ? 'Sold out' : `${event.availableSeats} seats available`}
      </p>
    </article>
  )
}

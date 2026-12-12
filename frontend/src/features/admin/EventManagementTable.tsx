import { Pencil, Plus, Trash2 } from 'lucide-react'
import { formatInr } from '../bookings/booking.api'
import type { EventItem } from '../events/event.api'

type EventManagementTableProps = {
  events: EventItem[]
  onEdit: (event: EventItem) => void
  onSeats: (event: EventItem) => void
  onDelete: (event: EventItem) => void
}

const HEADINGS = [
  'Code',
  'Event',
  'Category',
  'Venue',
  'Date',
  'Price',
  'Seats',
  'Status',
  'Actions',
]

function getSeatStatus(availableSeats: number) {
  if (availableSeats === 0) return 'Sold out'
  if (availableSeats <= 10) return 'Selling Fast'
  return 'Available'
}

export function EventManagementTable({
  events,
  onEdit,
  onSeats,
  onDelete,
}: EventManagementTableProps) {
  return (
    <div
      className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm"
      tabIndex={0}
      aria-label="Event management table. Scroll horizontally to view all columns."
    >
      <table className="w-full min-w-[900px] text-left text-sm">
        <thead className="bg-slate-50 text-slate-600">
          <tr>
            {HEADINGS.map((heading) => (
              <th key={heading} className="px-4 py-3 font-semibold">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {events.map((event) => (
            <tr key={event.id} className="border-t border-slate-100">
              <td className="px-4 py-4 font-medium text-indigo-700">
                {event.eventCode ?? '—'}
              </td>
              <td className="px-4 py-4 font-semibold text-slate-900">{event.name}</td>
              <td className="px-4 py-4">{event.category}</td>
              <td className="px-4 py-4">{event.venue}</td>
              <td className="px-4 py-4">{new Date(event.startsAt).toLocaleString()}</td>
              <td className="px-4 py-4">{formatInr(event.ticketPrice)}</td>
              <td className="px-4 py-4">{event.availableSeats}</td>
              <td className="px-4 py-4">
                <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium">
                  {getSeatStatus(event.availableSeats)}
                </span>
              </td>
              <td className="px-4 py-4">
                <div className="flex gap-1">
                  <button
                    type="button"
                    aria-label={`Edit ${event.name}`}
                    title="Edit Event"
                    onClick={() => onEdit(event)}
                    className="rounded p-2 text-indigo-700 hover:bg-indigo-50"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Add seats to ${event.name}`}
                    title="Add Seats"
                    onClick={() => onSeats(event)}
                    className="rounded p-2 text-indigo-700 hover:bg-indigo-50"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${event.name}`}
                    title="Delete Event"
                    onClick={() => onDelete(event)}
                    className="rounded p-2 text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

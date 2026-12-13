import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Footer } from '../../components/Footer'
import { Navbar } from '../../components/Navbar'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/AuthContext'
import {
  EMPTY_FILTERS,
  fetchEvents,
  searchEvents,
  type EventFilterValues,
  type EventItem,
} from '../events/event.api'
import { EventFilters } from '../events/EventFilters'
import { AddSeatsDialog } from './AddSeatsDialog'
import { addSeats, createEvent, deleteEvent, updateEvent, type EventPayload } from './admin.api'
import { DeleteEventDialog } from './DeleteEventDialog'
import { EventFormDialog } from './EventFormDialog'
import { EventManagementTable } from './EventManagementTable'

export function AdminDashboardPage() {
  const { user, sessionVersion, handleUnauthorized } = useAuth()
  const navigate = useNavigate()
  const [events, setEvents] = useState<EventItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [filters, setFilters] = useState<EventFilterValues>(EMPTY_FILTERS)
  const [activeFilters, setActiveFilters] = useState<EventFilterValues | undefined>()
  const [formEvent, setFormEvent] = useState<EventItem | null | undefined>(undefined)
  const [seatsEvent, setSeatsEvent] = useState<EventItem | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null)

  async function load(appliedFilters = activeFilters) {
    if (!user) return

    const requestSessionVersion = sessionVersion
    setLoading(true)
    try {
      const data = appliedFilters
        ? await searchEvents(appliedFilters)
        : await fetchEvents()
      setEvents(data)
      setError('')
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        if (handleUnauthorized(requestSessionVersion)) navigate('/login')
        return
      }
      if (err instanceof ApiError && err.status === 403) {
        navigate('/events')
        return
      }
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [sessionVersion])

  function search(searchEvent: FormEvent<HTMLFormElement>) {
    searchEvent.preventDefault()
    setActiveFilters(filters)
    void load(filters)
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS)
    setActiveFilters(undefined)
    void load(undefined)
  }

  async function save(payload: EventPayload) {
    if (!user) return

    if (formEvent) {
      await updateEvent(formEvent.id, payload)
    } else {
      await createEvent(payload)
    }

    setFormEvent(undefined)
    setNotice(formEvent ? 'Event updated successfully.' : 'Event created successfully.')
    await load()
  }

  async function saveSeats(seats: number) {
    if (!user || !seatsEvent) return

    await addSeats(seatsEvent.id, seats)
    setSeatsEvent(null)
    setNotice('Seats added successfully.')
    await load()
  }

  async function remove() {
    if (!user || !deleteTarget) return

    await deleteEvent(deleteTarget.id)
    setDeleteTarget(null)
    setNotice('Event deleted successfully.')
    await load()
  }

  const soldOut = events.filter((event) => event.availableSeats === 0).length
  const seats = events.reduce((total, event) => total + event.availableSeats, 0)

  return (
    <main className="flex min-h-screen flex-col bg-[#faf9ff]">
      <Navbar />
      <section className="mx-auto min-h-[calc(100vh-7.5rem)] w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Event Management</h1>
            <p className="mt-2 text-slate-600">
              Manage upcoming events, pricing and seat availability.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFormEvent(null)}
            className="rounded-xl bg-violet-700 px-4 py-2.5 font-semibold text-white transition hover:bg-violet-800"
          >
            Add Event
          </button>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">Upcoming events</p>
            <p className="text-2xl font-bold">{events.length}</p>
          </div>
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">Available seats</p>
            <p className="text-2xl font-bold">{seats}</p>
          </div>
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">Sold-out events</p>
            <p className="text-2xl font-bold">{soldOut}</p>
          </div>
        </div>

        <EventFilters
          filters={filters}
          onChange={setFilters}
          onSubmit={search}
          onClear={clearFilters}
        />

        {notice && (
          <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-3 text-emerald-800">
            {notice}
          </p>
        )}

        {loading ? (
          <p className="p-10 text-center">Loading events…</p>
        ) : error ? (
          <div role="alert" className="mt-6 text-rose-700">
            {error}
            <button type="button" onClick={() => void load()} className="ml-3 underline">
              Retry
            </button>
          </div>
        ) : events.length === 0 ? (
          <p className="p-10 text-center text-slate-600">No upcoming events to manage.</p>
        ) : (
          <EventManagementTable
            events={events}
            onEdit={setFormEvent}
            onSeats={setSeatsEvent}
            onDelete={setDeleteTarget}
          />
        )}
      </section>

      {!loading && <Footer />}

      {formEvent !== undefined && (
        <EventFormDialog
          event={formEvent}
          onClose={() => setFormEvent(undefined)}
          onSave={save}
        />
      )}
      {seatsEvent && (
        <AddSeatsDialog
          event={seatsEvent}
          onClose={() => setSeatsEvent(null)}
          onSave={saveSeats}
        />
      )}
      {deleteTarget && (
        <DeleteEventDialog
          event={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDelete={remove}
        />
      )}
    </main>
  )
}

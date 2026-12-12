import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Navbar } from '../../components/Navbar'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/AuthContext'
import { BookingDialog } from '../bookings/BookingDialog'
import {
  EMPTY_FILTERS,
  fetchEvents,
  searchEvents,
  type EventFilterValues,
  type EventItem,
} from './event.api'
import { EventCard } from './EventCard'
import { EventFilters } from './EventFilters'

function hasInvalidRange(filters: EventFilterValues) {
  return (
    (filters.minPrice && Number(filters.minPrice) < 0) ||
    (filters.maxPrice && Number(filters.maxPrice) < 0) ||
    (filters.minPrice && filters.maxPrice && Number(filters.minPrice) > Number(filters.maxPrice)) ||
    (filters.startDate && filters.endDate && filters.startDate > filters.endDate)
  )
}

export function EventsPage() {
  const navigate = useNavigate()
  const { session, logout } = useAuth()
  const [events, setEvents] = useState<EventItem[]>([])
  const [filters, setFilters] = useState<EventFilterValues>(EMPTY_FILTERS)
  const [activeFilters, setActiveFilters] = useState<EventFilterValues | undefined>(undefined)
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const abortControllerRef = useRef<AbortController | null>(null)
  const requestIdRef = useRef(0)

  async function load(appliedFilters?: EventFilterValues) {
    if (!session) return

    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller
    const requestId = ++requestIdRef.current

    setLoading(true)
    try {
      const data = appliedFilters
        ? await searchEvents(session.token, appliedFilters, controller.signal)
        : await fetchEvents(session.token, controller.signal)

      if (controller.signal.aborted || requestId !== requestIdRef.current) return
      setEvents(data)
      setError('')
    } catch (err) {
      if (controller.signal.aborted || requestId !== requestIdRef.current) return
      if (err instanceof ApiError && err.status === 401) {
        logout()
        navigate('/login')
      } else {
        setError((err as Error).message)
      }
    } finally {
      if (!controller.signal.aborted && requestId === requestIdRef.current) {
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    void load()
    return () => abortControllerRef.current?.abort()
  }, [])

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (hasInvalidRange(filters)) {
      setError('Check your filter ranges.')
      return
    }
    setActiveFilters(filters)
    void load(filters)
  }

  function handleClear() {
    setFilters(EMPTY_FILTERS)
    setActiveFilters(undefined)
    void load()
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <Navbar />
      <section className="mx-auto max-w-6xl p-6">
        <h1 className="text-3xl font-bold text-slate-900">Discover upcoming events</h1>
        <EventFilters
          filters={filters}
          onChange={setFilters}
          onSubmit={handleSearch}
          onClear={handleClear}
        />
        {loading ? (
          <p className="p-10 text-center text-slate-600">Loading events…</p>
        ) : error ? (
          <p role="alert" className="p-10 text-center text-rose-600">
            {error}
          </p>
        ) : events.length === 0 ? (
          <p className="p-10 text-center text-slate-600">No upcoming events found.</p>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((eventItem) => (
              <EventCard key={eventItem.id} event={eventItem} onBook={setSelectedEvent} />
            ))}
          </div>
        )}
      </section>

      {selectedEvent && (
        <BookingDialog
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onSuccess={() => load(activeFilters)}
        />
      )}
    </main>
  )
}

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Navbar } from '../../components/Navbar'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/AuthContext'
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
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const abortControllerRef = useRef<AbortController | null>(null)
  const requestIdRef = useRef(0)

  async function load(activeFilters?: EventFilterValues) {
    if (!session) return

    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller
    const requestId = ++requestIdRef.current

    setLoading(true)
    try {
      const data = activeFilters
        ? await searchEvents(session.token, activeFilters, controller.signal)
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
    void load(filters)
  }

  function handleClear() {
    setFilters(EMPTY_FILTERS)
    void load()
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <Navbar />
      <section className="mx-auto max-w-6xl p-6">
        <h1 className="text-3xl font-bold">Discover upcoming events</h1>
        <EventFilters
          filters={filters}
          onChange={setFilters}
          onSubmit={handleSearch}
          onClear={handleClear}
        />
        {loading ? (
          <p className="p-10 text-center">Loading events…</p>
        ) : error ? (
          <p role="alert" className="p-10 text-center text-rose-600">
            {error}
          </p>
        ) : events.length === 0 ? (
          <p className="p-10 text-center">No upcoming events found.</p>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {events.map((eventItem) => (
              <EventCard key={eventItem.id} event={eventItem} />
            ))}
          </div>
        )}
      </section>
    </main>
  )
}

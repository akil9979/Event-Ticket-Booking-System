import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import eventCollage from '../../assets/event-collage.png'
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
  const [searchParams, setSearchParams] = useSearchParams()
  const { session, logout } = useAuth()

  const initialName = searchParams.get('name') ?? ''
  const initialCategory = searchParams.get('category') ?? ''
  const hasInitialHeaderFilters = Boolean(initialName || initialCategory)
  const initialFilters = hasInitialHeaderFilters
    ? { ...EMPTY_FILTERS, name: initialName, category: initialCategory }
    : EMPTY_FILTERS

  const [events, setEvents] = useState<EventItem[]>([])
  const [filters, setFilters] = useState<EventFilterValues>(initialFilters)
  const [activeFilters, setActiveFilters] = useState<EventFilterValues | undefined>(
    hasInitialHeaderFilters ? initialFilters : undefined,
  )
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
    void load(hasInitialHeaderFilters ? initialFilters : undefined)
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
    if (searchParams.size > 0) setSearchParams({}, { replace: true })
    void load()
  }

  function handleHeaderApply(nextName: string, nextCategory: string) {
    const nextFilters = { ...filters, name: nextName, category: nextCategory }
    setFilters(nextFilters)

    if (hasInvalidRange(nextFilters)) {
      setError('Check your filter ranges.')
      return
    }

    const hasAnyFilter = Object.values(nextFilters).some(Boolean)
    setActiveFilters(hasAnyFilter ? nextFilters : undefined)
    if (!hasAnyFilter && searchParams.size > 0) {
      setSearchParams({}, { replace: true })
    }
    void load(hasAnyFilter ? nextFilters : undefined)
  }

  function handleHeaderClear() {
    const nextFilters = { ...filters, name: '', category: '' }
    setFilters(nextFilters)

    const hasAdvancedFilters = Object.values(nextFilters).some(Boolean)
    if (hasAdvancedFilters) {
      if (hasInvalidRange(nextFilters)) {
        setError('Check your filter ranges.')
        return
      }
      setActiveFilters(nextFilters)
      void load(nextFilters)
    } else {
      setActiveFilters(undefined)
      if (searchParams.size > 0) setSearchParams({}, { replace: true })
      void load()
    }
  }

  return (
    <main className="page-enter min-h-screen bg-slate-50">
      <Navbar
        searchHandlers={{
          query: filters.name,
          category: filters.category,
          onQueryChange: (name) => setFilters((previous) => ({ ...previous, name })),
          onApply: handleHeaderApply,
          onClear: handleHeaderClear,
        }}
      />
      <section className="mx-auto max-w-6xl p-6">
        <div className="relative overflow-hidden rounded-3xl bg-indigo-950 px-6 py-10 text-white shadow-xl sm:px-10">
          <img
            src={eventCollage}
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-linear-to-r from-indigo-950 via-indigo-950/85 to-violet-900/40" />
          <div className="relative max-w-xl">
            <p className="text-sm font-semibold tracking-[0.2em] text-violet-200">
              EVENTLY EXPERIENCES
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Discover upcoming events
            </h1>
            <p className="mt-3 text-indigo-100">
              Find your next unforgettable live experience, conference or cultural moment.
            </p>
          </div>
        </div>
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

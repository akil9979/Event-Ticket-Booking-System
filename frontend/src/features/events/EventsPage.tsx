import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import eventCollage from '../../assets/event-collage.jpg'
import { Footer } from '../../components/Footer'
import { Navbar } from '../../components/Navbar'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/AuthContext'
import { BookingDialog } from '../bookings/BookingDialog'
import {
  EMPTY_FILTERS,
  fetchEvents,
  fromFilterSearchParams,
  hasInvalidFilterRange,
  searchEvents,
  toFilterSearchParams,
  type EventFilterValues,
  type EventItem,
} from './event.api'
import { EventCard } from './EventCard'

const CHIP_LABELS: Array<{ key: keyof EventFilterValues; label: string }> = [
  { key: 'name', label: 'Search' },
  { key: 'venue', label: 'Venue' },
  { key: 'category', label: 'Category' },
  { key: 'startDate', label: 'From' },
  { key: 'endDate', label: 'To' },
  { key: 'minPrice', label: 'Min ₹' },
  { key: 'maxPrice', label: 'Max ₹' },
]

export function EventsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user, sessionVersion, handleUnauthorized } = useAuth()

  const initialFilters = fromFilterSearchParams(searchParams)
  const hasInitialFilters = Object.values(initialFilters).some(Boolean)

  const [events, setEvents] = useState<EventItem[]>([])
  const [filters, setFilters] = useState<EventFilterValues>(initialFilters)
  const [activeFilters, setActiveFilters] = useState<EventFilterValues | undefined>(
    hasInitialFilters ? initialFilters : undefined,
  )
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const abortControllerRef = useRef<AbortController | null>(null)
  const requestIdRef = useRef(0)

  async function load(appliedFilters?: EventFilterValues) {
    if (!user) return

    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller
    const requestId = ++requestIdRef.current
    const requestSessionVersion = sessionVersion

    setLoading(true)
    try {
      const data = appliedFilters
        ? await searchEvents(appliedFilters, controller.signal)
        : await fetchEvents(controller.signal)

      if (controller.signal.aborted || requestId !== requestIdRef.current) return
      setEvents(data)
      setError('')
    } catch (err) {
      if (controller.signal.aborted || requestId !== requestIdRef.current) return
      if (err instanceof ApiError && err.status === 401) {
        if (handleUnauthorized(requestSessionVersion)) navigate('/login')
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
    void load(activeFilters)
    return () => abortControllerRef.current?.abort()
  }, [sessionVersion])

  function syncUrlAndLoad(nextFilters: EventFilterValues) {
    setFilters(nextFilters)

    if (hasInvalidFilterRange(nextFilters)) {
      setError('Check your filter ranges.')
      return
    }

    const params = toFilterSearchParams(nextFilters)
    setSearchParams(params, { replace: true })

    const hasAnyFilter = params.size > 0
    setActiveFilters(hasAnyFilter ? nextFilters : undefined)
    void load(hasAnyFilter ? nextFilters : undefined)
  }

  function handleClear() {
    setFilters(EMPTY_FILTERS)
    setActiveFilters(undefined)
    if (searchParams.size > 0) {
      setSearchParams({}, { replace: true })
    }
    void load()
  }

  function handleHeaderApply(nextName: string, nextCategory: string) {
    syncUrlAndLoad({ ...filters, name: nextName, category: nextCategory })
  }

  function handleHeaderClear() {
    syncUrlAndLoad({ ...filters, name: '', category: '' })
  }

  function removeSingleFilter(key: keyof EventFilterValues) {
    syncUrlAndLoad({ ...filters, [key]: '' })
  }

  const appliedChips = activeFilters
    ? CHIP_LABELS.filter(({ key }) => Boolean(activeFilters[key]))
    : []

  return (
    <main className="flex min-h-screen flex-col bg-[#faf9ff]">
      <Navbar
        searchHandlers={{
          query: filters.name,
          category: filters.category,
          onQueryChange: (name) => setFilters((previous) => ({ ...previous, name })),
          onApply: handleHeaderApply,
          onClear: handleHeaderClear,
        }}
        filterHandlers={{
          filters,
          activeCount: appliedChips.length,
          onApplyFilters: syncUrlAndLoad,
          onClearFilters: handleClear,
        }}
      />

      <section className="mx-auto min-h-[calc(100vh-7.5rem)] w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-indigo-950 px-6 py-8 text-white shadow-xl sm:px-10">
          <img
            src={eventCollage}
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-linear-to-r from-indigo-950 via-indigo-950/90 to-violet-900/50" />
          <div className="relative max-w-xl">
            <p className="text-xs font-semibold tracking-[0.2em] text-violet-200">
              EVENTLY EXPERIENCES
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Discover upcoming events
            </h1>
            <p className="mt-2 text-sm text-indigo-100 sm:text-base">
              Find your next unforgettable live experience, conference or cultural moment.
            </p>
          </div>
        </div>

        {appliedChips.length > 0 && activeFilters && (
          <div
            aria-label="Active filters"
            className="mt-5 flex flex-wrap items-center gap-2"
          >
            {appliedChips.map(({ key, label }) => (
              <span
                key={key}
                className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-medium text-violet-800"
              >
                <span>
                  {label}: {activeFilters[key]}
                </span>
                <button
                  type="button"
                  onClick={() => removeSingleFilter(key)}
                  aria-label={`Remove ${label} filter`}
                  className="rounded-full p-0.5 text-violet-600 hover:bg-violet-200/70"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={handleClear}
              className="text-xs font-semibold text-indigo-700 hover:underline"
            >
              Clear all filters
            </button>
          </div>
        )}

        {loading ? (
          <p className="p-10 text-center text-slate-600">Loading events…</p>
        ) : error ? (
          <p role="alert" className="p-10 text-center text-rose-600">
            {error}
          </p>
        ) : events.length === 0 ? (
          <p className="p-10 text-center text-slate-600">No upcoming events found.</p>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {events.map((eventItem) => (
              <EventCard key={eventItem.id} event={eventItem} onBook={setSelectedEvent} />
            ))}
          </div>
        )}
      </section>

      {!loading && <Footer />}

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

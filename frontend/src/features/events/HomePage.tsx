import { useEffect, useState } from 'react'
import { ArrowRight, ChevronDown, Sparkles } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import eventCollage from '../../assets/event-collage.jpg'
import { Footer } from '../../components/Footer'
import { Navbar } from '../../components/Navbar'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/AuthContext'
import { BookingDialog } from '../bookings/BookingDialog'
import { CATEGORY_EXPLORE_ITEMS } from './categoryImages'
import { EventCard } from './EventCard'
import { fetchEvents, type EventItem } from './event.api'

const FAQ_ITEMS = [
  {
    question: 'How do I book tickets on Evently?',
    answer:
      'Sign in to your account, choose an upcoming event with available seats, click Book Tickets, select your ticket quantity, and confirm your booking.',
  },
  {
    question: 'How can I search for events?',
    answer:
      'Use the header search bar for event names and categories, or click Filters beside the search bar to filter by venue, date range, and ticket price.',
  },
  {
    question: 'Where can I view my bookings?',
    answer:
      'Open My Bookings from the navigation bar to view your confirmed and cancelled reservations along with unit and total prices.',
  },
  {
    question: 'Can I cancel my booking?',
    answer:
      'Yes. Confirmed bookings for events that have not started yet can be cancelled from the My Bookings page, which immediately restores those seats.',
  },
  {
    question: 'What happens if an event is sold out?',
    answer:
      'Sold-out events display a Sold out badge with booking disabled unless additional seats are added or existing bookings are cancelled.',
  },
  {
    question: 'Can I book tickets after an event starts?',
    answer:
      'No. Once an event passes its scheduled start time, it is marked as Event Started and booking is disabled.',
  },
  {
    question: 'What happens if the event price changes after booking?',
    answer:
      'Confirmed bookings preserve the ticket price that applied when your reservation was created.',
  },
]

function groupCategoriesWithMinimumEvents(events: EventItem[]) {
  const grouped = new Map<string, EventItem[]>()

  for (const event of events) {
    const existing = grouped.get(event.category)
    if (existing) {
      existing.push(event)
    } else {
      grouped.set(event.category, [event])
    }
  }

  return Array.from(grouped.entries())
    .filter(([, items]) => items.length >= 2)
    .slice(0, 2)
}

export function HomePage() {
  const navigate = useNavigate()
  const {
    user,
    status,
    error: authError,
    retryAuth,
    sessionVersion,
    handleUnauthorized,
  } = useAuth()
  const [events, setEvents] = useState<EventItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null)

  async function loadUpcoming(signal?: AbortSignal) {
    if (status !== 'authenticated' || !user) return

    const requestSessionVersion = sessionVersion
    setLoading(true)
    try {
      const data = await fetchEvents(signal)
      if (signal?.aborted) return
      setEvents(data)
      setError('')
    } catch (err) {
      if (signal?.aborted) return
      if (err instanceof ApiError && err.status === 401) {
        if (handleUnauthorized(requestSessionVersion)) navigate('/login')
      } else {
        setError((err as Error).message)
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    if (status === 'loading') {
      setLoading(true)
      return
    }

    if (status !== 'authenticated' || !user) {
      setEvents([])
      setError('')
      setLoading(false)
      return
    }

    const controller = new AbortController()
    void loadUpcoming(controller.signal)
    return () => controller.abort()
  }, [status, sessionVersion])

  const featuredUpcoming = events.slice(0, 6)
  const categorySections = groupCategoriesWithMinimumEvents(events)

  return (
    <main className="flex min-h-screen flex-col bg-[#faf9ff]">
      <Navbar />

      <div className="mx-auto min-h-[calc(100vh-7.5rem)] w-full max-w-7xl flex-1 space-y-10 px-4 py-6 sm:px-6 sm:py-8">
        <section className="relative overflow-hidden rounded-3xl bg-indigo-950 px-6 py-10 text-white shadow-xl sm:px-10 sm:py-12">
          <img
            src={eventCollage}
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-linear-to-r from-indigo-950 via-indigo-950/90 to-violet-900/60" />

          <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wider text-violet-200 backdrop-blur-xs">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                LIVE EXPERIENCES
              </span>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Book seats for live events that move you
              </h1>
              <p className="mt-3 text-sm text-indigo-100 sm:text-base">
                Browse upcoming concerts, conferences, sports matches, and workshops with transparent
                pricing and real-time seat availability.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              {user ? (
                <Link
                  to="/events"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-indigo-950 transition hover:bg-indigo-50"
                >
                  <span>Explore Events</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : status === 'loading' ? null : (
                <>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-indigo-950 transition hover:bg-indigo-50"
                  >
                    <span>Sign in to Browse</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex items-center rounded-full border border-white/30 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
                  >
                    Create Account
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>

        <section aria-labelledby="explore-categories-heading">
          <div className="flex items-center justify-between gap-4">
            <h2 id="explore-categories-heading" className="text-2xl font-bold text-slate-900">
              Explore by Category
            </h2>
            {user && (
              <Link
                to="/events"
                className="text-sm font-semibold text-violet-700 hover:text-violet-900"
              >
                All events
              </Link>
            )}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {CATEGORY_EXPLORE_ITEMS.map((item) => (
              <Link
                key={item.category}
                to={user ? `/events?category=${encodeURIComponent(item.category)}` : '/login'}
                className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md"
              >
                <div className="aspect-[16/10] overflow-hidden bg-indigo-950">
                  <img
                    src={item.src}
                    alt={item.alt}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                </div>
                <p className="px-3 py-2.5 text-sm font-semibold text-slate-800">{item.label}</p>
              </Link>
            ))}
          </div>
        </section>

        {status === 'loading' ? (
          <p role="status" className="py-10 text-center text-slate-600">
            Checking session…
          </p>
        ) : status === 'error' ? (
          <div
            role="alert"
            className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center text-rose-700"
          >
            <h2 className="text-xl font-bold text-slate-900">Unable to verify your session</h2>
            <p className="mt-2 text-sm">{authError || 'Network error'}</p>
            <button
              type="button"
              onClick={() => void retryAuth()}
              className="mt-4 rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-800"
            >
              Retry
            </button>
          </div>
        ) : user ? (
          <>
            <section aria-labelledby="upcoming-events-heading">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 id="upcoming-events-heading" className="text-2xl font-bold text-slate-900">
                    Upcoming Events
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Live availability from upcoming scheduled events.
                  </p>
                </div>
                <Link
                  to="/events"
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-violet-300 hover:text-violet-700"
                >
                  <span>View All Events</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              {loading ? (
                <p className="py-10 text-center text-slate-600">Loading upcoming events…</p>
              ) : error ? (
                <div
                  role="alert"
                  className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-700"
                >
                  <p>{error}</p>
                  <button
                    type="button"
                    onClick={() => void loadUpcoming()}
                    className="mt-3 rounded-xl border border-rose-300 px-4 py-2 text-sm font-semibold"
                  >
                    Retry
                  </button>
                </div>
              ) : featuredUpcoming.length === 0 ? (
                <p className="py-10 text-center text-slate-600">No upcoming events found.</p>
              ) : (
                <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {featuredUpcoming.map((eventItem) => (
                    <EventCard key={eventItem.id} event={eventItem} onBook={setSelectedEvent} />
                  ))}
                </div>
              )}
            </section>

            {categorySections.map(([categoryName, items]) => (
              <section
                key={categoryName}
                aria-labelledby={`category-section-${categoryName}`}
              >
                <div className="flex items-center justify-between gap-4">
                  <h2
                    id={`category-section-${categoryName}`}
                    className="text-2xl font-bold text-slate-900"
                  >
                    {categoryName} Events
                  </h2>
                  <Link
                    to={`/events?category=${encodeURIComponent(categoryName)}`}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-violet-700 hover:text-violet-900"
                  >
                    <span>Explore {categoryName}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>

                <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {items.slice(0, 4).map((eventItem) => (
                    <EventCard key={eventItem.id} event={eventItem} onBook={setSelectedEvent} />
                  ))}
                </div>
              </section>
            ))}
          </>
        ) : (
          <section className="rounded-3xl border border-indigo-100 bg-white p-8 text-center shadow-sm">
            <h2 className="text-2xl font-bold text-slate-900">Sign in to view live events</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
              Event availability and booking details are protected. Sign in or create an account to
              browse upcoming events and book tickets.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                to="/login"
                className="rounded-full bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Create account
              </Link>
            </div>
          </section>
        )}

        <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-32">
          <h2 id="faq-heading" className="text-2xl font-bold text-slate-900">
            Frequently Asked Questions
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Clear answers about discovering events, booking seats, and managing cancellations.
          </p>

          <div className="mt-5 space-y-3">
            {FAQ_ITEMS.map((item) => (
              <details
                key={item.question}
                className="group rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs transition hover:border-violet-200"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-slate-900">
                  <span>{item.question}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-slate-500 transition group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </div>

      {status !== 'loading' && !loading && <Footer />}

      {selectedEvent && (
        <BookingDialog
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onSuccess={() => loadUpcoming()}
        />
      )}
    </main>
  )
}

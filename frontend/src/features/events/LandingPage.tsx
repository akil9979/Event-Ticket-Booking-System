import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  CalendarCheck2,
  IndianRupee,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Ticket,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import eventCollage from '../../assets/event-collage.jpg'
import { Footer } from '../../components/Footer'
import { Navbar } from '../../components/Navbar'
import { useAuth } from '../auth/AuthContext'
import { BookingDialog } from '../bookings/BookingDialog'
import { CATEGORY_EXPLORE_ITEMS } from './categoryImages'
import { EventCard } from './EventCard'
import { fetchEvents, fetchFeaturedEvents, type EventItem } from './event.api'

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Atomic Seat Protection',
    description:
      'Reservations update event inventory inside database transactions so two guests never book the same remaining seats.',
    pill: 'Concurrent booking safe',
    accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    icon: IndianRupee,
    title: 'Price-Locked Reservations',
    description:
      'Your confirmed booking locks the unit and total INR ticket price at checkout, even if upcoming event pricing changes later.',
    pill: 'Stored in ₹ at checkout',
    accent: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  {
    icon: SlidersHorizontal,
    title: 'Focused Search & Filters',
    description:
      'Find upcoming events by title, category, venue, date window, or price bounds directly from the top header bar.',
    pill: 'Live backend search',
    accent: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    icon: RotateCcw,
    title: 'Pre-Event Cancellations',
    description:
      'View confirmed and cancelled tickets anytime in My Bookings and cancel eligible upcoming bookings before start time.',
    pill: 'Instant seat release',
    accent: 'bg-amber-50 text-amber-700 border-amber-200',
  },
]

const STEPS = [
  {
    step: '01',
    title: 'Create your account',
    description: 'Register in seconds with your email and a secure password to unlock live event browsing.',
    ctaLabel: 'Create account',
    to: '/register',
  },
  {
    step: '02',
    title: 'Discover upcoming events',
    description: 'Browse music, sports, conferences, theatre, workshops, and cultural gatherings with real seat counts.',
    ctaLabel: 'Browse events',
    to: '/events',
  },
  {
    step: '03',
    title: 'Book & manage anytime',
    description: 'Pick your ticket quantity, confirm immediately, and track or cancel reservations in My Bookings.',
    ctaLabel: 'View bookings',
    to: '/my-bookings',
  },
]

function RevealSection({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(
    () =>
      typeof IntersectionObserver === 'undefined' ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches),
  )

  useEffect(() => {
    const element = ref.current
    if (!element || visible || typeof IntersectionObserver === 'undefined') {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.12 },
    )

    observer.observe(element)
    return () => observer.disconnect()
  }, [visible])

  return (
    <div ref={ref} className={`reveal-section ${visible ? 'is-visible' : ''} ${className}`}>
      {children}
    </div>
  )
}

export function LandingPage() {
  const navigate = useNavigate()
  const { session } = useAuth()
  const [scrollY, setScrollY] = useState(0)
  const [events, setEvents] = useState<EventItem[]>([])
  const [loadingEvents, setLoadingEvents] = useState(true)
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null)

  async function loadPreviewEvents(signal?: AbortSignal) {
    setLoadingEvents(true)
    try {
      const data = session
        ? await fetchEvents(session.token, signal)
        : await fetchFeaturedEvents(signal)
      if (!signal?.aborted) {
        setEvents(data.slice(0, 4))
      }
    } catch {
      if (!signal?.aborted) {
        setEvents([])
      }
    } finally {
      if (!signal?.aborted) {
        setLoadingEvents(false)
      }
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    void loadPreviewEvents(controller.signal)
    return () => controller.abort()
  }, [session?.token])

  function handleCardBook(eventItem: EventItem) {
    if (!session) {
      navigate('/login')
      return
    }
    setSelectedEvent(eventItem)
  }

  useEffect(() => {
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reducedMotion) return

    let frame = 0
    function handleScroll() {
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        setScrollY(Math.min(window.scrollY, 640))
        frame = 0
      })
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', handleScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  const musicHighlight = CATEGORY_EXPLORE_ITEMS[0]
  const conferenceHighlight = CATEGORY_EXPLORE_ITEMS[2]

  return (
    <div className="flex min-h-screen flex-col bg-[#faf9ff] text-slate-900">
      <Navbar />

      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-violet-100/80 bg-linear-to-b from-white via-[#faf9ff] to-[#f4f1ff]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/4 h-96 w-96 rounded-full bg-violet-200/40 blur-3xl"
            style={{ transform: `translate3d(0, ${scrollY * 0.12}px, 0)` }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 right-1/5 h-80 w-80 rounded-full bg-indigo-200/35 blur-3xl"
            style={{ transform: `translate3d(0, ${scrollY * -0.08}px, 0)` }}
          />

          <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3.5 py-1.5 text-xs font-semibold tracking-wider text-violet-700">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                LIVE SEAT RESERVATIONS
              </span>

              <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.25rem] lg:leading-[1.1]">
                Reserve unforgettable{' '}
                <span className="bg-linear-to-r from-violet-700 via-indigo-600 to-fuchsia-600 bg-clip-text text-transparent">
                  live experiences
                </span>
                , seat by seat.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Discover concerts, conferences, sports, workshops, theatre, and cultural events on
                Evently—with real-time availability, transparent INR pricing, and effortless ticket
                management.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                {session ? (
                  <>
                    <Link
                      to="/events"
                      className="inline-flex items-center gap-2 rounded-full bg-violet-700 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-violet-200 transition hover:-translate-y-0.5 hover:bg-violet-800"
                    >
                      <span>Explore Events</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      to="/my-bookings"
                      className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-2xs transition hover:border-violet-300 hover:text-violet-700"
                    >
                      <Ticket className="h-4 w-4 text-violet-700" aria-hidden="true" />
                      <span>My Bookings</span>
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      to="/register"
                      className="inline-flex items-center gap-2 rounded-full bg-violet-700 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-violet-200 transition hover:-translate-y-0.5 hover:bg-violet-800"
                    >
                      <span>Get Started</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      to="/login"
                      className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-2xs transition hover:border-violet-300 hover:text-violet-700"
                    >
                      <span>Sign in</span>
                    </Link>
                  </>
                )}
              </div>

              <div className="mt-8 flex flex-wrap gap-3 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/90 px-3 py-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  Atomic seat locking
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/90 px-3 py-1.5">
                  <IndianRupee className="h-3.5 w-3.5 text-violet-700" aria-hidden="true" />
                  Price-locked INR tickets
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/90 px-3 py-1.5">
                  <CalendarCheck2 className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
                  Pre-event cancellation
                </span>
              </div>
            </div>

            <div className="relative lg:col-span-6">
              <div
                className="relative overflow-hidden rounded-3xl border border-violet-200/80 bg-indigo-950 shadow-2xl"
                style={{ transform: `translate3d(0, ${scrollY * -0.04}px, 0)` }}
              >
                <img
                  src={eventCollage}
                  alt="Collage of live concerts, conferences, theatre performances, and cultural events"
                  className="aspect-[16/10] w-full object-cover opacity-90"
                />
                <div className="absolute inset-0 bg-linear-to-t from-slate-950/75 via-slate-950/15 to-transparent" />
                <div className="absolute inset-x-5 bottom-5 flex flex-wrap items-end justify-between gap-3 text-white">
                  <div>
                    <p className="text-xs font-semibold tracking-wider text-violet-200">
                      CURATED LIVE EXPERIENCES
                    </p>
                    <p className="mt-1 text-lg font-bold">Real-time seat availability</p>
                  </div>
                  <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white">
                    Live Inventory
                  </span>
                </div>
              </div>

              <div
                className="animate-float-slow mt-4 grid grid-cols-2 gap-3 sm:mt-0 sm:grid-cols-2 md:relative md:-mt-10 md:px-6"
                style={{ transform: `translate3d(0, ${scrollY * -0.07}px, 0)` }}
              >
                <div className="flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white/95 p-3 shadow-lg backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-violet-200">
                  <img
                    src={musicHighlight.src}
                    alt={musicHighlight.alt}
                    className="h-12 w-12 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">Concerts &amp; Music</p>
                    <p className="truncate text-xs font-medium text-violet-700">
                      Instant confirmation
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white/95 p-3 shadow-lg backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-violet-200">
                  <img
                    src={conferenceHighlight.src}
                    alt={conferenceHighlight.alt}
                    className="h-12 w-12 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">Summits &amp; Tech</p>
                    <p className="truncate text-xs font-medium text-emerald-700">
                      Price locked at booking
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-16">
          <RevealSection>
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-[0.2em] text-violet-700">WHY EVENTLY</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Built for confident booking
              </h2>
              <p className="mt-2 text-sm text-slate-600 sm:text-base">
                Every workflow—from filtering upcoming events to atomic ticket locking—is designed
                for clarity and accuracy.
              </p>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((feature) => {
                const Icon = feature.icon
                return (
                  <article
                    key={feature.title}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition duration-200 hover:-translate-y-1 hover:border-violet-300 hover:shadow-lg"
                  >
                    <div>
                      <div className="inline-flex rounded-xl bg-violet-50 p-2.5 text-violet-700 transition group-hover:bg-violet-700 group-hover:text-white">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <h3 className="mt-4 text-base font-bold text-slate-900">{feature.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        {feature.description}
                      </p>
                    </div>

                    <span
                      className={`mt-5 inline-flex w-fit rounded-full border px-2.5 py-1 text-xs font-semibold ${feature.accent}`}
                    >
                      {feature.pill}
                    </span>
                  </article>
                )
              })}
            </div>
          </RevealSection>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:pb-16">
          <RevealSection>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold tracking-[0.2em] text-violet-700">
                  UPCOMING PREVIEW
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  Upcoming Events
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {session
                    ? 'Live upcoming events ready to book right now.'
                    : 'Preview real upcoming events—sign in whenever you are ready to book tickets.'}
                </p>
              </div>
              <Link
                to={session ? '/events' : '/login'}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 transition hover:text-violet-900"
              >
                <span>{session ? 'View all events' : 'Sign in to book seats'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {loadingEvents ? (
              <p className="py-10 text-center text-sm text-slate-600">Loading upcoming events…</p>
            ) : events.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-2xs">
                <p className="text-sm text-slate-600">
                  No upcoming events are listed right now.{' '}
                  <Link
                    to={session ? '/events' : '/login'}
                    className="font-semibold text-violet-700 hover:underline"
                  >
                    {session ? 'Explore Events' : 'Sign in to check live schedules'}
                  </Link>
                </p>
              </div>
            ) : (
              <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {events.map((eventItem) => (
                  <EventCard
                    key={eventItem.id}
                    event={eventItem}
                    onBook={handleCardBook}
                    actionLabel={session ? 'Book Tickets' : 'Sign in to Book'}
                  />
                ))}
              </div>
            )}
          </RevealSection>
        </section>

        <section className="border-y border-slate-200/70 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-16">
            <RevealSection>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-bold tracking-[0.2em] text-violet-700">CATEGORIES</p>
                  <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                    Explore by Category
                  </h2>
                </div>
                <Link
                  to={session ? '/events' : '/login'}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 transition hover:text-violet-900"
                >
                  <span>{session ? 'Browse all events' : 'Sign in to browse'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                {CATEGORY_EXPLORE_ITEMS.map((item) => (
                  <Link
                    key={item.category}
                    to={session ? `/events?category=${encodeURIComponent(item.category)}` : '/login'}
                    className="group overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs transition duration-200 hover:-translate-y-1 hover:border-violet-300 hover:shadow-md"
                  >
                    <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                      <img
                        src={item.src}
                        alt={item.alt}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="flex items-center justify-between px-3.5 py-3">
                      <span className="text-sm font-semibold text-slate-900">{item.label}</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-violet-700"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                ))}
              </div>
            </RevealSection>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-16">
          <RevealSection>
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-[0.2em] text-violet-700">SIMPLE FLOW</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                How it works
              </h2>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {STEPS.map((item) => (
                <article
                  key={item.step}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs transition hover:border-violet-200 hover:shadow-md"
                >
                  <div>
                    <span className="inline-flex rounded-lg bg-violet-50 px-2.5 py-1 text-xs font-bold tracking-wider text-violet-700">
                      STEP {item.step}
                    </span>
                    <h3 className="mt-4 text-lg font-bold text-slate-900">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
                  </div>

                  <Link
                    to={session || item.to === '/register' ? item.to : '/login'}
                    className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 transition hover:text-violet-900"
                  >
                    <span>{item.ctaLabel}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </article>
              ))}
            </div>
          </RevealSection>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
          <RevealSection>
            <div className="relative overflow-hidden rounded-3xl bg-indigo-950 px-6 py-12 text-white shadow-xl sm:px-12">
              <img
                src={eventCollage}
                alt=""
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover opacity-30"
                style={{ transform: `scale(1.06) translate3d(0, ${(scrollY - 300) * 0.04}px, 0)` }}
              />
              <div className="absolute inset-0 bg-linear-to-r from-indigo-950 via-indigo-950/90 to-violet-900/75" />

              <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
                <div className="max-w-xl">
                  <p className="text-xs font-bold tracking-[0.2em] text-violet-200">EVENTLY</p>
                  <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
                    Ready to reserve your next seat?
                  </h2>
                  <p className="mt-2 text-sm text-indigo-100 sm:text-base">
                    Join Evently to browse upcoming shows, lock your ticket prices in INR, and
                    manage every reservation in one place.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Link
                    to={session ? '/events' : '/register'}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-indigo-950 shadow-sm transition hover:bg-violet-50"
                  >
                    <span>{session ? 'Explore Events' : 'Create free account'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to={session ? '/home' : '/login'}
                    className="inline-flex items-center rounded-full border border-white/30 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                  >
                    {session ? 'Go to Home' : 'Sign in'}
                  </Link>
                </div>
              </div>
            </div>
          </RevealSection>
        </section>
      </main>

      <Footer />

      {session && selectedEvent && (
        <BookingDialog
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onSuccess={() => loadPreviewEvents()}
        />
      )}
    </div>
  )
}

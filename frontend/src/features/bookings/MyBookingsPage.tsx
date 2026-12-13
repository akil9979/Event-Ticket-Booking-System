import { Loader2, Ticket } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Footer } from '../../components/Footer'
import { Navbar } from '../../components/Navbar'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/AuthContext'
import { BookingCard } from './BookingCard'
import { CancelBookingDialog } from './CancelBookingDialog'
import { cancelBooking, fetchMyBookings, type BookingHistoryItem } from './booking.api'

type Filter = 'ALL' | 'CONFIRMED' | 'CANCELLED'

export function MyBookingsPage() {
  const navigate = useNavigate()
  const { user, sessionVersion, handleUnauthorized } = useAuth()
  const [bookings, setBookings] = useState<BookingHistoryItem[]>([])
  const [filter, setFilter] = useState<Filter>('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedBooking, setSelectedBooking] = useState<BookingHistoryItem | null>(null)
  const [success, setSuccess] = useState('')

  async function loadBookings() {
    if (!user) return

    const requestSessionVersion = sessionVersion
    setLoading(true)
    try {
      const data = await fetchMyBookings()
      setBookings(data)
      setError('')
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        if (handleUnauthorized(requestSessionVersion)) navigate('/login')
        return
      }
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadBookings()
  }, [sessionVersion])

  async function handleCancellation(booking: BookingHistoryItem) {
    if (!user) return

    const requestSessionVersion = sessionVersion
    try {
      await cancelBooking(booking.id)
      setSelectedBooking(null)
      setSuccess('Booking cancelled successfully.')
      await loadBookings()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        if (handleUnauthorized(requestSessionVersion)) navigate('/login')
        return
      }
      throw err
    }
  }

  const confirmedCount = bookings.filter((booking) => booking.status === 'CONFIRMED').length
  const cancelledCount = bookings.filter((booking) => booking.status === 'CANCELLED').length
  const visibleBookings =
    filter === 'ALL' ? bookings : bookings.filter((booking) => booking.status === filter)
  const filters: Array<[Filter, number]> = [
    ['ALL', bookings.length],
    ['CONFIRMED', confirmedCount],
    ['CANCELLED', cancelledCount],
  ]

  return (
    <main className="flex min-h-screen flex-col bg-[#faf9ff]">
      <Navbar />
      <section className="mx-auto min-h-[calc(100vh-7.5rem)] w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">My Bookings</h1>
            <p className="mt-2 text-slate-600">
              Review your event reservations and manage upcoming plans.
            </p>
          </div>
          <Link
            to="/events"
            className="inline-flex items-center justify-center rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800"
          >
            Explore Events
          </Link>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">Total bookings</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{bookings.length}</p>
          </div>
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
            <p className="text-sm text-emerald-700">Confirmed</p>
            <p className="mt-1 text-2xl font-bold text-emerald-800">{confirmedCount}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-500">Cancelled</p>
            <p className="mt-1 text-2xl font-bold text-slate-700">{cancelledCount}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2" aria-label="Booking filters">
          {filters.map(([value, count]) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={
                filter === value
                  ? 'rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white'
                  : 'rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50'
              }
            >
              {value[0] + value.slice(1).toLowerCase()} ({count})
            </button>
          ))}
        </div>

        {success && (
          <p
            role="status"
            className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          >
            {success}
          </p>
        )}

        {loading ? (
          <div className="flex justify-center p-12 text-slate-600">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Loading bookings…
          </div>
        ) : error ? (
          <div
            role="alert"
            className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-700"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={() => void loadBookings()}
              className="mt-3 rounded-xl border border-rose-300 px-4 py-2 text-sm font-semibold"
            >
              Retry
            </button>
          </div>
        ) : bookings.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Ticket className="mx-auto h-10 w-10 text-indigo-400" />
            <h2 className="mt-4 text-lg font-bold text-slate-900">No bookings yet</h2>
            <p className="mt-2 text-sm text-slate-600">
              When you reserve an event, it will appear here.
            </p>
            <Link
              to="/events"
              className="mt-5 inline-flex rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white"
            >
              Explore Events
            </Link>
          </div>
        ) : visibleBookings.length === 0 ? (
          <p className="mt-10 text-center text-slate-600">
            No {filter.toLowerCase()} bookings found.
          </p>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {visibleBookings.map((booking) => (
              <BookingCard key={booking.id} booking={booking} onCancel={setSelectedBooking} />
            ))}
          </div>
        )}
      </section>

      {!loading && <Footer />}

      {selectedBooking && (
        <CancelBookingDialog
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
          onConfirm={handleCancellation}
        />
      )}
    </main>
  )
}

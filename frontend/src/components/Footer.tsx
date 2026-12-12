import { Ticket } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'

export function Footer() {
  const { session } = useAuth()

  return (
    <footer className="border-t border-slate-800 bg-slate-950 text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
        <div>
          <Link to={session ? '/home' : '/login'} className="inline-flex items-center gap-2 font-bold text-white">
            <span className="rounded-xl bg-linear-to-br from-indigo-600 to-violet-600 p-1.5 text-white">
              <Ticket className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="tracking-tight">Evently</span>
          </Link>
          <p className="mt-3 max-w-xs text-sm text-slate-400">
            Discover upcoming live events, reserve seats transparently, and manage your upcoming
            reservations in one place.
          </p>
        </div>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Navigation</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link to="/home" className="text-slate-300 transition hover:text-white">
                Home
              </Link>
            </li>
            <li>
              <Link to="/events" className="text-slate-300 transition hover:text-white">
                Explore Events
              </Link>
            </li>
            <li>
              <Link to="/my-bookings" className="text-slate-300 transition hover:text-white">
                My Bookings
              </Link>
            </li>
            {session?.user.role === 'ADMIN' && (
              <li>
                <Link to="/admin" className="text-slate-300 transition hover:text-white">
                  Admin Dashboard
                </Link>
              </li>
            )}
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
            Booking &amp; Help
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link to="/home#faq" className="text-slate-300 transition hover:text-white">
                Frequently Asked Questions
              </Link>
            </li>
            <li>
              <Link to="/home#faq" className="text-slate-300 transition hover:text-white">
                Booking &amp; Cancellation Policy
              </Link>
            </li>
          </ul>
          <p className="mt-3 text-xs text-slate-400">
            Confirmed bookings lock your ticket price at reservation time and can be cancelled
            before the event starts.
          </p>
        </div>
      </div>

      <div className="border-t border-slate-800/80">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-slate-400 sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} Evently. All rights reserved.</p>
          <p>Seat availability and pricing are verified live at confirmation.</p>
        </div>
      </div>
    </footer>
  )
}

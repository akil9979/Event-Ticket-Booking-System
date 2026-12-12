import { Compass, LayoutDashboard, LogOut, Ticket, User } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import { HeaderSearchBar, type HeaderSearchHandlers } from './HeaderSearchBar'

type NavbarProps = {
  searchHandlers?: HeaderSearchHandlers
}

function getTabClasses({ isActive }: { isActive: boolean }) {
  return `inline-flex shrink-0 items-center gap-2 border-b-2 px-1 py-3 text-sm font-medium transition ${
    isActive
      ? 'border-violet-600 text-violet-700'
      : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
  }`
}

export function Navbar({ searchHandlers }: NavbarProps) {
  const navigate = useNavigate()
  const { session, logout } = useAuth()

  function handleLogout() {
    logout()
    navigate('/login')
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 md:flex-nowrap md:gap-5">
        <Link
          to={session ? '/events' : '/login'}
          className="order-1 flex shrink-0 items-center gap-2 font-bold text-indigo-700"
        >
          <span className="rounded-xl bg-linear-to-br from-indigo-600 to-violet-600 p-1.5 text-white shadow-sm">
            <Ticket className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="tracking-tight">Evently</span>
        </Link>

        {session ? (
          <>
            <HeaderSearchBar searchHandlers={searchHandlers} />

            <div className="order-2 flex shrink-0 items-center gap-2 md:order-3 sm:gap-3">
              <div
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-700"
                title={session.user.name}
              >
                <User className="h-4 w-4 shrink-0 text-violet-600" aria-hidden="true" />
                <span className="max-w-24 truncate font-medium sm:max-w-36">
                  {session.user.name}
                </span>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Logout"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </>
        ) : (
          <Link
            to="/login"
            className="order-2 rounded-full bg-indigo-600 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Sign in
          </Link>
        )}
      </div>

      {session && (
        <div className="border-t border-slate-100 bg-white">
          <nav
            aria-label="Primary navigation"
            className="mx-auto flex max-w-7xl items-center gap-5 overflow-x-auto px-4 sm:gap-7 sm:px-6"
          >
            <NavLink to="/events" className={getTabClasses}>
              <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Explore Events</span>
            </NavLink>

            <NavLink to="/my-bookings" className={getTabClasses}>
              <Ticket className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>My Bookings</span>
            </NavLink>

            {session.user.role === 'ADMIN' && (
              <NavLink to="/admin" className={getTabClasses}>
                <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Admin Dashboard</span>
              </NavLink>
            )}
          </nav>
        </div>
      )}
    </header>
  )
}

import { useState, type FormEvent } from 'react'
import {
  Compass,
  Home,
  LayoutDashboard,
  LogOut,
  SlidersHorizontal,
  Ticket,
  User,
  X,
} from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import {
  EMPTY_FILTERS,
  hasInvalidFilterRange,
  toFilterSearchParams,
  type EventFilterValues,
} from '../features/events/event.api'
import { EventFilters } from '../features/events/EventFilters'
import { HeaderSearchBar, type HeaderSearchHandlers } from './HeaderSearchBar'
import { Modal } from './Modal'

export type NavbarFilterHandlers = {
  filters: EventFilterValues
  activeCount: number
  onApplyFilters: (nextFilters: EventFilterValues) => void
  onClearFilters: () => void
}

type NavbarProps = {
  searchHandlers?: HeaderSearchHandlers
  filterHandlers?: NavbarFilterHandlers
}

function getTabClasses({ isActive }: { isActive: boolean }) {
  return `inline-flex shrink-0 items-center gap-2 border-b-[3px] px-1 py-3 text-sm transition ${
    isActive
      ? 'border-violet-600 font-semibold text-violet-700'
      : 'border-transparent font-medium text-slate-600 hover:border-slate-300 hover:text-slate-900'
  }`
}

export function Navbar({ searchHandlers, filterHandlers }: NavbarProps) {
  const navigate = useNavigate()
  const { user, status, logout } = useAuth()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [draftFilters, setDraftFilters] = useState<EventFilterValues>(EMPTY_FILTERS)
  const [filterError, setFilterError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  async function handleLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    setLogoutError('')
    try {
      await logout()
      navigate('/login')
    } catch (err) {
      setLogoutError(err instanceof Error ? err.message : 'Logout failed. Please try again.')
    } finally {
      setLoggingOut(false)
    }
  }

  function openFilters() {
    setDraftFilters(filterHandlers?.filters ?? EMPTY_FILTERS)
    setFilterError('')
    setFiltersOpen(true)
  }

  function handleFilterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (hasInvalidFilterRange(draftFilters)) {
      setFilterError('Check your filter ranges.')
      return
    }

    setFilterError('')
    setFiltersOpen(false)

    if (filterHandlers) {
      filterHandlers.onApplyFilters(draftFilters)
      return
    }

    const params = toFilterSearchParams(draftFilters)
    const query = params.toString()
    navigate(`/events${query ? `?${query}` : ''}`)
  }

  function handleFilterClear() {
    setDraftFilters(EMPTY_FILTERS)
    setFilterError('')
    setFiltersOpen(false)

    if (filterHandlers) {
      filterHandlers.onClearFilters()
    }
  }

  const activeCount = filterHandlers?.activeCount ?? 0

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 md:flex-nowrap md:gap-4">
        <Link
          to={user ? '/home' : '/'}
          className="order-1 flex shrink-0 items-center gap-2 font-bold text-slate-900"
        >
          <span className="rounded-xl bg-violet-700 p-1.5 text-white shadow-2xs">
            <Ticket className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-lg tracking-tight">Evently</span>
        </Link>

        {status === 'loading' ? null : user ? (
          <>
            <div className="order-3 flex w-full items-center gap-2 md:order-2 md:max-w-2xl md:flex-1">
              <HeaderSearchBar searchHandlers={searchHandlers} />
              <button
                type="button"
                onClick={openFilters}
                aria-label="Filters"
                aria-expanded={filtersOpen}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:border-violet-300 hover:text-violet-700"
              >
                <SlidersHorizontal className="h-4 w-4 text-violet-600" aria-hidden="true" />
                <span>Filters</span>
                {activeCount > 0 && (
                  <span className="rounded-full bg-violet-600 px-1.5 py-0.5 text-xs font-semibold text-white">
                    {activeCount}
                  </span>
                )}
              </button>
            </div>

            <div className="order-2 flex shrink-0 items-center gap-2 md:order-3 sm:gap-3">
              <div
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm text-slate-800 shadow-2xs"
                title={user.name}
              >
                <User className="h-4 w-4 shrink-0 text-violet-700" aria-hidden="true" />
                <span className="max-w-24 truncate font-medium sm:max-w-36">
                  {user.name}
                </span>
              </div>

              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={loggingOut}
                aria-label="Logout"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 shadow-2xs transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">{loggingOut ? 'Logging out…' : 'Logout'}</span>
              </button>
            </div>
          </>
        ) : (
          <div className="order-2 flex items-center gap-2">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-sm font-semibold text-slate-800 shadow-2xs transition hover:border-violet-300 hover:text-violet-700"
            >
              <User className="h-4 w-4 text-slate-600" aria-hidden="true" />
              <span>Sign in</span>
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center rounded-full bg-violet-700 px-4 py-1.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-violet-800"
            >
              <span>Create account</span>
            </Link>
          </div>
        )}
      </div>

      {logoutError && (
        <div className="border-t border-rose-200 bg-rose-50 px-4 py-2 text-center text-sm text-rose-700">
          <p role="alert">{logoutError}</p>
        </div>
      )}

      {user && (
        <div className="border-t border-slate-100 bg-white">
          <nav
            aria-label="Primary navigation"
            className="mx-auto flex max-w-7xl items-center gap-5 overflow-x-auto px-4 sm:gap-7 sm:px-6"
          >
            <NavLink to="/home" className={getTabClasses}>
              <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Home</span>
            </NavLink>

            <NavLink to="/events" className={getTabClasses}>
              <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Explore Events</span>
            </NavLink>

            <NavLink to="/my-bookings" className={getTabClasses}>
              <Ticket className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>My Bookings</span>
            </NavLink>

            {user.role === 'ADMIN' && (
              <NavLink to="/admin" className={getTabClasses}>
                <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Admin Dashboard</span>
              </NavLink>
            )}
          </nav>
        </div>
      )}

      {filtersOpen && (
        <Modal
          labelledBy="filters-dialog-title"
          onClose={() => setFiltersOpen(false)}
          maxWidthClass="max-w-lg"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 id="filters-dialog-title" className="text-lg font-bold text-slate-900">
                Filter events
              </h2>
              <p className="text-sm text-slate-500">
                Narrow down upcoming events by venue, category, date range or price.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFiltersOpen(false)}
              aria-label="Close filters"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <EventFilters
            filters={draftFilters}
            onChange={(nextFilters) => {
              setDraftFilters(nextFilters)
              setFilterError('')
            }}
            onSubmit={handleFilterSubmit}
            onClear={handleFilterClear}
            error={filterError}
            compact
          />
        </Modal>
      )}
    </header>
  )
}

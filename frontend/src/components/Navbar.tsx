import { LogOut, Ticket } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'

export function Navbar() {
  const navigate = useNavigate()
  const { session, logout } = useAuth()

  function handleLogout() {
    logout()
    navigate('/login')
  }

  return (
    <header className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100/80 bg-white/90 px-4 py-3 shadow-sm backdrop-blur-md">
      <b className="flex items-center gap-2 text-indigo-700">
        <span className="rounded-xl bg-linear-to-br from-indigo-600 to-violet-600 p-1.5 text-white shadow-sm"><Ticket className="h-4 w-4" /></span>
        <span className="tracking-tight">Evently</span>
      </b>
      {session && (
        <nav aria-label="Account navigation" className="flex flex-wrap items-center justify-end gap-3">
          <NavLink
            to="/my-bookings"
            className={({ isActive }) => `text-sm font-medium ${isActive ? 'text-indigo-700' : 'text-slate-600 hover:text-slate-900'}`}
          >
            My Bookings
          </NavLink>
          {session.user.role === 'ADMIN' && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `text-sm font-medium ${isActive ? 'text-indigo-700' : 'text-slate-600 hover:text-slate-900'}`
              }
            >
              Admin Dashboard
            </NavLink>
          )}
          <span className="max-w-32 truncate text-sm text-slate-600" title={session.user.name}>
            {session.user.name}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Logout"
            className="rounded-lg p-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="inline" />
          </button>
        </nav>
      )}
    </header>
  )
}

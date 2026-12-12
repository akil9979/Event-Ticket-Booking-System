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
    <header className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 shadow-sm">
      <b className="flex items-center gap-2 text-indigo-700">
        <Ticket />
        Evently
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

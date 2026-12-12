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
    <header className="flex items-center justify-between bg-white p-4 shadow-sm">
      <b className="flex items-center gap-2 text-indigo-700">
        <Ticket />
        Evently
      </b>
      {session && (
        <span className="flex items-center gap-3">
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
          <span>{session.user.name}</span>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Logout"
            className="rounded-lg p-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="inline" />
          </button>
        </span>
      )}
    </header>
  )
}

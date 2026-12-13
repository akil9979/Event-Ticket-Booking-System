import { useState, type FormEvent } from 'react'
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck, Ticket } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import eventCollage from '../../assets/event-collage.jpg'
import { cookieLogin } from './auth.api'
import { useAuth } from './AuthContext'

export function LoginPage() {
  const navigate = useNavigate()
  const { status, login } = useAuth()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  if (status === 'authenticated') {
    return <Navigate to="/events" replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const email = String(formData.get('email') || '')
    const password = String(formData.get('password') || '')

    if (!email.includes('@') || password.length < 8) {
      setError('Please enter valid required information.')
      return
    }

    setError('')
    setBusy(true)
    try {
      const authenticatedUser = await cookieLogin({ email, password })
      login(authenticatedUser)
      navigate('/events')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#faf9ff] lg:grid lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-indigo-950 lg:block">
        <img src={eventCollage} alt="" className="h-full w-full object-cover opacity-80" />
        <div className="absolute inset-0 bg-linear-to-br from-indigo-950/95 via-violet-900/75 to-indigo-950/60" />

        <div className="absolute inset-x-12 top-10 flex items-center justify-between text-white">
          <Link to="/" className="inline-flex items-center gap-2 text-lg font-bold text-white">
            <span className="rounded-xl bg-white/15 p-2 backdrop-blur-xs">
              <Ticket className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>Evently</span>
          </Link>
        </div>

        <div className="absolute inset-x-12 bottom-14 max-w-lg text-white">
          <p className="text-xs font-bold tracking-[0.22em] text-violet-200">EVENTLY TICKETING</p>
          <h2 className="mt-3 text-4xl font-bold leading-tight text-white">
            Every great experience starts with a seat.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-indigo-100">
            Sign in to explore live events, lock your INR ticket prices at confirmation, and manage
            bookings anytime.
          </p>

          <div className="mt-6 flex flex-wrap gap-2.5 text-xs font-medium text-indigo-100">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 backdrop-blur-xs">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              Real-time seat locking
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 backdrop-blur-xs">
              Pre-event cancellation
            </span>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen items-center justify-center p-5 sm:p-8 lg:min-h-0">
        <div className="w-full max-w-md rounded-3xl border border-slate-200/90 bg-white p-7 shadow-xl sm:p-8">
          <div className="flex items-center justify-between gap-4">
            <Link to="/" className="inline-flex items-center gap-2 font-bold text-slate-900">
              <span className="rounded-xl bg-violet-700 p-1.5 text-white">
                <Ticket className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Evently</span>
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition hover:text-violet-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to home</span>
            </Link>
          </div>

          <h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Welcome back
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Enter your account credentials to continue to Evently.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 grid gap-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
                Email
              </label>
              <div className="relative mt-1.5">
                <Mail
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-violet-600 focus:ring-2 focus:ring-violet-100 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Minimum 8 characters"
                  minLength={8}
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-10 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-violet-600 focus:ring-2 focus:ring-violet-100 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
              >
                {error}
              </p>
            )}

            <button
              disabled={busy}
              className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{busy ? 'Please wait…' : 'Sign in'}</span>
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            <Link className="font-semibold text-violet-700 hover:text-violet-900" to="/register">
              Need an account? Register
            </Link>
          </p>
        </div>
      </div>
    </main>
  )
}

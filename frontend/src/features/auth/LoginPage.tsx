import { useState, type FormEvent } from 'react'
import { Ticket } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { loginUser } from './auth.api'
import { useAuth } from './AuthContext'
import eventCollage from '../../assets/event-collage.png'

export function LoginPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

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
      const session = await loginUser({ email, password })
      login(session)
      navigate('/events')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="min-h-screen bg-indigo-50 p-5 lg:grid lg:grid-cols-2 lg:p-0">
      <aside className="relative hidden overflow-hidden lg:block">
        <img src={eventCollage} alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-linear-to-br from-indigo-950/90 via-violet-900/65 to-transparent" />
        <div className="absolute inset-x-12 bottom-14 text-white">
          <p className="text-sm font-semibold tracking-[0.2em] text-violet-200">EVENTLY</p>
          <h2 className="mt-3 max-w-md text-4xl font-bold leading-tight">
            Every great experience starts with a seat.
          </h2>
        </div>
      </aside>
      <form
        onSubmit={handleSubmit}
        className="mx-auto mt-12 grid max-w-md gap-4 rounded-3xl border border-white bg-white p-8 shadow-xl lg:self-center"
      >
        <span className="flex items-center gap-2 font-bold text-indigo-700">
          <Ticket />
          Evently
        </span>
        <h1 className="text-3xl font-bold">Welcome back</h1>
        <label className="grid gap-1 text-sm">
          Email
          <input name="email" type="email" required className="w-full rounded-lg border p-2" />
        </label>
        <label className="grid gap-1 text-sm">
          Password
          <input
            name="password"
            type="password"
            minLength={8}
            required
            className="w-full rounded-lg border p-2"
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-rose-600">
            {error}
          </p>
        )}
        <button
          disabled={busy}
          className="rounded-lg bg-indigo-600 p-3 font-semibold text-white disabled:opacity-60"
        >
          {busy ? 'Please wait…' : 'Sign in'}
        </button>
        <Link className="text-sm text-indigo-700" to="/register">
          Need an account? Register
        </Link>
      </form>
    </main>
  )
}

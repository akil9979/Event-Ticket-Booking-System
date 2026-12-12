import { useState, type FormEvent } from 'react'
import { Ticket } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { registerUser } from './auth.api'

export function RegisterPage() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const name = String(formData.get('name') || '')
    const email = String(formData.get('email') || '')
    const password = String(formData.get('password') || '')
    const confirm = String(formData.get('confirm') || '')

    if (!name || !email.includes('@') || password.length < 8) {
      setError('Please enter valid required information.')
      return
    }

    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }

    setError('')
    setBusy(true)
    try {
      await registerUser({ name, email, password })
      navigate('/login')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 p-5">
      <form
        onSubmit={handleSubmit}
        className="mx-auto mt-12 grid max-w-md gap-4 rounded-3xl bg-white p-8 shadow-xl"
      >
        <span className="flex items-center gap-2 font-bold text-indigo-700">
          <Ticket />
          Evently
        </span>
        <h1 className="text-3xl font-bold">Create your account</h1>
        <label className="grid gap-1 text-sm">
          Name
          <input name="name" required className="w-full rounded-lg border p-2" />
        </label>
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
        <label className="grid gap-1 text-sm">
          Confirm password
          <input name="confirm" type="password" required className="w-full rounded-lg border p-2" />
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
          {busy ? 'Please wait…' : 'Create account'}
        </button>
        <Link className="text-sm text-indigo-700" to="/login">
          Already registered? Sign in
        </Link>
      </form>
    </main>
  )
}

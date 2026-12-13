import type { ReactNode } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status, error, retryAuth } = useAuth()

  if (status === 'loading') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf9ff] p-6">
        <p role="status" className="text-sm font-medium text-slate-600">
          Checking session…
        </p>
      </main>
    )
  }

  if (status === 'error') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf9ff] p-6">
        <div
          role="alert"
          className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm"
        >
          <h1 className="text-lg font-bold text-slate-900">Unable to verify your session</h1>
          <p className="mt-2 text-sm text-rose-700">{error || 'Network error'}</p>
          <div className="mt-4 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => void retryAuth()}
              className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-800"
            >
              Retry
            </button>
            <Link
              to="/login"
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Sign in
            </Link>
          </div>
        </div>
      </main>
    )
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

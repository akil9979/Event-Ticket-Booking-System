import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import { ProtectedRoute } from './ProtectedRoute'

function RequireAdmin({ children }: { children: ReactNode }) {
  const { user } = useAuth()

  if (user?.role !== 'ADMIN') {
    return <Navigate to="/events" replace />
  }

  return <>{children}</>
}

export function AdminRoute({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute>
      <RequireAdmin>{children}</RequireAdmin>
    </ProtectedRoute>
  )
}

import { createContext, useContext, useState, type ReactNode } from 'react'
import type { Session } from './auth.api'

const STORAGE_KEY = 'event-session'

type AuthContextValue = {
  session: Session | null
  login: (nextSession: Session) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function isTokenActive(token: string): boolean {
  const parts = token.split('.')
  if (parts.length !== 3 || !parts[1]) return false

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(base64)) as { exp?: unknown }
    return typeof payload.exp === 'number' && payload.exp * 1000 > Date.now()
  } catch {
    return false
  }
}

function isValidSession(value: unknown): value is Session {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  if (typeof record.token !== 'string' || !isTokenActive(record.token)) return false

  const user = record.user as Record<string, unknown> | undefined
  if (!user || typeof user !== 'object') return false

  return (
    typeof user.id === 'string' &&
    typeof user.name === 'string' &&
    typeof user.email === 'string' &&
    (user.role === 'USER' || user.role === 'ADMIN')
  )
}

function readSession(): Session | null {
  const raw = sessionStorage.getItem(STORAGE_KEY)
  if (!raw) return null

  try {
    const parsed: unknown = JSON.parse(raw)
    if (isValidSession(parsed)) return parsed
  } catch {
    // Fall through to remove malformed session
  }

  sessionStorage.removeItem(STORAGE_KEY)
  return null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(readSession)

  function login(nextSession: Session) {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(nextSession))
    setSession(nextSession)
  }

  function logout() {
    sessionStorage.removeItem(STORAGE_KEY)
    setSession(null)
  }

  return <AuthContext.Provider value={{ session, login, logout }}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}

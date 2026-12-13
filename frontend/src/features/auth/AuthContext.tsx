import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from './auth.api'

const STORAGE_KEY = 'event-session'

type AuthContextValue = {
  session: Session | null
  login: (nextSession: Session) => void
  logout: (expectedToken?: string) => boolean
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

function parseSession(raw: string | null): Session | null {
  if (!raw) return null

  try {
    const parsed: unknown = JSON.parse(raw)
    if (isValidSession(parsed)) return parsed
  } catch {
    // Treat malformed storage as an unauthenticated session.
  }

  return null
}

function readSession(): Session | null {
  const storedSession = parseSession(localStorage.getItem(STORAGE_KEY))
  if (storedSession) {
    sessionStorage.removeItem(STORAGE_KEY)
    return storedSession
  }

  if (localStorage.getItem(STORAGE_KEY) !== null) {
    localStorage.removeItem(STORAGE_KEY)
    sessionStorage.removeItem(STORAGE_KEY)
    return null
  }

  const legacySession = parseSession(sessionStorage.getItem(STORAGE_KEY))
  sessionStorage.removeItem(STORAGE_KEY)
  if (!legacySession) return null

  localStorage.setItem(STORAGE_KEY, JSON.stringify(legacySession))
  return legacySession
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(readSession)

  useEffect(() => {
    function syncSession(event: StorageEvent) {
      if (event.storageArea !== localStorage || (event.key !== STORAGE_KEY && event.key !== null)) {
        return
      }

      const nextSession = event.key === null ? null : parseSession(event.newValue)
      if (!nextSession && event.newValue !== null) {
        localStorage.removeItem(STORAGE_KEY)
      }

      sessionStorage.removeItem(STORAGE_KEY)
      setSession(nextSession)
    }

    window.addEventListener('storage', syncSession)
    return () => window.removeEventListener('storage', syncSession)
  }, [])

  function login(nextSession: Session) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSession))
    sessionStorage.removeItem(STORAGE_KEY)
    setSession(nextSession)
  }

  function logout(expectedToken?: string) {
    const storedSession = parseSession(localStorage.getItem(STORAGE_KEY))
    if (expectedToken && storedSession?.token !== expectedToken) return false

    localStorage.removeItem(STORAGE_KEY)
    sessionStorage.removeItem(STORAGE_KEY)
    setSession((currentSession) => {
      if (expectedToken && currentSession?.token !== expectedToken) return currentSession
      return null
    })
    return true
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

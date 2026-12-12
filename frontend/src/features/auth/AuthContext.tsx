import { createContext, useContext, useState, type ReactNode } from 'react'
import type { Session } from './auth.api'

const STORAGE_KEY = 'event-session'

type AuthContextValue = {
  session: Session | null
  login: (nextSession: Session) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function readSession(): Session | null {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null') as Session | null
  } catch {
    return null
  }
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

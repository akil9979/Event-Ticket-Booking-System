import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { ApiError } from '../../lib/api'
import { fetchCurrentUser, logoutUser, type User } from './auth.api'

const LEGACY_STORAGE_KEY = 'event-session'
const AUTH_CHANNEL_NAME = 'evently-auth'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error'

type AuthSyncMessage = {
  type: 'login' | 'logout'
}

type AuthContextValue = {
  user: User | null
  status: AuthStatus
  error: string | null
  sessionVersion: number
  login: (nextUser: User) => void
  logout: () => Promise<void>
  retryAuth: () => Promise<void>
  handleUnauthorized: (expectedVersion?: number) => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

function clearLegacyStorage() {
  localStorage.removeItem(LEGACY_STORAGE_KEY)
  sessionStorage.removeItem(LEGACY_STORAGE_KEY)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [error, setError] = useState<string | null>(null)
  const [sessionVersion, setSessionVersion] = useState(0)

  const authGenerationRef = useRef(0)
  const sessionVersionRef = useRef(0)
  const authAbortRef = useRef<AbortController | null>(null)
  const channelRef = useRef<BroadcastChannel | null>(null)

  const broadcastAuthChange = useCallback((type: AuthSyncMessage['type']) => {
    channelRef.current?.postMessage({ type } satisfies AuthSyncMessage)
  }, [])

  const applyAuthenticatedUser = useCallback((nextUser: User) => {
    sessionVersionRef.current += 1
    setSessionVersion(sessionVersionRef.current)
    setUser(nextUser)
    setStatus('authenticated')
    setError(null)
  }, [])

  const applyUnauthenticated = useCallback(() => {
    sessionVersionRef.current += 1
    setSessionVersion(sessionVersionRef.current)
    setUser(null)
    setStatus('unauthenticated')
    setError(null)
  }, [])

  const revalidateSession = useCallback(
    async (showLoading = true) => {
      authAbortRef.current?.abort()
      const controller = new AbortController()
      authAbortRef.current = controller
      const generation = ++authGenerationRef.current

      if (showLoading) {
        setStatus('loading')
        setError(null)
      }

      try {
        const currentUser = await fetchCurrentUser(controller.signal)
        if (controller.signal.aborted || generation !== authGenerationRef.current) {
          return
        }
        applyAuthenticatedUser(currentUser)
      } catch (err) {
        if (controller.signal.aborted || generation !== authGenerationRef.current) {
          return
        }

        if (err instanceof ApiError && err.status === 401) {
          applyUnauthenticated()
          return
        }

        if (showLoading) {
          setUser(null)
          setStatus('error')
          setError(err instanceof Error ? err.message : 'Unable to verify session')
        }
      }
    },
    [applyAuthenticatedUser, applyUnauthenticated],
  )

  useEffect(() => {
    clearLegacyStorage()

    const channel =
      typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(AUTH_CHANNEL_NAME) : null
    channelRef.current = channel

    if (channel) {
      channel.onmessage = (event: MessageEvent<AuthSyncMessage>) => {
        if (event.data?.type === 'login') {
          void revalidateSession(false)
          return
        }

        if (event.data?.type === 'logout') {
          authAbortRef.current?.abort()
          authGenerationRef.current += 1
          applyUnauthenticated()
        }
      }
    }

    void revalidateSession(true)

    return () => {
      authAbortRef.current?.abort()
      channel?.close()
      channelRef.current = null
    }
  }, [applyUnauthenticated, revalidateSession])

  const login = useCallback(
    (nextUser: User) => {
      authAbortRef.current?.abort()
      authGenerationRef.current += 1
      applyAuthenticatedUser(nextUser)
      broadcastAuthChange('login')
    },
    [applyAuthenticatedUser, broadcastAuthChange],
  )

  const logout = useCallback(async () => {
    await logoutUser()
    authAbortRef.current?.abort()
    authGenerationRef.current += 1
    applyUnauthenticated()
    broadcastAuthChange('logout')
  }, [applyUnauthenticated, broadcastAuthChange])

  const retryAuth = useCallback(async () => {
    await revalidateSession(true)
  }, [revalidateSession])

  const handleUnauthorized = useCallback(
    (expectedVersion?: number) => {
      if (expectedVersion !== undefined && expectedVersion !== sessionVersionRef.current) {
        return false
      }

      authAbortRef.current?.abort()
      authGenerationRef.current += 1
      applyUnauthenticated()
      return true
    },
    [applyUnauthenticated],
  )

  return (
    <AuthContext.Provider
      value={{ user, status, error, sessionVersion, login, logout, retryAuth, handleUnauthorized }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}

import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App'
import { AuthProvider, useAuth } from './AuthContext'

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

function makeUser(name = 'Ada Lovelace', role: 'USER' | 'ADMIN' = 'USER', id = 'u-1') {
  return {
    id,
    name,
    email: `${name.toLowerCase().replace(/\s+/g, '.')}@example.com`,
    role,
  }
}

function AuthState() {
  const { user, status } = useAuth()

  return (
    <div>
      <p>{user ? user.name : 'Signed out'}</p>
      <p>{status}</p>
    </div>
  )
}

describe('Authentication regression tests', () => {
  beforeEach(() => {
    sessionStorage.clear()
    localStorage.clear()
    window.history.pushState({}, '', '/register')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('validates mismatched passwords on registration without calling register API', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse({ message: 'Unauthorized' }, 401))
    const user = userEvent.setup()

    render(<App />)

    await user.type(screen.getByLabelText(/^name$/i), 'Ada Lovelace')
    await user.type(screen.getByLabelText(/^email$/i), 'ada@example.com')
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass123!')
    await user.type(screen.getByLabelText(/confirm password/i), 'DifferentPass123!')
    await user.click(screen.getByRole('button', { name: /create account/i }))

    expect(screen.getByRole('alert')).toHaveTextContent(/passwords do not match/i)
    expect(fetchSpy).not.toHaveBeenCalledWith('/api/auth/register', expect.anything())
  })

  it('submits valid registration and navigates to login', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse({ message: 'Unauthorized' }, 401))
      .mockReturnValueOnce(
        jsonResponse({ id: 'u-1', name: 'Ada Lovelace', email: 'ada@example.com', role: 'USER' }, 201),
      )
    const user = userEvent.setup()

    render(<App />)

    await user.type(screen.getByLabelText(/^name$/i), 'Ada Lovelace')
    await user.type(screen.getByLabelText(/^email$/i), 'ada@example.com')
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass123!')
    await user.type(screen.getByLabelText(/confirm password/i), 'StrongPass123!')
    await user.click(screen.getByRole('button', { name: /create account/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
    })

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/auth/register',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({
          name: 'Ada Lovelace',
          email: 'ada@example.com',
          password: 'StrongPass123!',
        }),
      }),
    )
  })

  it('displays API error when cookie login fails without storing session data', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse({ message: 'Unauthorized' }, 401))
      .mockReturnValueOnce(jsonResponse({ message: 'Invalid email or password' }, 401))
    window.history.pushState({}, '', '/login')
    const user = userEvent.setup()

    render(<App />)

    await user.type(screen.getByLabelText(/^email$/i), 'ada@example.com')
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPass123!')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('logs in with cookie-login, keeps tokens out of browser storage, and navigates to events', async () => {
    const loggedInUser = makeUser('Ada Lovelace', 'USER')
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse({ message: 'Unauthorized' }, 401))
      .mockReturnValueOnce(jsonResponse({ user: loggedInUser }))
      .mockReturnValueOnce(jsonResponse([]))

    window.history.pushState({}, '', '/login')
    const user = userEvent.setup()

    render(<App />)

    await user.type(screen.getByLabelText(/^email$/i), 'ada@example.com')
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass123!')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /discover upcoming events/i })).toBeInTheDocument()
    })
    expect(await screen.findByText(/no upcoming events found/i)).toBeInTheDocument()

    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      '/api/auth/cookie-login',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ email: 'ada@example.com', password: 'StrongPass123!' }),
      }),
    )
    expect(fetchSpy).toHaveBeenNthCalledWith(
      3,
      '/api/events',
      expect.objectContaining({ credentials: 'include' }),
    )
    expect(fetchSpy.mock.calls[2]?.[1]?.headers).not.toHaveProperty('Authorization')
    expect(localStorage.getItem('event-session')).toBeNull()
    expect(sessionStorage.getItem('event-session')).toBeNull()
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('waits during async /auth/me initialization without premature redirect or content flash, then restores session', async () => {
    let resolveMe!: (value: Response) => void
    const pendingMe = new Promise<Response>((resolve) => {
      resolveMe = resolve
    })
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(pendingMe)
      .mockReturnValueOnce(jsonResponse([]))

    window.history.pushState({}, '', '/events')
    render(<App />)

    expect(screen.getByText(/checking session/i)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /welcome back/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /discover upcoming events/i })).not.toBeInTheDocument()
    expect(fetchSpy).toHaveBeenCalledTimes(1)

    resolveMe(
      new Response(JSON.stringify(makeUser('Ada Lovelace', 'USER')), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    expect(await screen.findByRole('heading', { name: /discover upcoming events/i })).toBeInTheDocument()
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
  })

  it('shows recoverable error state on temporary /auth/me failure and restores session on retry', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockReturnValueOnce(jsonResponse(makeUser('Ada Lovelace', 'USER')))
      .mockReturnValueOnce(jsonResponse([]))

    window.history.pushState({}, '', '/events')
    const user = userEvent.setup()

    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to verify your session/i)
    expect(screen.queryByRole('heading', { name: /welcome back/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /retry/i }))

    expect(await screen.findByRole('heading', { name: /discover upcoming events/i })).toBeInTheDocument()
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
  })

  it('redirects unauthenticated visitors from /events to /login when /auth/me returns 401', async () => {
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse({ message: 'Unauthorized' }, 401))
    window.history.pushState({}, '', '/events')

    render(<App />)

    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
  })

  it('clears legacy storage tokens, restores cookie session, and logs out via /api/auth/logout', async () => {
    localStorage.setItem('event-session', JSON.stringify({ token: 'legacy-token' }))
    sessionStorage.setItem('event-session', JSON.stringify({ token: 'legacy-session-token' }))

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse(makeUser('Ada Lovelace', 'USER')))
      .mockReturnValueOnce(jsonResponse([]))
      .mockReturnValueOnce(jsonResponse({ message: 'Logged out' }))

    window.history.pushState({}, '', '/unknown-route')
    const user = userEvent.setup()

    render(<App />)

    expect(await screen.findByRole('heading', { name: /discover upcoming events/i })).toBeInTheDocument()
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(localStorage.getItem('event-session')).toBeNull()
    expect(sessionStorage.getItem('event-session')).toBeNull()

    await user.click(screen.getByRole('button', { name: /logout/i }))

    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenNthCalledWith(
      3,
      '/api/auth/logout',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    )
  })

  it('does not clear session or redirect when server logout fails', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse(makeUser('Ada Lovelace', 'USER')))
      .mockReturnValueOnce(jsonResponse([]))
      .mockReturnValueOnce(jsonResponse({ message: 'Logout unavailable' }, 500))

    window.history.pushState({}, '', '/events')
    const user = userEvent.setup()

    render(<App />)

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /logout/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Logout unavailable')
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /discover upcoming events/i })).toBeInTheDocument()
  })

  it('synchronizes a login from another tab by revalidating /api/auth/me without transmitting PII', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse({ message: 'Unauthorized' }, 401))
      .mockReturnValueOnce(jsonResponse(makeUser('Grace Hopper', 'USER', 'u-2')))

    render(
      <AuthProvider>
        <AuthState />
      </AuthProvider>,
    )

    expect(await screen.findByText('Signed out')).toBeInTheDocument()

    const otherTab = new BroadcastChannel('evently-auth')
    otherTab.postMessage({ type: 'login' })
    otherTab.close()

    expect(await screen.findByText('Grace Hopper')).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('synchronizes a logout from another tab without storing or transmitting session data', async () => {
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse(makeUser('Ada Lovelace', 'USER')))

    render(
      <AuthProvider>
        <AuthState />
      </AuthProvider>,
    )

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument()

    const otherTab = new BroadcastChannel('evently-auth')
    otherTab.postMessage({ type: 'logout' })
    otherTab.close()

    expect(await screen.findByText('Signed out')).toBeInTheDocument()
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('prevents a stale initial 401 from /api/auth/me from overwriting a newer cookie login', async () => {
    let resolveInitialMe!: (value: Response) => void
    const pendingMe = new Promise<Response>((resolve) => {
      resolveInitialMe = resolve
    })

    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(pendingMe)
      .mockReturnValueOnce(jsonResponse({ user: makeUser('Ada Lovelace', 'USER') }))
      .mockReturnValueOnce(jsonResponse([]))

    window.history.pushState({}, '', '/login')
    const user = userEvent.setup()

    render(<App />)

    await user.type(screen.getByLabelText(/^email$/i), 'ada@example.com')
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass123!')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    expect(await screen.findByRole('heading', { name: /discover upcoming events/i })).toBeInTheDocument()

    await act(async () => {
      resolveInitialMe(
        new Response(JSON.stringify({ message: 'Unauthorized' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    })

    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /discover upcoming events/i })).toBeInTheDocument()
  })

  it('ignores an older overlapping /api/auth/me response when a newer revalidation resolves first', async () => {
    let resolveFirstMe!: (value: Response) => void
    const firstPending = new Promise<Response>((resolve) => {
      resolveFirstMe = resolve
    })

    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(firstPending)
      .mockReturnValueOnce(jsonResponse(makeUser('Grace Hopper', 'USER', 'u-2')))

    render(
      <AuthProvider>
        <AuthState />
      </AuthProvider>,
    )

    const otherTab = new BroadcastChannel('evently-auth')
    otherTab.postMessage({ type: 'login' })
    otherTab.close()

    expect(await screen.findByText('Grace Hopper')).toBeInTheDocument()

    await act(async () => {
      resolveFirstMe(
        new Response(JSON.stringify(makeUser('Ada Lovelace', 'USER', 'u-1')), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    })

    expect(screen.getByText('Grace Hopper')).toBeInTheDocument()
    expect(screen.queryByText('Ada Lovelace')).not.toBeInTheDocument()
  })

  it('keeps the ADMIN role when restoring a cookie session', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse(makeUser('Ada Admin', 'ADMIN')))
      .mockReturnValueOnce(jsonResponse([]))
    window.history.pushState({}, '', '/admin')

    render(<App />)

    expect(await screen.findByRole('heading', { name: /event management/i })).toBeInTheDocument()
  })

  it('blocks USER role from /admin and redirects to /events', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse(makeUser('Ada Lovelace', 'USER')))
      .mockReturnValueOnce(jsonResponse([]))
    window.history.pushState({}, '', '/admin')

    render(<App />)

    expect(await screen.findByRole('heading', { name: /discover upcoming events/i })).toBeInTheDocument()
  })

  it('supports password visibility toggling and navigating back to the landing page on sign in and register', async () => {
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse({ message: 'Unauthorized' }, 401))
    window.history.pushState({}, '', '/register')
    const user = userEvent.setup()

    render(<App />)

    const registerPassword = screen.getByLabelText(/^password$/i)
    expect(registerPassword).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: /show password/i }))
    expect(registerPassword).toHaveAttribute('type', 'text')
    expect(screen.getByRole('link', { name: /back to home/i })).toHaveAttribute('href', '/')

    await user.click(screen.getByRole('link', { name: /already registered\? sign in/i }))

    const loginPassword = screen.getByLabelText(/^password$/i)
    expect(loginPassword).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: /show password/i }))
    expect(loginPassword).toHaveAttribute('type', 'text')
    expect(screen.getByRole('link', { name: /back to home/i })).toHaveAttribute('href', '/')
  })
})

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App'

function makeToken(expOffsetSeconds = 3600) {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = btoa(
    JSON.stringify({
      sub: '11111111-1111-4111-8111-111111111111',
      role: 'USER',
      exp: Math.floor(Date.now() / 1000) + expOffsetSeconds,
    }),
  )
  return `${header}.${payload}.signature`
}

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

describe('Authentication regression tests', () => {
  beforeEach(() => {
    sessionStorage.clear()
    window.history.pushState({}, '', '/register')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('validates mismatched passwords on registration without calling API', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const user = userEvent.setup()

    render(<App />)

    await user.type(screen.getByLabelText(/^name$/i), 'Ada Lovelace')
    await user.type(screen.getByLabelText(/^email$/i), 'ada@example.com')
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass123!')
    await user.type(screen.getByLabelText(/confirm password/i), 'DifferentPass123!')
    await user.click(screen.getByRole('button', { name: /create account/i }))

    expect(screen.getByRole('alert')).toHaveTextContent(/passwords do not match/i)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('submits valid registration and navigates to login', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(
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
        body: JSON.stringify({
          name: 'Ada Lovelace',
          email: 'ada@example.com',
          password: 'StrongPass123!',
        }),
      }),
    )
  })

  it('displays API error when login fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(
      jsonResponse({ message: 'Invalid email or password' }, 401),
    )
    window.history.pushState({}, '', '/login')
    const user = userEvent.setup()

    render(<App />)

    await user.type(screen.getByLabelText(/^email$/i), 'ada@example.com')
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPass123!')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
    expect(sessionStorage.getItem('event-session')).toBeNull()
  })

  it('logs in, persists session, and navigates to events dashboard', async () => {
    const token = makeToken()
    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(
        jsonResponse({
          token,
          user: { id: 'u-1', name: 'Ada Lovelace', email: 'ada@example.com', role: 'USER' },
        }),
      )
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

    expect(JSON.parse(sessionStorage.getItem('event-session') || 'null')).toEqual({
      token,
      user: { id: 'u-1', name: 'Ada Lovelace', email: 'ada@example.com', role: 'USER' },
    })
  })

  it('redirects unauthenticated visitors from /events to /login', () => {
    window.history.pushState({}, '', '/events')

    render(<App />)

    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
  })

  it('restores a valid session from sessionStorage and logs out cleanly', async () => {
    const token = makeToken()
    sessionStorage.setItem(
      'event-session',
      JSON.stringify({
        token,
        user: { id: 'u-1', name: 'Ada Lovelace', email: 'ada@example.com', role: 'USER' },
      }),
    )
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse([]))
    window.history.pushState({}, '', '/unknown-route')
    const user = userEvent.setup()

    render(<App />)

    expect(await screen.findByRole('heading', { name: /discover upcoming events/i })).toBeInTheDocument()
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /logout/i }))

    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
    expect(sessionStorage.getItem('event-session')).toBeNull()
  })

  it('rejects and clears an expired JWT session on startup', () => {
    const expiredToken = makeToken(-60)
    sessionStorage.setItem(
      'event-session',
      JSON.stringify({
        token: expiredToken,
        user: { id: 'u-1', name: 'Ada Lovelace', email: 'ada@example.com', role: 'USER' },
      }),
    )
    window.history.pushState({}, '', '/events')

    render(<App />)

    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
    expect(sessionStorage.getItem('event-session')).toBeNull()
  })

  it('rejects and clears malformed session data in sessionStorage', () => {
    sessionStorage.setItem('event-session', JSON.stringify({ token: 'not-a-jwt' }))
    window.history.pushState({}, '', '/events')

    render(<App />)

    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
    expect(sessionStorage.getItem('event-session')).toBeNull()
  })

  it('supports password visibility toggling and navigating back to the landing page on sign in and register', async () => {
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

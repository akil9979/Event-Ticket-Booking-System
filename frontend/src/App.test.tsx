import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

describe('Landing page route', () => {
  beforeEach(() => {
    sessionStorage.clear()
    window.history.pushState({}, '', '/')
  })

  it('shows the landing page at / with real CTAs, features, categories, and footer without calling protected APIs', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    render(<App />)

    expect(fetchSpy).not.toHaveBeenCalled()
    expect(
      screen.getByRole('heading', { name: /reserve unforgettable live experiences/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /get started/i })).toHaveAttribute('href', '/register')
    expect(screen.getByRole('heading', { name: /built for confident booking/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /explore by category/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /how it works/i })).toBeInTheDocument()

    const footer = screen.getByRole('contentinfo')
    expect(within(footer).getByRole('link', { name: /evently/i })).toHaveAttribute('href', '/')

    fetchSpy.mockRestore()
  })

  it('connects authenticated visitors on / to /events and /my-bookings', () => {
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
    const payload = btoa(
      JSON.stringify({
        sub: '11111111-1111-4111-8111-111111111111',
        role: 'USER',
        exp: 2_000_000_000,
      }),
    )
    sessionStorage.setItem(
      'event-session',
      JSON.stringify({
        token: `${header}.${payload}.signature`,
        user: {
          id: 'u-1',
          name: 'Ada Lovelace',
          email: 'ada@example.com',
          role: 'USER',
        },
      }),
    )

    render(<App />)

    const main = screen.getByRole('main')
    expect(within(main).getAllByRole('link', { name: /explore events/i })[0]).toHaveAttribute(
      'href',
      '/events',
    )
    expect(within(main).getByRole('link', { name: /my bookings/i })).toHaveAttribute(
      'href',
      '/my-bookings',
    )
  })
})

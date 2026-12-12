import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

const featuredEvents = [
  {
    id: 'evt-1',
    name: 'Indie Rock Night',
    venue: 'Blue Note Arena',
    category: 'Music',
    startsAt: '2027-05-10T18:30:00.000Z',
    ticketPrice: '799.00',
    availableSeats: 20,
  },
  {
    id: 'evt-2',
    name: 'TypeScript Summit',
    venue: 'Innovation Hub',
    category: 'Conference',
    startsAt: '2027-06-01T09:00:00.000Z',
    ticketPrice: '1500.00',
    availableSeats: 8,
  },
]

describe('Landing page route', () => {
  beforeEach(() => {
    sessionStorage.clear()
    window.history.pushState({}, '', '/')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows upcoming preview events on / and requires login before booking', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse(featuredEvents))
    const user = userEvent.setup()

    render(<App />)

    expect(
      screen.getByRole('heading', { name: /reserve unforgettable live experiences/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /get started/i })).toHaveAttribute('href', '/register')
    expect(screen.getByRole('heading', { name: /built for confident booking/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /explore by category/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /how it works/i })).toBeInTheDocument()

    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument()
    expect(screen.getByText('TypeScript Summit')).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(fetchSpy).toHaveBeenCalledWith('/api/events/featured', expect.any(Object))

    const footer = screen.getByRole('contentinfo')
    expect(within(footer).getByRole('link', { name: /evently/i })).toHaveAttribute('href', '/')

    const bookButtons = screen.getAllByRole('button', { name: /sign in to book/i })
    await user.click(bookButtons[0])

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('connects authenticated visitors on / to /events and /my-bookings', async () => {
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse(featuredEvents))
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

    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument()
    const main = screen.getByRole('main')
    expect(within(main).getAllByRole('link', { name: /explore events/i })[0]).toHaveAttribute(
      'href',
      '/events',
    )
    expect(within(main).getByRole('link', { name: /my bookings/i })).toHaveAttribute(
      'href',
      '/my-bookings',
    )
    expect(screen.getAllByRole('button', { name: /book tickets/i }).length).toBeGreaterThan(0)
  })
})

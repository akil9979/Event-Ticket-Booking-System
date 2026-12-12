import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'

function seedSession(role: 'USER' | 'ADMIN' = 'USER') {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = btoa(
    JSON.stringify({
      sub: '11111111-1111-4111-8111-111111111111',
      role,
      exp: 2_000_000_000,
    }),
  )
  const token = `${header}.${payload}.signature`

  sessionStorage.setItem(
    'event-session',
    JSON.stringify({
      token,
      user: {
        id: 'u-1',
        name: role === 'ADMIN' ? 'Ada Admin' : 'Ada Lovelace',
        email: 'ada@example.com',
        role,
      },
    }),
  )
  return token
}

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

const sampleEvent = {
  id: 'evt-1',
  eventCode: 'JAZZ-2027',
  name: 'Jazz Night',
  venue: 'Blue Note Arena',
  category: 'Music',
  startsAt: '2027-07-01T18:00:00.000Z',
  ticketPrice: '750.00',
  availableSeats: 20,
}

describe('Two-level Navbar and HeaderSearchBar', () => {
  beforeEach(() => {
    sessionStorage.clear()
    window.history.pushState({}, '', '/events')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders two-level navigation with Home, Explore Events, My Bookings, and role-based links', async () => {
    seedSession('USER')
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse([]))

    render(<App />)

    const nav = await screen.findByRole('navigation', { name: /primary navigation/i })
    const homeLink = within(nav).getByRole('link', { name: /^home$/i })
    const exploreLink = within(nav).getByRole('link', { name: /explore events/i })
    const bookingsLink = within(nav).getByRole('link', { name: /my bookings/i })

    expect(homeLink).toHaveAttribute('href', '/home')
    expect(exploreLink).toHaveAttribute('aria-current', 'page')
    expect(exploreLink.className).toContain('border-violet-600')
    expect(bookingsLink).not.toHaveAttribute('aria-current', 'page')
    expect(within(nav).queryByRole('link', { name: /admin dashboard/i })).not.toBeInTheDocument()
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
  })

  it('shows Admin Dashboard link with active state for ADMIN users', async () => {
    seedSession('ADMIN')
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse([]))
    window.history.pushState({}, '', '/admin')

    render(<App />)

    const nav = await screen.findByRole('navigation', { name: /primary navigation/i })
    const adminLink = within(nav).getByRole('link', { name: /admin dashboard/i })
    expect(adminLink).toHaveAttribute('aria-current', 'page')
    expect(adminLink.className).toContain('border-violet-600')
  })

  it('searches by name and category from the header while preserving advanced filters and clearing cleanly', async () => {
    seedSession('USER')
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse([]))
      .mockReturnValueOnce(jsonResponse([sampleEvent]))
      .mockReturnValueOnce(jsonResponse([sampleEvent]))
      .mockReturnValueOnce(jsonResponse([sampleEvent]))
      .mockReturnValueOnce(jsonResponse([]))

    const user = userEvent.setup()
    render(<App />)

    await screen.findByText(/no upcoming events found/i)

    await user.click(screen.getByRole('button', { name: /^filters$/i }))
    const filterDialog = screen.getByRole('dialog', { name: /filter events/i })
    await user.type(within(filterDialog).getByLabelText(/^venue$/i), 'Blue Note')
    await user.click(within(filterDialog).getByRole('button', { name: /apply filters/i }))
    await screen.findByText('Jazz Night')

    const headerInput = screen.getByPlaceholderText('Search for events, venues, and more...')
    const categorySelect = screen.getByLabelText(/search category/i)

    await user.selectOptions(categorySelect, 'Music')
    expect(fetchSpy).toHaveBeenNthCalledWith(
      3,
      '/api/events/search?venue=Blue+Note&category=Music',
      expect.any(Object),
    )

    await user.type(headerInput, 'Jazz')
    await user.click(screen.getByRole('button', { name: /submit search/i }))

    expect(fetchSpy).toHaveBeenNthCalledWith(
      4,
      '/api/events/search?name=Jazz&venue=Blue+Note&category=Music',
      expect.any(Object),
    )

    await user.click(screen.getByRole('button', { name: /clear search/i }))

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenNthCalledWith(
        5,
        '/api/events/search?venue=Blue+Note',
        expect.any(Object),
      )
    })
    expect(headerInput).toHaveValue('')
    expect(categorySelect).toHaveValue('')
  })

  it('navigates from My Bookings to Events and runs a single search without duplicate requests', async () => {
    seedSession('USER')
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse([]))
      .mockReturnValueOnce(jsonResponse([sampleEvent]))

    window.history.pushState({}, '', '/my-bookings')
    const user = userEvent.setup()
    render(<App />)

    await screen.findByText(/no bookings yet/i)

    await user.selectOptions(screen.getByLabelText(/search category/i), 'Music')
    await user.type(
      screen.getByPlaceholderText('Search for events, venues, and more...'),
      'Jazz{Enter}',
    )

    expect(await screen.findByText('Jazz Night')).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      '/api/events/search?name=Jazz&category=Music',
      expect.any(Object),
    )

    const nav = screen.getByRole('navigation', { name: /primary navigation/i })
    expect(within(nav).getByRole('link', { name: /explore events/i })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })
})

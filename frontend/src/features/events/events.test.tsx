import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App'

function makeToken(
  expOffsetSeconds = 3600,
  subject = '11111111-1111-4111-8111-111111111111',
) {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = btoa(
    JSON.stringify({
      sub: subject,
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

function seedSession(token = makeToken()) {
  sessionStorage.setItem(
    'event-session',
    JSON.stringify({
      token,
      user: { id: 'u-1', name: 'Ada Lovelace', email: 'ada@example.com', role: 'USER' },
    }),
  )
  return token
}

describe('Event discovery and filtering regression tests', () => {
  beforeEach(() => {
    sessionStorage.clear()
    window.history.pushState({}, '', '/events')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows loading state and renders upcoming events including sold-out status', async () => {
    const token = seedSession()
    let resolveEvents!: (value: Response) => void
    const pending = new Promise<Response>((resolve) => {
      resolveEvents = resolve
    })
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(pending)

    render(<App />)

    expect(screen.getByText(/loading events/i)).toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()

    resolveEvents(
      new Response(
        JSON.stringify([
          {
            id: 'e-1',
            name: 'Indie Rock Night',
            venue: 'Blue Note Arena',
            category: 'Music',
            startsAt: '2027-05-10T18:30:00.000Z',
            ticketPrice: '1500.00',
            availableSeats: 42,
          },
          {
            id: 'e-2',
            name: 'Tech Summit',
            venue: 'Convention Hall',
            category: 'Conference',
            startsAt: '2027-06-01T09:00:00.000Z',
            ticketPrice: '2500',
            availableSeats: 0,
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    const indieCard = (await screen.findByText('Indie Rock Night')).closest('article')!
    expect(within(indieCard).getByText('Blue Note Arena')).toBeInTheDocument()
    expect(within(indieCard).getByText('Music')).toBeInTheDocument()
    expect(within(indieCard).getByText('42 seats available')).toBeInTheDocument()
    expect(screen.getByText('Tech Summit')).toBeInTheDocument()
    expect(screen.getByText('Sold out')).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/events',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: `Bearer ${token}` }),
      }),
    )
  })

  it('renders empty state when no events are returned', async () => {
    seedSession()
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse([]))

    render(<App />)

    expect(await screen.findByText(/no upcoming events found/i)).toBeInTheDocument()
  })

  it('renders error state when loading events fails', async () => {
    seedSession()
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse({ message: 'Server error' }, 500))

    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Server error')
  })

  it('submits all search and filter parameters and clears filters', async () => {
    seedSession()
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse([]))
      .mockReturnValueOnce(
        jsonResponse([
          {
            id: 'e-1',
            name: 'Jazz Fest',
            venue: 'City Hall',
            category: 'Music',
            startsAt: '2027-07-01T18:00:00.000Z',
            ticketPrice: '500',
            availableSeats: 10,
          },
        ]),
      )
      .mockReturnValueOnce(jsonResponse([]))

    const user = userEvent.setup()
    render(<App />)

    await screen.findByText(/no upcoming events found/i)

    await user.click(screen.getByRole('button', { name: /^filters$/i }))
    const filterDialog = screen.getByRole('dialog', { name: /filter events/i })

    await user.type(within(filterDialog).getByLabelText(/^search$/i), 'Jazz')
    await user.type(within(filterDialog).getByLabelText(/^venue$/i), 'City Hall')
    await user.type(within(filterDialog).getByLabelText(/^category$/i), 'Music')
    await user.type(within(filterDialog).getByLabelText(/start date/i), '2027-07-01')
    await user.type(within(filterDialog).getByLabelText(/end date/i), '2027-07-31')
    await user.type(within(filterDialog).getByLabelText(/min price/i), '100')
    await user.type(within(filterDialog).getByLabelText(/max price/i), '1000')
    await user.click(within(filterDialog).getByRole('button', { name: /apply filters/i }))

    expect(await screen.findByText('Jazz Fest')).toBeInTheDocument()
    expect(screen.getByText('Venue: City Hall')).toBeInTheDocument()

    const searchUrl = String(fetchSpy.mock.calls[1]?.[0])
    expect(searchUrl.startsWith('/api/events/search?')).toBe(true)
    const params = new URLSearchParams(searchUrl.split('?')[1])
    expect(params.get('name')).toBe('Jazz')
    expect(params.get('venue')).toBe('City Hall')
    expect(params.get('category')).toBe('Music')
    expect(params.get('startDate')).toBe(new Date('2027-07-01T00:00:00').toISOString())
    expect(params.get('endDate')).toBe(new Date('2027-07-31T23:59:59.999').toISOString())
    expect(params.get('minPrice')).toBe('100')
    expect(params.get('maxPrice')).toBe('1000')

    await user.click(screen.getByRole('button', { name: /clear all filters/i }))

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(3)
    })
    expect(fetchSpy.mock.calls[2]?.[0]).toBe('/api/events')
    expect(screen.getByPlaceholderText('Search event names...')).toHaveValue('')
  })

  it.each([
    ['minPrice > maxPrice', { minPrice: '500', maxPrice: '100' }],
    ['negative minPrice', { minPrice: '-10' }],
    ['startDate > endDate', { startDate: '2027-08-10', endDate: '2027-08-01' }],
  ])(
    'rejects invalid filter range (%s) without calling search API',
    async (_label, values: Partial<Record<'minPrice' | 'maxPrice' | 'startDate' | 'endDate', string>>) => {
      seedSession()
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse([]))
      const user = userEvent.setup()

      render(<App />)
      await screen.findByText(/no upcoming events found/i)

      await user.click(screen.getByRole('button', { name: /^filters$/i }))
      const filterDialog = screen.getByRole('dialog', { name: /filter events/i })

      if (values.minPrice) {
        await user.type(within(filterDialog).getByLabelText(/min price/i), values.minPrice)
      }
      if (values.maxPrice) {
        await user.type(within(filterDialog).getByLabelText(/max price/i), values.maxPrice)
      }
      if (values.startDate) {
        await user.type(within(filterDialog).getByLabelText(/start date/i), values.startDate)
      }
      if (values.endDate) {
        await user.type(within(filterDialog).getByLabelText(/end date/i), values.endDate)
      }

      await user.click(within(filterDialog).getByRole('button', { name: /apply filters/i }))

      expect(within(filterDialog).getByRole('alert')).toHaveTextContent(/check your filter ranges/i)
      expect(fetchSpy).toHaveBeenCalledTimes(1)
    },
  )

  it('clears session and redirects to /login on HTTP 401', async () => {
    seedSession()
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse({ message: 'Token expired' }, 401))

    render(<App />)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
    })
    expect(sessionStorage.getItem('event-session')).toBeNull()
  })

  it('does not clear a newer session when an older request returns HTTP 401', async () => {
    const originalSession = {
      token: makeToken(),
      user: { id: 'u-1', name: 'Ada Lovelace', email: 'ada@example.com', role: 'USER' as const },
    }
    const newerSession = {
      token: makeToken(3600, '22222222-2222-4222-8222-222222222222'),
      user: { id: 'u-2', name: 'Grace Hopper', email: 'grace@example.com', role: 'USER' as const },
    }
    let resolveRequest!: (value: Response) => void
    const pendingRequest = new Promise<Response>((resolve) => {
      resolveRequest = resolve
    })

    expect(originalSession.token).not.toBe(newerSession.token)

    localStorage.setItem('event-session', JSON.stringify(originalSession))
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(pendingRequest)

    render(<App />)

    localStorage.setItem('event-session', JSON.stringify(newerSession))
    await act(async () => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: 'event-session',
          newValue: JSON.stringify(newerSession),
          storageArea: localStorage,
          url: window.location.href,
        }),
      )
    })
    resolveRequest(await jsonResponse({ message: 'Token expired' }, 401))

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem('event-session') || 'null')).toEqual(newerSession)
    })
    expect(screen.getByText('Grace Hopper')).toBeInTheDocument()
  })

  it('ignores stale network responses when a newer request resolves first', async () => {
    seedSession()
    let resolveInitial!: (value: Response) => void
    const initialPending = new Promise<Response>((resolve) => {
      resolveInitial = resolve
    })

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(initialPending)
      .mockReturnValueOnce(
        jsonResponse([
          {
            id: 'e-new',
            name: 'Fresh Search Result',
            venue: 'Main Stage',
            category: 'Music',
            startsAt: '2027-07-01T18:00:00.000Z',
            ticketPrice: '900',
            availableSeats: 5,
          },
        ]),
      )

    const user = userEvent.setup()
    render(<App />)

    expect(screen.getByText(/loading events/i)).toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()

    await user.type(
      screen.getByPlaceholderText('Search event names...'),
      'Fresh{Enter}',
    )

    expect(await screen.findByText('Fresh Search Result')).toBeInTheDocument()

    // Now resolve the older initial request with stale data
    resolveInitial(
      new Response(
        JSON.stringify([
          {
            id: 'e-stale',
            name: 'Stale Initial Event',
            venue: 'Old Hall',
            category: 'Theater',
            startsAt: '2027-08-01T18:00:00.000Z',
            ticketPrice: '200',
            availableSeats: 12,
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    // Wait a microtask tick and ensure stale event does not overwrite fresh result
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2)
    })
    expect(screen.getByText('Fresh Search Result')).toBeInTheDocument()
    expect(screen.queryByText('Stale Initial Event')).not.toBeInTheDocument()
  })

  it('allows opening filters, closing with Escape, and removing individual active filter chips', async () => {
    seedSession()
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse([]))
      .mockReturnValueOnce(
        jsonResponse([
          {
            id: 'e-1',
            name: 'Jazz Night',
            venue: 'Blue Note Arena',
            category: 'Music',
            startsAt: '2027-07-01T18:00:00.000Z',
            ticketPrice: '750.00',
            availableSeats: 20,
          },
        ]),
      )
      .mockReturnValueOnce(jsonResponse([]))

    const user = userEvent.setup()
    render(<App />)
    await screen.findByText(/no upcoming events found/i)

    await user.click(screen.getByRole('button', { name: /^filters$/i }))
    expect(screen.getByRole('dialog', { name: /filter events/i })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: /filter events/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^filters$/i }))
    const dialog = screen.getByRole('dialog', { name: /filter events/i })
    await user.type(within(dialog).getByLabelText(/^venue$/i), 'Blue Note')
    await user.type(within(dialog).getByLabelText(/^category$/i), 'Music')
    await user.click(within(dialog).getByRole('button', { name: /apply filters/i }))

    expect(await screen.findByText('Jazz Night')).toBeInTheDocument()
    expect(screen.getByText('Venue: Blue Note')).toBeInTheDocument()
    expect(screen.getByText('Category: Music')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /remove venue filter/i }))

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenNthCalledWith(3, '/api/events/search?category=Music', expect.any(Object))
    })
    expect(screen.queryByText('Venue: Blue Note')).not.toBeInTheDocument()
    expect(screen.getByText('Category: Music')).toBeInTheDocument()
  })
})

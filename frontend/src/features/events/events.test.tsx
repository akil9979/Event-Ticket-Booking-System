import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App'

function makeUser(name = 'Ada Lovelace', id = 'u-1') {
  return {
    id,
    name,
    email: `${name.toLowerCase().replace(/\s+/g, '.')}@example.com`,
    role: 'USER' as const,
  }
}

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

describe('Event discovery and filtering regression tests', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    window.history.pushState({}, '', '/events')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows loading state and renders upcoming events including sold-out status', async () => {
    let resolveEvents!: (value: Response) => void
    const pending = new Promise<Response>((resolve) => {
      resolveEvents = resolve
    })
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse(makeUser()))
      .mockReturnValueOnce(pending)

    render(<App />)

    expect(await screen.findByText(/loading events/i)).toBeInTheDocument()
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

    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      '/api/events',
      expect.objectContaining({ credentials: 'include' }),
    )
    expect(fetchSpy.mock.calls[1]?.[1]?.headers).not.toHaveProperty('Authorization')
  })

  it('renders empty state when no events are returned', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse(makeUser()))
      .mockReturnValueOnce(jsonResponse([]))

    render(<App />)

    expect(await screen.findByText(/no upcoming events found/i)).toBeInTheDocument()
  })

  it('renders error state when loading events fails', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse(makeUser()))
      .mockReturnValueOnce(jsonResponse({ message: 'Server error' }, 500))

    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Server error')
  })

  it('submits all search and filter parameters and clears filters', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse(makeUser()))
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

    const searchUrl = String(fetchSpy.mock.calls[2]?.[0])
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
      expect(fetchSpy).toHaveBeenCalledTimes(4)
    })
    expect(fetchSpy.mock.calls[3]?.[0]).toBe('/api/events')
    expect(screen.getByPlaceholderText('Search event names...')).toHaveValue('')
  })

  it.each([
    ['minPrice > maxPrice', { minPrice: '500', maxPrice: '100' }],
    ['negative minPrice', { minPrice: '-10' }],
    ['startDate > endDate', { startDate: '2027-08-10', endDate: '2027-08-01' }],
  ])(
    'rejects invalid filter range (%s) without calling search API',
    async (_label, values: Partial<Record<'minPrice' | 'maxPrice' | 'startDate' | 'endDate', string>>) => {
      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockReturnValueOnce(jsonResponse(makeUser()))
        .mockReturnValueOnce(jsonResponse([]))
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
      expect(fetchSpy).toHaveBeenCalledTimes(2)
    },
  )

  it('clears session and redirects to /login on HTTP 401', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse(makeUser()))
      .mockReturnValueOnce(jsonResponse({ message: 'Token expired' }, 401))

    render(<App />)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
    })
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('does not clear a newer session when an older request returns HTTP 401', async () => {
    const originalUser = makeUser('Ada Lovelace', 'u-1')
    const newerUser = makeUser('Grace Hopper', 'u-2')
    let resolveStaleRequest!: (value: Response) => void
    const pendingStaleRequest = new Promise<Response>((resolve) => {
      resolveStaleRequest = resolve
    })

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse(originalUser))
      .mockReturnValueOnce(pendingStaleRequest)
      .mockReturnValueOnce(jsonResponse(newerUser))
      .mockReturnValueOnce(jsonResponse([]))

    render(<App />)

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument()
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2)
    })

    const otherTab = new BroadcastChannel('evently-auth')
    otherTab.postMessage({ type: 'login' })
    otherTab.close()

    expect(await screen.findByText('Grace Hopper')).toBeInTheDocument()
    expect(await screen.findByText(/no upcoming events found/i)).toBeInTheDocument()

    await act(async () => {
      resolveStaleRequest(
        new Response(JSON.stringify({ message: 'Token expired' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    })

    expect(screen.getByText('Grace Hopper')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /discover upcoming events/i })).toBeInTheDocument()
  })

  it('ignores stale network responses when a newer request resolves first', async () => {
    let resolveInitial!: (value: Response) => void
    const initialPending = new Promise<Response>((resolve) => {
      resolveInitial = resolve
    })

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse(makeUser()))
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

    expect(await screen.findByText(/loading events/i)).toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()

    await user.type(
      screen.getByPlaceholderText('Search event names...'),
      'Fresh{Enter}',
    )

    expect(await screen.findByText('Fresh Search Result')).toBeInTheDocument()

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

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(3)
    })
    expect(screen.getByText('Fresh Search Result')).toBeInTheDocument()
    expect(screen.queryByText('Stale Initial Event')).not.toBeInTheDocument()
  })

  it('allows opening filters, closing with Escape, and removing individual active filter chips', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse(makeUser()))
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
      expect(fetchSpy).toHaveBeenNthCalledWith(4, '/api/events/search?category=Music', expect.any(Object))
    })
    expect(screen.queryByText('Venue: Blue Note')).not.toBeInTheDocument()
    expect(screen.getByText('Category: Music')).toBeInTheDocument()
  })
})

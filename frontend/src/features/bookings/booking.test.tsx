import { render, screen, waitFor, within } from '@testing-library/react'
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

const upcomingEvent = {
  id: 'evt-1',
  name: 'Indie Rock Night',
  venue: 'Blue Note Arena',
  category: 'Music',
  startsAt: '2027-05-10T18:30:00.000Z',
  ticketPrice: '12.34',
  availableSeats: 6,
}

const soldOutEvent = {
  id: 'evt-2',
  name: 'Tech Summit',
  venue: 'Convention Hall',
  category: 'Conference',
  startsAt: '2027-06-01T09:00:00.000Z',
  ticketPrice: '2500.00',
  availableSeats: 0,
}

const startedEvent = {
  id: 'evt-3',
  name: 'Morning Keynote',
  venue: 'Auditorium A',
  category: 'Conference',
  startsAt: '2020-01-01T09:00:00.000Z',
  ticketPrice: '500.00',
  availableSeats: 15,
}

const abundantEvent = {
  id: 'evt-4',
  name: 'Symphony Gala',
  venue: 'Grand Opera House',
  category: 'Music',
  startsAt: '2027-08-15T19:00:00.000Z',
  ticketPrice: '1500.00',
  availableSeats: 25,
}

describe('Ticket booking workflow', () => {
  beforeEach(() => {
    sessionStorage.clear()
    window.history.pushState({}, '', '/events')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('displays availability statuses and disables booking for sold-out or started events', async () => {
    seedSession()
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(
      jsonResponse([abundantEvent, upcomingEvent, soldOutEvent, startedEvent]),
    )

    render(<App />)

    expect(await screen.findByText('Symphony Gala')).toBeInTheDocument()
    expect(screen.getByText('Available')).toBeInTheDocument()
    expect(screen.getByText('Selling Fast')).toBeInTheDocument()
    expect(screen.getByText('Sold out')).toBeInTheDocument()
    expect(screen.getByText('Event Started')).toBeInTheDocument()

    const bookButtons = screen.getAllByRole('button', { name: /book tickets/i })
    expect(bookButtons).toHaveLength(4)
    expect(bookButtons[0]).toBeEnabled()
    expect(bookButtons[1]).toBeEnabled()
    expect(bookButtons[2]).toBeDisabled()
    expect(bookButtons[3]).toBeDisabled()
  })

  it('opens the booking dialog, updates quantity and total price accurately, and closes on Escape', async () => {
    seedSession()
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse([upcomingEvent]))
    const user = userEvent.setup()

    render(<App />)

    const bookButton = await screen.findByRole('button', { name: /book tickets/i })
    await user.click(bookButton)

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Indie Rock Night')).toBeInTheDocument()
    expect(within(dialog).getByText('Blue Note Arena')).toBeInTheDocument()
    expect(within(dialog).getByText(/6 seats available/i)).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/ticket quantity/i)).toHaveValue(1)
    expect(within(dialog).getAllByText('₹12.34')).toHaveLength(2)

    const increaseButton = within(dialog).getByRole('button', { name: /increase quantity/i })
    const decreaseButton = within(dialog).getByRole('button', { name: /decrease quantity/i })

    expect(decreaseButton).toBeDisabled()

    await user.click(increaseButton)
    await user.click(increaseButton)

    expect(within(dialog).getByLabelText(/ticket quantity/i)).toHaveValue(3)
    expect(within(dialog).getByText('₹37.02')).toBeInTheDocument()

    const quantityInput = within(dialog).getByLabelText(/ticket quantity/i)
    await user.clear(quantityInput)
    await user.type(quantityInput, '6')
    expect(within(dialog).getByText('₹74.04')).toBeInTheDocument()
    expect(increaseButton).toBeDisabled()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('rejects invalid quantities without calling the booking API', async () => {
    seedSession()
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse([upcomingEvent]))
    const user = userEvent.setup()

    render(<App />)
    await user.click(await screen.findByRole('button', { name: /book tickets/i }))

    const dialog = screen.getByRole('dialog')
    const quantityInput = within(dialog).getByLabelText(/ticket quantity/i)

    await user.clear(quantityInput)
    await user.type(quantityInput, '0')
    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }))

    expect(within(dialog).getByRole('alert')).toHaveTextContent(/between 1 and 6/i)
    expect(fetchSpy).toHaveBeenCalledTimes(1)

    await user.clear(quantityInput)
    await user.type(quantityInput, '9')
    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }))

    expect(within(dialog).getByRole('alert')).toHaveTextContent(/between 1 and 6/i)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('submits booking, prevents duplicate requests, shows confirmation, and refreshes filtered events', async () => {
    const token = seedSession()
    let resolveBooking!: (value: Response) => void
    const pendingBooking = new Promise<Response>((resolve) => {
      resolveBooking = resolve
    })

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse([upcomingEvent]))
      .mockReturnValueOnce(jsonResponse([upcomingEvent]))
      .mockReturnValueOnce(pendingBooking)
      .mockReturnValueOnce(jsonResponse([{ ...upcomingEvent, availableSeats: 4 }]))

    const user = userEvent.setup()
    render(<App />)

    await screen.findByText('Indie Rock Night')
    await user.type(screen.getByLabelText(/^search$/i), 'Indie')
    await user.click(screen.getByRole('button', { name: /apply filters/i }))

    await user.click(await screen.findByRole('button', { name: /book tickets/i }))

    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /increase quantity/i }))

    const confirmButton = within(dialog).getByRole('button', { name: /confirm booking/i })
    await user.click(confirmButton)

    const loadingButton = within(dialog).getByRole('button', { name: /booking/i })
    expect(loadingButton).toBeDisabled()
    await user.click(loadingButton)

    expect(fetchSpy).toHaveBeenCalledTimes(3)
    expect(fetchSpy).toHaveBeenNthCalledWith(
      3,
      '/api/events/evt-1/book',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: `Bearer ${token}` }),
        body: JSON.stringify({ tickets: 2 }),
      }),
    )

    resolveBooking(
      new Response(
        JSON.stringify({
          id: 'bk-1',
          userId: 'u-1',
          eventId: 'evt-1',
          ticketQuantity: 2,
          unitPrice: '12.34',
          totalPrice: '24.68',
          status: 'CONFIRMED',
          bookedAt: '2027-01-01T10:00:00.000Z',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    expect(await within(dialog).findByText(/booking confirmed/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/2 tickets/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/₹24\.68/)).toBeInTheDocument()

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(4)
    })
    expect(fetchSpy.mock.calls[3]?.[0]).toBe('/api/events/search?name=Indie')
    expect(await screen.findByText('4 seats available')).toBeInTheDocument()
  })

  it('displays insufficient seats and unavailable event feedback from the backend', async () => {
    seedSession()
    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse([upcomingEvent]))
      .mockReturnValueOnce(jsonResponse({ message: 'Insufficient available seats' }, 409))
      .mockReturnValueOnce(jsonResponse({ message: 'Event not available' }, 404))

    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('button', { name: /book tickets/i }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Insufficient available seats',
    )

    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Event not available')

    await user.click(within(dialog).getByRole('button', { name: /cancel/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('clears session and redirects to /login when booking returns HTTP 401', async () => {
    seedSession()
    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse([upcomingEvent]))
      .mockReturnValueOnce(jsonResponse({ message: 'Unauthorized' }, 401))

    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('button', { name: /book tickets/i }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
    })
    expect(sessionStorage.getItem('event-session')).toBeNull()
  })

  it('portals dialog to document.body, locks body scroll, and restores overflow and focus on close', async () => {
    seedSession()
    document.body.style.overflow = 'auto'
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse([upcomingEvent]))
    const user = userEvent.setup()

    render(<App />)

    const bookButton = await screen.findByRole('button', { name: /book tickets/i })
    await user.click(bookButton)

    const dialog = screen.getByRole('dialog')
    expect(dialog.closest('main')).toBeNull()
    expect(document.body.contains(dialog)).toBe(true)
    expect(document.body.style.overflow).toBe('hidden')

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.body.style.overflow).toBe('auto')
    expect(bookButton).toHaveFocus()
    document.body.style.overflow = ''
  })
})

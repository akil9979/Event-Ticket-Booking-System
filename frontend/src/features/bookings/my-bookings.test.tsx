import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App'

function makeToken() {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = btoa(
    JSON.stringify({ sub: '11111111-1111-4111-8111-111111111111', role: 'USER', exp: 2_000_000_000 }),
  )
  return `${header}.${payload}.signature`
}

function seedSession() {
  const token = makeToken()
  sessionStorage.setItem(
    'event-session',
    JSON.stringify({
      token,
      user: { id: 'u-1', name: 'Ada Lovelace', email: 'ada@example.com', role: 'USER' },
    }),
  )
  return token
}

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
  )
}

const confirmedBooking = {
  id: '11111111-1111-4111-8111-111111111111',
  userId: 'u-1',
  eventId: 'evt-1',
  ticketQuantity: 2,
  unitPrice: '1250.00',
  totalPrice: '2500.00',
  status: 'CONFIRMED' as const,
  bookedAt: '2026-12-01T10:00:00.000Z',
  cancelledAt: null,
  event: { id: 'evt-1', name: 'Future Music Festival', venue: 'City Arena', startsAt: '2027-05-10T18:30:00.000Z' },
}

const cancelledBooking = {
  ...confirmedBooking,
  id: '22222222-2222-4222-8222-222222222222',
  status: 'CANCELLED' as const,
  cancelledAt: '2026-12-02T10:00:00.000Z',
  event: { ...confirmedBooking.event, name: 'Cancelled Conference' },
}

describe('My Bookings', () => {
  beforeEach(() => {
    sessionStorage.clear()
    window.history.pushState({}, '', '/my-bookings')
  })

  afterEach(() => vi.restoreAllMocks())

  it('loads booking history and shows historical prices and booking details', async () => {
    const token = seedSession()
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse([confirmedBooking, cancelledBooking]))

    render(<App />)

    expect(await screen.findByText('Future Music Festival')).toBeInTheDocument()
    expect(screen.getAllByText('₹1,250.00')).toHaveLength(2)
    expect(screen.getAllByText('₹2,500.00')).toHaveLength(2)
    expect(screen.getAllByText('City Arena')).toHaveLength(2)
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument()
    expect(screen.getByText('CANCELLED')).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/bookings/me',
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: `Bearer ${token}` }) }),
    )
  })

  it('filters bookings by status', async () => {
    seedSession()
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse([confirmedBooking, cancelledBooking]))
    const user = userEvent.setup()
    render(<App />)

    await screen.findByText('Future Music Festival')
    await user.click(screen.getByRole('button', { name: /cancelled \(1\)/i }))

    expect(screen.queryByText('Future Music Festival')).not.toBeInTheDocument()
    expect(screen.getByText('Cancelled Conference')).toBeInTheDocument()
  })

  it('shows an empty booking history with a link to events', async () => {
    seedSession()
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse([]))
    render(<App />)

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /explore events/i })[1]).toHaveAttribute('href', '/events')
  })

  it('shows recoverable API errors and retries the request', async () => {
    seedSession()
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse({ message: 'Service unavailable' }, 500))
      .mockReturnValueOnce(jsonResponse([]))
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Service unavailable')
    await user.click(screen.getByRole('button', { name: /retry/i }))
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('confirms cancellation, prevents duplicate requests, and refreshes history', async () => {
    seedSession()
    let resolveCancellation!: (value: Response) => void
    const pendingCancellation = new Promise<Response>((resolve) => { resolveCancellation = resolve })
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse([confirmedBooking]))
      .mockImplementationOnce(() => pendingCancellation)
      .mockReturnValueOnce(jsonResponse([{ ...confirmedBooking, status: 'CANCELLED', cancelledAt: '2026-12-03T10:00:00.000Z' }]))
    const user = userEvent.setup()
    render(<App />)

    await screen.findByText('Future Music Festival')
    await user.click(screen.getByRole('button', { name: /cancel booking/i }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Future Music Festival')).toBeInTheDocument()
    expect(within(dialog).getByText(/2 tickets/i)).toBeInTheDocument()

    const confirm = within(dialog).getByRole('button', { name: /confirm cancellation/i })
    await user.click(confirm)
    await user.click(confirm)
    expect(fetchSpy).toHaveBeenCalledTimes(2)

    resolveCancellation(
      await jsonResponse({ ...confirmedBooking, status: 'CANCELLED', cancelledAt: '2026-12-03T10:00:00.000Z' }),
    )
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(3))
    expect(await screen.findByText(/booking cancelled/i)).toBeInTheDocument()
    expect(screen.getByText('CANCELLED')).toBeInTheDocument()
  })

  it('does not offer cancellation for cancelled or started events', async () => {
    seedSession()
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse([
      cancelledBooking,
      { ...confirmedBooking, id: '33333333-3333-4333-8333-333333333333', event: { ...confirmedBooking.event, startsAt: '2020-01-01T09:00:00.000Z' } },
    ]))
    render(<App />)

    await screen.findByText('Cancelled Conference')
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument()
  })

  it('logs out when booking history has expired authentication', async () => {
    seedSession()
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse({ message: 'Unauthorized' }, 401))
    render(<App />)

    await waitFor(() => expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument())
    expect(sessionStorage.getItem('event-session')).toBeNull()
  })
})

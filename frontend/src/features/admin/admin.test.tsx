import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App'

function response(body: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

function makeUser(role: 'ADMIN' | 'USER' = 'ADMIN') {
  return {
    id: 'u-1',
    name: role === 'ADMIN' ? 'Ada Admin' : 'Ada Lovelace',
    email: 'ada@example.com',
    role,
  }
}

const event = {
  id: '11111111-1111-4111-8111-111111111111',
  eventCode: 'MUSIC-2027',
  name: 'Music Festival',
  venue: 'City Arena',
  category: 'Music',
  startsAt: '2027-05-10T18:30:00.000Z',
  ticketPrice: '1250.00',
  availableSeats: 20,
}

describe('Administrator event management', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    window.history.pushState({}, '', '/admin')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows administrator navigation and loads upcoming events', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(response(makeUser('ADMIN')))
      .mockReturnValueOnce(response([event]))

    render(<App />)

    expect(await screen.findByRole('heading', { name: /event management/i })).toBeInTheDocument()
    expect(await screen.findByText('MUSIC-2027')).toBeInTheDocument()
    expect(
      within(screen.getByRole('navigation', { name: /primary navigation/i })).getByRole('link', {
        name: /admin dashboard/i,
      }),
    ).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      '/api/events',
      expect.objectContaining({ credentials: 'include' }),
    )
    expect(fetchSpy.mock.calls[1]?.[1]?.headers).not.toHaveProperty('Authorization')
  })

  it('rejects direct administrator access for regular users', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(response(makeUser('USER')))
      .mockReturnValueOnce(response([]))

    render(<App />)

    expect(await screen.findByRole('heading', { name: /discover upcoming events/i })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /admin dashboard/i })).not.toBeInTheDocument()
  })

  it('searches upcoming events from the administrator dashboard', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(response(makeUser('ADMIN')))
      .mockReturnValueOnce(response([event]))
      .mockReturnValueOnce(response([event]))
    const user = userEvent.setup()

    render(<App />)

    await screen.findByText('MUSIC-2027')
    await user.type(screen.getByLabelText(/^search$/i), 'Music')
    await user.click(screen.getByRole('button', { name: /apply filters/i }))

    expect(await screen.findByText('MUSIC-2027')).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenNthCalledWith(
      3,
      '/api/events/search?name=Music',
      expect.objectContaining({ credentials: 'include' }),
    )
  })

  it('validates and creates an event, then refreshes the table', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(response(makeUser('ADMIN')))
      .mockReturnValueOnce(response([]))
      .mockReturnValueOnce(response(event, 201))
      .mockReturnValueOnce(response([event]))
    const user = userEvent.setup()

    render(<App />)

    await user.click(await screen.findByRole('button', { name: /add event/i }))
    const dialog = screen.getByRole('dialog')

    await user.click(within(dialog).getByRole('button', { name: /save event/i }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/required/i)

    await user.type(within(dialog).getByLabelText(/event code/i), 'music-2027')
    await user.type(within(dialog).getByLabelText(/^event name/i), 'Music Festival')
    await user.type(within(dialog).getByLabelText(/venue/i), 'City Arena')
    await user.type(within(dialog).getByLabelText(/category/i), 'Music')
    await user.type(within(dialog).getByLabelText(/event date and time/i), '2027-05-10T18:30')
    await user.type(within(dialog).getByLabelText(/ticket price/i), '1250')
    await user.type(within(dialog).getByLabelText(/available seats/i), '20')
    await user.click(within(dialog).getByRole('button', { name: /save event/i }))

    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(4))
    expect(await screen.findByText('MUSIC-2027')).toBeInTheDocument()
  })

  it('focuses the first event field and closes the form with Escape', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(response(makeUser('ADMIN')))
      .mockReturnValueOnce(response([]))
    const user = userEvent.setup()

    render(<App />)

    await user.click(await screen.findByRole('button', { name: /add event/i }))
    expect(screen.getByLabelText(/event code/i)).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('adds seats after confirmation and refreshes inventory', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(response(makeUser('ADMIN')))
      .mockReturnValueOnce(response([event]))
      .mockReturnValueOnce(response({ ...event, availableSeats: 25 }))
      .mockReturnValueOnce(response([{ ...event, availableSeats: 25 }]))
    const user = userEvent.setup()

    render(<App />)

    await screen.findByText('MUSIC-2027')
    await user.click(screen.getByRole('button', { name: /add seats to music festival/i }))

    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/additional seats/i), '5')
    await user.click(within(dialog).getByRole('button', { name: /add seats/i }))

    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(4))
    expect(fetchSpy).toHaveBeenNthCalledWith(
      3,
      `/api/events/${event.id}/add-seats`,
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ seats: 5 }),
      }),
    )
  })

  it('preserves the event start time when editing only the ticket price', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(response(makeUser('ADMIN')))
      .mockReturnValueOnce(response([event]))
      .mockReturnValueOnce(response({ ...event, ticketPrice: '600.00' }))
      .mockReturnValueOnce(response([{ ...event, ticketPrice: '600.00' }]))
    const user = userEvent.setup()

    render(<App />)

    await screen.findByText('MUSIC-2027')
    await user.click(screen.getByRole('button', { name: /edit music festival/i }))

    const dialog = screen.getByRole('dialog')
    await user.clear(within(dialog).getByLabelText(/ticket price/i))
    await user.type(within(dialog).getByLabelText(/ticket price/i), '600')
    await user.click(within(dialog).getByRole('button', { name: /save event/i }))

    expect(fetchSpy).toHaveBeenNthCalledWith(
      3,
      `/api/events/${event.id}`,
      expect.objectContaining({
        method: 'PUT',
        credentials: 'include',
        body: expect.stringContaining('"startsAt":"2027-05-10T18:30:00.000Z"'),
      }),
    )
  })

  it('requires delete confirmation and reports deletion conflicts', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(response(makeUser('ADMIN')))
      .mockReturnValueOnce(response([event]))
      .mockReturnValueOnce(response({ message: 'Event has confirmed bookings' }, 409))
    const user = userEvent.setup()

    render(<App />)

    await screen.findByText('MUSIC-2027')
    await user.click(screen.getByRole('button', { name: /delete music festival/i }))

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/music festival/i)).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: /delete event/i }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Event has confirmed bookings',
    )
  })
})

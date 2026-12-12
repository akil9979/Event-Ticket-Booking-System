import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App'
import { getCategoryImage } from './categoryImages'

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

const sampleEvents = [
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
    name: 'Jazz Evening',
    venue: 'Symphony Hall',
    category: 'Music',
    startsAt: '2027-05-12T19:00:00.000Z',
    ticketPrice: '1200.00',
    availableSeats: 15,
  },
  {
    id: 'evt-3',
    name: 'TypeScript Summit',
    venue: 'Innovation Hub',
    category: 'Conference',
    startsAt: '2027-06-01T09:00:00.000Z',
    ticketPrice: '1500.00',
    availableSeats: 8,
  },
]

describe('HomePage and category images', () => {
  beforeEach(() => {
    sessionStorage.clear()
    window.history.pushState({}, '', '/home')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('maps normalized categories and variants to category images and falls back for unknown categories', () => {
    const music = getCategoryImage('  LIVE Concert ')
    const sports = getCategoryImage('Cricket Match')
    const conference = getCategoryImage('TECH Meetup')
    const theatre = getCategoryImage('Standup Comedy')
    const workshop = getCategoryImage('Design Workshop')
    const cultural = getCategoryImage('Folk Cultural Festival')
    const unknown = getCategoryImage('Astronomy Night')

    expect(music.src).not.toBe(unknown.src)
    expect(sports.src).not.toBe(unknown.src)
    expect(conference.src).not.toBe(unknown.src)
    expect(theatre.src).not.toBe(unknown.src)
    expect(workshop.src).not.toBe(unknown.src)
    expect(cultural.src).not.toBe(unknown.src)
    expect(unknown.alt).toMatch(/events/i)
  })

  it('loads real upcoming events, category discovery sections, FAQ, and footer for authenticated users', async () => {
    seedSession('USER')
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse(sampleEvents))

    render(<App />)

    const nav = await screen.findByRole('navigation', { name: /primary navigation/i })
    expect(within(nav).getByRole('link', { name: /^home$/i })).toHaveAttribute(
      'aria-current',
      'page',
    )

    expect(
      screen.getByRole('heading', { name: /book seats for live events that move you/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /explore by category/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /upcoming events/i })).toBeInTheDocument()

    expect(await screen.findByRole('heading', { name: /music events/i })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /conference events/i })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /view all events/i })).toHaveAttribute(
      'href',
      '/events',
    )

    expect(screen.getByRole('heading', { name: /frequently asked questions/i })).toBeInTheDocument()
    expect(screen.getByText(/can i cancel my booking\?/i)).toBeInTheDocument()

    const footer = screen.getByRole('contentinfo')
    expect(within(footer).getByRole('link', { name: /^home$/i })).toHaveAttribute('href', '/home')
    expect(within(footer).getByRole('link', { name: /explore events/i })).toHaveAttribute(
      'href',
      '/events',
    )
    expect(within(footer).getByRole('link', { name: /my bookings/i })).toHaveAttribute(
      'href',
      '/my-bookings',
    )
    expect(within(footer).queryByRole('link', { name: /admin dashboard/i })).not.toBeInTheDocument()
  })

  it('shows Admin Dashboard link in footer only for ADMIN users', async () => {
    seedSession('ADMIN')
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse([]))

    render(<App />)

    const footer = await screen.findByRole('contentinfo')
    expect(within(footer).getByRole('link', { name: /admin dashboard/i })).toHaveAttribute(
      'href',
      '/admin',
    )
  })

  it('allows booking directly from HomePage and refreshes real events', async () => {
    seedSession('USER')
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse([sampleEvents[2]]))
      .mockReturnValueOnce(
        jsonResponse(
          {
            id: 'bk-1',
            userId: 'u-1',
            eventId: 'evt-3',
            ticketQuantity: 1,
            unitPrice: '1500.00',
            totalPrice: '1500.00',
            status: 'CONFIRMED',
            bookedAt: '2027-01-01T10:00:00.000Z',
          },
          201,
        ),
      )
      .mockReturnValueOnce(jsonResponse([{ ...sampleEvents[2], availableSeats: 7 }]))

    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('button', { name: /book tickets/i }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }))

    expect(await within(dialog).findByText(/booking confirmed/i)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: /done/i }))

    expect(await screen.findByText('7 seats available')).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenCalledTimes(3)
  })

  it('does not call protected event APIs when unauthenticated visitors view /home', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    render(<App />)

    expect(fetchSpy).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: /sign in to view live events/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /sign in to browse/i })).toHaveAttribute(
      'href',
      '/login',
    )
  })
})

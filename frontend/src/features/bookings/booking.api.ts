import { api } from '../../lib/api'

export type BookingResponse = {
  id: string
  userId: string
  eventId: string
  ticketQuantity: number
  unitPrice: string
  totalPrice: string
  status: 'CONFIRMED' | 'CANCELLED'
  bookedAt: string
}

export type BookingHistoryItem = BookingResponse & {
  cancelledAt: string | null
  event: {
    id: string
    name: string
    venue: string
    startsAt: string
  }
}

export function createBooking(token: string, eventId: string, tickets: number) {
  return api<BookingResponse>(
    `/events/${eventId}/book`,
    {
      method: 'POST',
      body: JSON.stringify({ tickets }),
    },
    token,
  )
}

export function fetchMyBookings(token: string) {
  return api<BookingHistoryItem[]>('/bookings/me', {}, token)
}

export function cancelBooking(token: string, bookingId: string) {
  return api<BookingResponse & { cancelledAt: string }>(`/bookings/${bookingId}/cancel`, { method: 'POST' }, token)
}

export function formatInr(amount: string | number): string {
  const numeric = typeof amount === 'number' ? amount : Number(amount)
  const formatted = numeric.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `₹${formatted}`
}

export function calculateTotalAmount(unitPrice: string, quantity: number): string {
  const [whole = '0', fraction = ''] = unitPrice.trim().split('.')
  const paisePerTicket = Number(whole) * 100 + Number(fraction.padEnd(2, '0').slice(0, 2))
  const totalPaise = paisePerTicket * quantity
  const rupees = Math.floor(totalPaise / 100)
  const paise = String(totalPaise % 100).padStart(2, '0')
  return `${rupees}.${paise}`
}

import { api } from '../../lib/api'
import type { EventItem } from '../events/event.api'

export type EventPayload = {
  eventCode: string
  name: string
  venue: string
  category: string
  startsAt: string
  ticketPrice: string
  availableSeats?: number
}

export function createEvent(payload: EventPayload) {
  return api<EventItem>('/events', { method: 'POST', body: JSON.stringify(payload) })
}

export function updateEvent(id: string, payload: EventPayload) {
  const { availableSeats: _availableSeats, ...event } = payload
  return api<EventItem>(`/events/${id}`, { method: 'PUT', body: JSON.stringify(event) })
}

export function addSeats(id: string, seats: number) {
  return api<EventItem>(`/events/${id}/add-seats`, { method: 'POST', body: JSON.stringify({ seats }) })
}

export function deleteEvent(id: string) {
  return api<void>(`/events/${id}`, { method: 'DELETE' })
}

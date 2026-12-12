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

export function createEvent(token: string, payload: EventPayload) {
  return api<EventItem>('/events', { method: 'POST', body: JSON.stringify(payload) }, token)
}

export function updateEvent(token: string, id: string, payload: EventPayload) {
  const { availableSeats: _availableSeats, ...event } = payload
  return api<EventItem>(`/events/${id}`, { method: 'PUT', body: JSON.stringify(event) }, token)
}

export function addSeats(token: string, id: string, seats: number) {
  return api<EventItem>(`/events/${id}/add-seats`, { method: 'POST', body: JSON.stringify({ seats }) }, token)
}

export function deleteEvent(token: string, id: string) {
  return api<void>(`/events/${id}`, { method: 'DELETE' }, token)
}

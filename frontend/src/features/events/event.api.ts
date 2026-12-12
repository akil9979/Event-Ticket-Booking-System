import { api } from '../../lib/api'

export type EventItem = {
  id: string
  eventCode?: string
  name: string
  venue: string
  category: string
  startsAt: string
  ticketPrice: string
  availableSeats: number
}

export type EventFilterValues = {
  name: string
  venue: string
  category: string
  startDate: string
  endDate: string
  minPrice: string
  maxPrice: string
}

export const EMPTY_FILTERS: EventFilterValues = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
}

export function fetchEvents(token: string, signal?: AbortSignal) {
  return api<EventItem[]>('/events', { signal }, token)
}

export function searchEvents(token: string, filters: EventFilterValues, signal?: AbortSignal) {
  const params = new URLSearchParams()

  if (filters.name) params.set('name', filters.name)
  if (filters.venue) params.set('venue', filters.venue)
  if (filters.category) params.set('category', filters.category)
  if (filters.startDate) params.set('startDate', new Date(`${filters.startDate}T00:00:00`).toISOString())
  if (filters.endDate) params.set('endDate', new Date(`${filters.endDate}T23:59:59.999`).toISOString())
  if (filters.minPrice) params.set('minPrice', filters.minPrice)
  if (filters.maxPrice) params.set('maxPrice', filters.maxPrice)

  const query = params.toString()
  return api<EventItem[]>(`/events/search${query ? `?${query}` : ''}`, { signal }, token)
}

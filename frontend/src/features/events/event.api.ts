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

export function hasInvalidFilterRange(filters: EventFilterValues) {
  return Boolean(
    (filters.minPrice && Number(filters.minPrice) < 0) ||
      (filters.maxPrice && Number(filters.maxPrice) < 0) ||
      (filters.minPrice && filters.maxPrice && Number(filters.minPrice) > Number(filters.maxPrice)) ||
      (filters.startDate && filters.endDate && filters.startDate > filters.endDate),
  )
}

export function toFilterSearchParams(filters: EventFilterValues): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.name.trim()) params.set('name', filters.name.trim())
  if (filters.venue.trim()) params.set('venue', filters.venue.trim())
  if (filters.category.trim()) params.set('category', filters.category.trim())
  if (filters.startDate) params.set('startDate', filters.startDate)
  if (filters.endDate) params.set('endDate', filters.endDate)
  if (filters.minPrice) params.set('minPrice', filters.minPrice)
  if (filters.maxPrice) params.set('maxPrice', filters.maxPrice)
  return params
}

export function fromFilterSearchParams(params: URLSearchParams): EventFilterValues {
  return {
    name: params.get('name') ?? '',
    venue: params.get('venue') ?? '',
    category: params.get('category') ?? '',
    startDate: params.get('startDate') ?? '',
    endDate: params.get('endDate') ?? '',
    minPrice: params.get('minPrice') ?? '',
    maxPrice: params.get('maxPrice') ?? '',
  }
}

export function fetchEvents(token: string, signal?: AbortSignal) {
  return api<EventItem[]>('/events', { signal }, token)
}

export function fetchFeaturedEvents(signal?: AbortSignal) {
  return api<EventItem[]>('/events/featured', { signal })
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

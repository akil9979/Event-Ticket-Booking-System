import { api } from '../../lib/api'

export type User = {
  id: string
  name: string
  email: string
  role: 'USER' | 'ADMIN'
}

export type Session = {
  token: string
  user: User
}

export function registerUser(payload: { name: string; email: string; password: string }) {
  return api<User>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function loginUser(payload: { email: string; password: string }) {
  return api<Session>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function cookieLogin(payload: { email: string; password: string }) {
  return api<User>('/auth/cookie-login', { method: 'POST', body: JSON.stringify(payload) })
}

export function fetchCurrentUser() {
  return api<User>('/auth/me')
}

export function logoutUser() {
  return api<{ message: string }>('/auth/logout', { method: 'POST' })
}

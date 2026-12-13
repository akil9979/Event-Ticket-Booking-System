import { api } from '../../lib/api'

export type User = {
  id: string
  name: string
  email: string
  role: 'USER' | 'ADMIN'
}

export function registerUser(payload: { name: string; email: string; password: string }) {
  return api<User>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function cookieLogin(payload: { email: string; password: string }): Promise<User> {
  const result = await api<{ user: User }>('/auth/cookie-login', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return result.user
}

export function fetchCurrentUser(signal?: AbortSignal) {
  return api<User>('/auth/me', { signal })
}

export function logoutUser() {
  return api<{ message: string }>('/auth/logout', { method: 'POST' })
}

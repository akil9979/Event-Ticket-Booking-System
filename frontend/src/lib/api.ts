export function resolveApiBaseUrl(rawUrl?: string) {
  const trimmed = (rawUrl || '/api').trim().replace(/\/+$/, '')

  if (!trimmed || trimmed === '/api' || trimmed.endsWith('/api')) {
    return trimmed || '/api'
  }

  return `${trimmed}/api`
}

const baseUrl = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL)

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function api<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    })
    const body = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw new ApiError(body.message || 'Request failed', response.status)
    }
    return body
  } catch (error) {
    throw error instanceof Error ? error : new Error('Network error')
  }
}

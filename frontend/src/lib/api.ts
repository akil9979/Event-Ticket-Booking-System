const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api'

export async function api<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  try {
    const response = await fetch(`${baseUrl}${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers } })
    const body = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(body.message || 'Request failed')
    return body
  } catch (error) { throw error instanceof Error ? error : new Error('Network error') }
}

import { describe, expect, it, vi } from 'vitest'
import { api, resolveApiBaseUrl } from './api'

describe('resolveApiBaseUrl', () => {
  it('defaults to /api when unset or blank', () => {
    expect(resolveApiBaseUrl(undefined)).toBe('/api')
    expect(resolveApiBaseUrl('')).toBe('/api')
    expect(resolveApiBaseUrl('   ')).toBe('/api')
  })

  it('preserves /api suffix and trims trailing slashes', () => {
    expect(resolveApiBaseUrl('/api')).toBe('/api')
    expect(resolveApiBaseUrl('https://evently-backend-9zfw.onrender.com/api')).toBe(
      'https://evently-backend-9zfw.onrender.com/api',
    )
    expect(resolveApiBaseUrl('https://evently-backend-9zfw.onrender.com/api/')).toBe(
      'https://evently-backend-9zfw.onrender.com/api',
    )
  })

  it('appends /api when configured with a bare backend origin', () => {
    expect(resolveApiBaseUrl('https://evently-backend-9zfw.onrender.com')).toBe(
      'https://evently-backend-9zfw.onrender.com/api',
    )
    expect(resolveApiBaseUrl('https://evently-backend-9zfw.onrender.com/')).toBe(
      'https://evently-backend-9zfw.onrender.com/api',
    )
  })
})

it('includes same-origin cookies without adding an Authorization header', async () => {
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify({ id: 'u-1' }), { status: 200 }),
  )

  await api('/auth/me')

  expect(fetchSpy).toHaveBeenCalledWith(
    '/api/auth/me',
    expect.objectContaining({ credentials: 'include' }),
  )
  expect(fetchSpy.mock.calls[0]?.[1]?.headers).not.toHaveProperty('Authorization')
  expect(api.length).toBeLessThanOrEqual(2)
})

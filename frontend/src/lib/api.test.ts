import { describe, expect, it, vi } from 'vitest'
import vercelConfig from '../../vercel.json'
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

describe('vercel production proxy configuration', () => {
  it('rewrites /api/* to the Render backend before the SPA fallback and disables API caching', () => {
    expect(vercelConfig.rewrites[0]).toEqual({
      source: '/api/(.*)',
      destination: 'https://evently-backend-9zfw.onrender.com/api/$1',
    })
    expect(vercelConfig.rewrites[1]).toEqual({
      source: '/(.*)',
      destination: '/index.html',
    })
    expect(vercelConfig.headers).toContainEqual({
      source: '/api/(.*)',
      headers: [{ key: 'Cache-Control', value: 'no-store' }],
    })
  })
})

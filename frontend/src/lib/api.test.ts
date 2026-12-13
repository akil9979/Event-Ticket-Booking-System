import { describe, expect, it } from 'vitest'
import { resolveApiBaseUrl } from './api'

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

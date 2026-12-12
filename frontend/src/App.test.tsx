import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

describe('Landing page route', () => {
  beforeEach(() => {
    sessionStorage.clear()
    window.history.pushState({}, '', '/')
  })

  it('shows the landing page at / with real CTAs, features, categories, and footer without calling protected APIs', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    render(<App />)

    expect(fetchSpy).not.toHaveBeenCalled()
    expect(
      screen.getByRole('heading', { name: /reserve unforgettable live experiences/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /get started/i })).toHaveAttribute('href', '/register')
    expect(screen.getByRole('heading', { name: /built for confident booking/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /explore by category/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /how it works/i })).toBeInTheDocument()

    const footer = screen.getByRole('contentinfo')
    expect(within(footer).getByText(/evently/i)).toBeInTheDocument()

    fetchSpy.mockRestore()
  })
})

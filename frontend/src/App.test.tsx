import { render, screen } from '@testing-library/react'
import App from './App'

it('shows the registration page to new visitors', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: /create your account/i })).toBeInTheDocument()
})

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { Session } from '@supabase/supabase-js'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { supabase } from '../lib/supabase.ts'
import { AuthContext, type AuthState } from '../features/auth/AuthContext.ts'
import App from './App.tsx'

// Replace the real client: tests never need env vars or the network.
vi.mock('../lib/supabase.ts', () => ({
  supabase: {
    auth: {
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
    },
  },
}))

const signedIn = {
  user: { email: 'learner@example.com' },
} as Session

// Render the app as if the browser were at `path` with this auth state.
function renderAt(path: string, auth: AuthState) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthContext.Provider value={auth}>
        <App />
      </AuthContext.Provider>
    </MemoryRouter>,
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('routing', () => {
  it('sends a signed-out visitor from / to the sign-in form', () => {
    renderAt('/', { session: null, isLoading: false })

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy()
  })

  it('waits while the session is loading instead of redirecting', () => {
    renderAt('/', { session: null, isLoading: true })

    expect(screen.getByText('Loading…')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Sign in' })).toBeNull()
  })

  it('sends a signed-in user from /login to home', () => {
    renderAt('/login', { session: signedIn, isLoading: false })

    expect(screen.getByText('Signed in as learner@example.com')).toBeTruthy()
  })

  it('sends unknown URLs home', () => {
    renderAt('/no-such-page', { session: signedIn, isLoading: false })

    expect(screen.getByText('Signed in as learner@example.com')).toBeTruthy()
  })
})

describe('sign up', () => {
  it('sends the timezone and asks the user to confirm their email', async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValue({
      data: { user: null, session: null },
      error: null,
    })
    renderAt('/login', { session: null, isLoading: false })

    fireEvent.click(screen.getByRole('button', { name: /create an account/i }))
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'learner@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'secret123' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(
      await screen.findByText('Check your email to confirm your account'),
    ).toBeTruthy()
    expect(supabase.auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          data: {
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          },
          emailRedirectTo: window.location.origin,
        }),
      }),
    )
  })
})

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

  it('sends a signed-in user from /login to the Entries page', () => {
    renderAt('/login', { session: signedIn, isLoading: false })

    expect(screen.getByRole('heading', { name: 'Entries' })).toBeTruthy()
  })

  it('sends unknown URLs to the Entries page', () => {
    renderAt('/no-such-page', { session: signedIn, isLoading: false })

    expect(screen.getByRole('heading', { name: 'Entries' })).toBeTruthy()
  })

  it('redirects / to the Entries page when signed in', () => {
    renderAt('/', { session: signedIn, isLoading: false })

    expect(screen.getByRole('heading', { name: 'Entries' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'New entry' })).toBeTruthy()
  })
})

describe('app shell', () => {
  it('marks the Entries tab as the current page', () => {
    renderAt('/entries', { session: signedIn, isLoading: false })

    const tab = screen.getByRole('link', { name: 'Entries' })

    expect(tab.getAttribute('aria-current')).toBe('page')
  })

  it.each(['Vocab', 'Profile', 'Settings'])(
    'shows %s as a disabled tab, not a link',
    (label) => {
      renderAt('/entries', { session: signedIn, isLoading: false })

      const nav = screen.getByRole('navigation', { name: 'Main' })
      const tab = screen
        .getByText(label, { selector: 'span' })
        .closest('[aria-disabled]')

      expect(tab?.getAttribute('aria-disabled')).toBe('true')
      expect(tab?.tagName).toBe('SPAN')
      expect(nav.contains(tab)).toBe(true)
      expect(screen.queryByRole('link', { name: new RegExp(label) })).toBeNull()
    },
  )

  it('signs the user out from the avatar menu', () => {
    // Arrange: signed in, on the Entries page
    renderAt('/entries', { session: signedIn, isLoading: false })

    // Act: open the menu from the avatar button (named by the email's local part), then sign out
    fireEvent.click(screen.getByRole('button', { name: /learner/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))

    // Assert
    expect(supabase.auth.signOut).toHaveBeenCalledTimes(1)
  })
})

describe('sign in', () => {
  it('does not show validation errors while typing before blur or submit', () => {
    renderAt('/login', { session: null, isLoading: false })

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'not-an-email' },
    })

    expect(screen.queryByText('Enter a valid email address')).toBeNull()
  })

  it('shows errors on blur when fields are incomplete or invalid', () => {
    renderAt('/login', { session: null, isLoading: false })

    const emailInput = screen.getByLabelText('Email')
    fireEvent.change(emailInput, { target: { value: 'learner' } })
    fireEvent.blur(emailInput)

    expect(screen.getByText('Enter a valid email address')).toBeTruthy()

    const passwordInput = screen.getByLabelText('Password')
    fireEvent.blur(passwordInput)

    expect(screen.getByText('Password is required')).toBeTruthy()
  })

  it('blocks submit when fields are incomplete and does not call signInWithPassword', () => {
    renderAt('/login', { session: null, isLoading: false })

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(screen.getByText('Email is required')).toBeTruthy()
    expect(screen.getByText('Password is required')).toBeTruthy()
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled()
  })

  it('shows the server error when the password is wrong', async () => {
    vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
      data: { user: null, session: null },
      error: { message: 'Invalid login credentials' } as never,
    })
    renderAt('/login', { session: null, isLoading: false })

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'learner@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'wrongpass' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Invalid login credentials')).toBeTruthy()
  })
})

describe('show/hide password', () => {
  it('reveals and re-hides the password when its toggle is clicked', () => {
    renderAt('/login', { session: null, isLoading: false })
    const passwordInput = screen.getByLabelText('Password')
    expect(passwordInput.getAttribute('type')).toBe('password')

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))

    expect(passwordInput.getAttribute('type')).toBe('text')
    const hideButton = screen.getByRole('button', { name: 'Hide password' })
    expect(hideButton.getAttribute('aria-pressed')).toBe('true')
    expect(hideButton.textContent).toBe('Hide')

    fireEvent.click(hideButton)

    expect(passwordInput.getAttribute('type')).toBe('password')
    const showButton = screen.getByRole('button', { name: 'Show password' })
    expect(showButton.getAttribute('aria-pressed')).toBe('false')
    expect(showButton.textContent).toBe('Show')
  })

  it('toggles password and confirm password independently', () => {
    renderAt('/login', { session: null, isLoading: false })
    fireEvent.click(screen.getByRole('button', { name: /create an account/i }))
    const passwordInput = screen.getByLabelText('Password')
    const confirmInput = screen.getByLabelText('Confirm password')

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))

    expect(passwordInput.getAttribute('type')).toBe('text')
    expect(confirmInput.getAttribute('type')).toBe('password')

    fireEvent.click(
      screen.getByRole('button', { name: 'Show confirm password' }),
    )

    expect(passwordInput.getAttribute('type')).toBe('text')
    expect(confirmInput.getAttribute('type')).toBe('text')

    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }))

    expect(passwordInput.getAttribute('type')).toBe('password')
    expect(confirmInput.getAttribute('type')).toBe('text')
  })
})

describe('switching between sign in and create account', () => {
  it('clears email, password and confirm password when switching modes', () => {
    renderAt('/login', { session: null, isLoading: false })
    fireEvent.click(screen.getByRole('button', { name: /create an account/i }))
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'learner@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'Secret123' },
    })
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'Secret123' },
    })

    fireEvent.click(
      screen.getByRole('button', { name: /already have an account/i }),
    )

    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('')
    expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe(
      '',
    )

    fireEvent.click(screen.getByRole('button', { name: /create an account/i }))

    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('')
    expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe(
      '',
    )
    expect(
      (screen.getByLabelText('Confirm password') as HTMLInputElement).value,
    ).toBe('')
  })

  it('hides revealed passwords again when switching modes', () => {
    renderAt('/login', { session: null, isLoading: false })
    fireEvent.click(screen.getByRole('button', { name: /create an account/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Show confirm password' }),
    )

    fireEvent.click(
      screen.getByRole('button', { name: /already have an account/i }),
    )
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe(
      'password',
    )

    fireEvent.click(screen.getByRole('button', { name: /create an account/i }))
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe(
      'password',
    )
    expect(screen.getByLabelText('Confirm password').getAttribute('type')).toBe(
      'password',
    )
    expect(
      screen
        .getByRole('button', { name: 'Show password' })
        .getAttribute('aria-pressed'),
    ).toBe('false')
  })
})

describe('sign up', () => {
  it('shows confirm password only in sign-up mode', () => {
    renderAt('/login', { session: null, isLoading: false })

    expect(screen.queryByLabelText('Confirm password')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /create an account/i }))
    expect(screen.getByLabelText('Confirm password')).toBeTruthy()
  })

  it.each(['Ab123', 'Secret', 'secret123'])(
    'rejects weak password %s on blur and submit',
    (weakPassword) => {
      renderAt('/login', { session: null, isLoading: false })

      fireEvent.click(
        screen.getByRole('button', { name: /create an account/i }),
      )
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'learner@example.com' },
      })
      const passwordInput = screen.getByLabelText('Password')
      fireEvent.change(passwordInput, { target: { value: weakPassword } })
      fireEvent.blur(passwordInput)

      expect(
        screen.getByText(
          'Password must be at least 6 characters and include a number and a capital letter',
        ),
      ).toBeTruthy()

      fireEvent.change(screen.getByLabelText('Confirm password'), {
        target: { value: weakPassword },
      })
      fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

      expect(supabase.auth.signUp).not.toHaveBeenCalled()
    },
  )

  it('requires confirm password to match password', () => {
    renderAt('/login', { session: null, isLoading: false })

    fireEvent.click(screen.getByRole('button', { name: /create an account/i }))
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'learner@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'Secret123' },
    })
    const confirmInput = screen.getByLabelText('Confirm password')
    fireEvent.change(confirmInput, { target: { value: 'Secret456' } })
    fireEvent.blur(confirmInput)

    expect(screen.getByText('Passwords do not match')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(supabase.auth.signUp).not.toHaveBeenCalled()
  })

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
      target: { value: 'Secret123' },
    })
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'Secret123' },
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

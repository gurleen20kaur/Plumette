import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase.ts'
import { hasErrors, validateAuthForm, type AuthMode } from './validation.ts'

type TouchedFields = {
  email: boolean
  password: boolean
  confirmPassword: boolean
}

const initialTouched: TouchedFields = {
  email: false,
  password: false,
  confirmPassword: false,
}

export function LoginPage() {
  const [mode, setMode] = useState<AuthMode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [touched, setTouched] = useState<TouchedFields>(initialTouched)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const isSignIn = mode === 'signIn'
  const fieldErrors = validateAuthForm(mode, {
    email,
    password,
    confirmPassword,
  })
  const emailError = touched.email ? fieldErrors.email : undefined
  const passwordError = touched.password ? fieldErrors.password : undefined
  const confirmPasswordError =
    !isSignIn && touched.confirmPassword
      ? fieldErrors.confirmPassword
      : undefined

  function markTouched(field: keyof TouchedFields) {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault() // stop the browser reloading the page
    setError(null)
    setMessage(null)
    setTouched({
      email: true,
      password: true,
      confirmPassword: !isSignIn,
    })

    if (hasErrors(fieldErrors)) {
      return
    }

    setIsSubmitting(true)
    const trimmedEmail = email.trim()

    if (isSignIn) {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      })
      // On success there's nothing to do here: the session changes,
      // and RedirectIfSignedIn sends the user to /.
      if (error) setError(error.message)
    } else {
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          // Read by the profiles trigger: new.raw_user_meta_data->>'timezone'
          data: {
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          },
          // Come back to whichever site you signed up on (localhost, preview, staging).
          // Must be in Supabase's Redirect URLs list, or Supabase uses the Site URL.
          emailRedirectTo: window.location.origin,
        },
      })
      if (error) {
        setError(error.message)
      } else if (!data.session) {
        // Email confirmation is on, so there's no session until the link is clicked.
        setMessage('Check your email to confirm your account')
      }
    }

    setIsSubmitting(false)
  }

  function switchMode() {
    setMode(isSignIn ? 'signUp' : 'signIn')
    // Each form starts clean: nothing typed for one carries into the other.
    setEmail('')
    setPassword('')
    setConfirmPassword('')
    setShowPassword(false)
    setShowConfirmPassword(false)
    setTouched(initialTouched)
    setError(null)
    setMessage(null)
  }

  return (
    <main>
      <h1>Plumette</h1>
      <h2>{isSignIn ? 'Sign in' : 'Create account'}</h2>

      {/* noValidate disables native browser tooltips so errors only show via React state */}
      <form onSubmit={handleSubmit} noValidate>
        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? 'email-error' : undefined}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => markTouched('email')}
          />
        </label>
        {emailError && (
          <p id="email-error" role="alert">
            {emailError}
          </p>
        )}

        <label>
          Password
          <input
            type={showPassword ? 'text' : 'password'}
            autoComplete={isSignIn ? 'current-password' : 'new-password'}
            aria-invalid={Boolean(passwordError)}
            aria-describedby={passwordError ? 'password-error' : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onBlur={() => markTouched('password')}
          />
        </label>
        {/* Outside the <label>, so "Show" isn't part of the field's accessible name */}
        <button
          type="button"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          aria-pressed={showPassword}
          onClick={() => setShowPassword((shown) => !shown)}
        >
          {showPassword ? 'Hide' : 'Show'}
        </button>
        {passwordError && (
          <p id="password-error" role="alert">
            {passwordError}
          </p>
        )}

        {!isSignIn && (
          <>
            <label>
              Confirm password
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                aria-invalid={Boolean(confirmPasswordError)}
                aria-describedby={
                  confirmPasswordError ? 'confirm-password-error' : undefined
                }
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onBlur={() => markTouched('confirmPassword')}
              />
            </label>
            <button
              type="button"
              aria-label={
                showConfirmPassword
                  ? 'Hide confirm password'
                  : 'Show confirm password'
              }
              aria-pressed={showConfirmPassword}
              onClick={() => setShowConfirmPassword((shown) => !shown)}
            >
              {showConfirmPassword ? 'Hide' : 'Show'}
            </button>
            {confirmPasswordError && (
              <p id="confirm-password-error" role="alert">
                {confirmPasswordError}
              </p>
            )}
          </>
        )}

        <button type="submit" disabled={isSubmitting}>
          {isSignIn ? 'Sign in' : 'Create account'}
        </button>
      </form>

      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}

      <button type="button" onClick={switchMode}>
        {isSignIn
          ? 'New here? Create an account'
          : 'Already have an account? Sign in'}
      </button>
    </main>
  )
}

import { useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { supabase } from '../../lib/supabase.ts'
import { AuthBackdrop } from './AuthBackdrop.tsx'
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
    <>
      <AuthBackdrop />
      {/* relative puts the card above the fixed backdrop */}
      <main className="relative flex min-h-svh items-center justify-center p-6">
        {/* The cream card: raised surface + stacked-page shadow, so text reads over the blur */}
        <div className="flex w-full max-w-[420px] flex-col gap-4 rounded-2xl border border-plumette-ink/15 bg-plumette-raised px-8 py-9 shadow-sheet">
          {/* Wordmark: Lora 28px (DESIGN.md page-title size) */}
          <h1 className="flex items-center justify-center gap-2.5 font-serif text-[28px] leading-tight">
            {/* alt="" because the word "Plumette" right next to it already names it.
                Files in public/ are served from the site root, and the name is case-sensitive on Vercel. */}
            <img src="/Plumette-logo.svg" alt="" className="h-8 w-auto" />
            Plumette
          </h1>
          {/* Form title: Lora 500 24px (DESIGN.md modal-title size) */}
          <h2 className="mt-4 font-serif text-2xl font-medium">
            {isSignIn ? 'Sign in' : 'Create account'}
          </h2>

          {/* noValidate disables native browser tooltips so errors only show via React state */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex flex-col gap-3"
          >
            {/* Label + Input are siblings now, linked by htmlFor/id instead of nesting */}
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? 'email-error' : undefined}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => markTouched('email')}
            />
            {emailError && (
              <p id="email-error" role="alert">
                {emailError}
              </p>
            )}

            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isSignIn ? 'current-password' : 'new-password'}
              aria-invalid={Boolean(passwordError)}
              aria-describedby={passwordError ? 'password-error' : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onBlur={() => markTouched('password')}
            />
            {/* Not inside the <Label>, so "Show" isn't part of the field's accessible name */}
            <Button
              type="button"
              variant="ghost"
              className="self-start"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((shown) => !shown)}
            >
              {showPassword ? 'Hide' : 'Show'}
            </Button>
            {passwordError && (
              <p id="password-error" role="alert">
                {passwordError}
              </p>
            )}

            {!isSignIn && (
              <>
                <Label htmlFor="confirm-password">Confirm password</Label>
                <Input
                  id="confirm-password"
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
                <Button
                  type="button"
                  variant="ghost"
                  className="self-start"
                  aria-label={
                    showConfirmPassword
                      ? 'Hide confirm password'
                      : 'Show confirm password'
                  }
                  aria-pressed={showConfirmPassword}
                  onClick={() => setShowConfirmPassword((shown) => !shown)}
                >
                  {showConfirmPassword ? 'Hide' : 'Show'}
                </Button>
                {confirmPasswordError && (
                  <p id="confirm-password-error" role="alert">
                    {confirmPasswordError}
                  </p>
                )}
              </>
            )}

            <Button type="submit" disabled={isSubmitting}>
              {isSignIn ? 'Sign in' : 'Create account'}
            </Button>
          </form>

          {error && <p role="alert">{error}</p>}
          {message && <p role="status">{message}</p>}

          <Button type="button" variant="ghost" onClick={switchMode}>
            {isSignIn
              ? 'New here? Create an account'
              : 'Already have an account? Sign in'}
          </Button>
        </div>
      </main>
    </>
  )
}

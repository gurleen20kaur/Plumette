import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase.ts'

type Mode = 'signIn' | 'signUp'

export function LoginPage() {
  const [mode, setMode] = useState<Mode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault() // stop the browser reloading the page
    setIsSubmitting(true)
    setError(null)
    setMessage(null)

    if (mode === 'signIn') {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      // On success there's nothing to do here: the session changes,
      // and RedirectIfSignedIn sends the user to /.
      if (error) setError(error.message)
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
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
    setMode(mode === 'signIn' ? 'signUp' : 'signIn')
    setError(null)
    setMessage(null)
  }

  const isSignIn = mode === 'signIn'

  return (
    <main>
      <h1>Plumette</h1>
      <h2>{isSignIn ? 'Sign in' : 'Create account'}</h2>

      <form onSubmit={handleSubmit}>
        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete={isSignIn ? 'current-password' : 'new-password'}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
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

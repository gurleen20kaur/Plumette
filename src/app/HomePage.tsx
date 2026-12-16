import { supabase } from '../lib/supabase.ts'
import { useSession } from '../features/auth/AuthContext.ts'

export function HomePage() {
  const { session } = useSession()

  return (
    <main>
      <h1>Plumette</h1>
      <p>Signed in as {session?.user.email}</p>
      {/* After sign out the session becomes null and RequireAuth sends you to /login. */}
      <button type="button" onClick={() => supabase.auth.signOut()}>
        Sign out
      </button>
    </main>
  )
}

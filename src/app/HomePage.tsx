import { Button } from '@/components/ui/button'
import { supabase } from '../lib/supabase.ts'
import { useSession } from '../features/auth/AuthContext.ts'

export function HomePage() {
  const { session } = useSession()

  return (
    <main className="flex flex-col items-start gap-4 p-6">
      <h1>Plumette</h1>
      <p>Signed in as {session?.user.email}</p>
      {/* After sign out the session becomes null and RequireAuth sends you to /login. */}
      <Button
        type="button"
        variant="secondary"
        onClick={() => supabase.auth.signOut()}
      >
        Sign out
      </Button>
    </main>
  )
}

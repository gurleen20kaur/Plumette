import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useSession } from './AuthContext.ts'

// The mirror of RequireAuth, for /login: signed-in users go home.
export function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const { session, isLoading } = useSession()

  if (isLoading) return <p>Loading…</p>

  if (session) return <Navigate to="/" replace />

  return children
}

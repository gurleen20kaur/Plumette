import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useSession } from './AuthContext.ts'

// Wraps pages that need a signed-in user.
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, isLoading } = useSession()

  // Wait: on a confirmation link the session is still being read from the URL.
  // Redirecting now would bounce a user who is about to be signed in.
  if (isLoading) return <p>Loading…</p>

  if (!session) return <Navigate to="/login" replace />

  return children
}

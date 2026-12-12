import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'

export type AuthState = {
  session: Session | null
  // true until supabase-js has finished reading the stored session
  // (and any confirmation link in the URL). Never redirect while this is true.
  isLoading: boolean
}

export const AuthContext = createContext<AuthState | null>(null)

export function useSession(): AuthState {
  const value = useContext(AuthContext)
  if (!value) {
    throw new Error('useSession must be used inside <AuthProvider>')
  }
  return value
}

import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types.ts'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error(
    'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Add them to .env.local (and to Vercel for deploys).',
  )
}

// One client for the whole app. It stores the session in localStorage and,
// on page load, picks up the session from an email confirmation link.
// <Database> comes from database.types.ts, generated from the staging schema
// (re-run `npx supabase gen types typescript --linked` after each migration),
// so a misspelt table or column name is a compile error.
export const supabase = createClient<Database>(url, anonKey, {
  auth: {
    // 'implicit' (the default, written out on purpose): the confirmation link
    // works even when opened on a different device from the one that signed up.
    // 'pkce' would require the same browser.
    flowType: 'implicit',
  },
})

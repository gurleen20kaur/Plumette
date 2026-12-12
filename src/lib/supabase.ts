import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error(
    'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Add them to .env.local (and to Vercel for deploys).',
  )
}

// One client for the whole app. It stores the session in localStorage and,
// on page load, picks up the session from an email confirmation link.
export const supabase = createClient(url, anonKey, {
  auth: {
    // 'implicit' (the default, written out on purpose): the confirmation link
    // works even when opened on a different device from the one that signed up.
    // 'pkce' would require the same browser.
    flowType: 'implicit',
  },
})

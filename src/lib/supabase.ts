import { createBrowserClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createBrowserClient(url, key)

/**
 * For password resets. The normal client's links only open in the browser that asked for them, and
 * people often ask on a computer and read their mail on a phone; this one's links open anywhere.
 * It keeps its session to itself, so opening a link does not replace whoever is signed in.
 */
export const createResetClient = () => createClient(url, key, {
  auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'password-reset' },
})

export const sendPasswordReset = (email: string) =>
  createResetClient().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` })

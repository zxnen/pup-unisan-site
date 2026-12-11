import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Public values only — anon/publishable key, never a service-role key.
// Local dev: copy .env.example to .env.local and fill these in from the
// NEW Supabase project (none exists yet as of 2026-11-29).
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured =
  typeof url === 'string' &&
  /^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(url) &&
  typeof anonKey === 'string' &&
  anonKey.length > 20 &&
  !anonKey.startsWith('YOUR_') &&
  !anonKey.startsWith('sb_secret_')

export const supabase: SupabaseClient | null = isConfigured
  ? createClient(url as string, anonKey as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export const backendProblem = !isConfigured
  ? 'This site is not connected to Supabase yet. Copy .env.example to .env.local and set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from the new Supabase project.'
  : null

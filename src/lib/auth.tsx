import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from './supabase'

/** Google sign-in is skipped for now (Dec 11, 2026): enabling it needs a
 *  Google Cloud OAuth client, and Google Cloud requires 2-step
 *  verification on the account — Ian has no phone for that. Email +
 *  password is the only login. The Google functions below stay ready;
 *  set VITE_GOOGLE_AUTH_ENABLED=true (and enable the Google provider in
 *  Supabase) to bring the Google UI back. Default: false. */
export const GOOGLE_AUTH_ENABLED = import.meta.env.VITE_GOOGLE_AUTH_ENABLED === 'true'

export type Role = 'admin' | 'lead_manager' | 'manager' | 'faculty'

export type Profile = {
  id: string
  email: string
  role: Role
  display_name: string | null
  must_onboard: boolean
}

type AuthState = {
  loading: boolean
  user: User | null
  session: Session | null
  profile: Profile | null
  /** True when Supabase is not configured yet — auth pages explain that. */
  configured: boolean
  signIn: (email: string, password: string, captchaToken?: string) => Promise<{ error?: string }>
  signInWithGoogle: () => Promise<{ error?: string }>
  linkGoogle: () => Promise<{ error?: string }>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)

  async function loadProfile(userId: string) {
    if (!supabase) return
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
    setProfile((data as Profile | null) ?? null)
  }

  async function refreshProfile() {
    if (user) await loadProfile(user.id)
  }

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setUser(data.session?.user ?? null)
      if (data.session?.user) void loadProfile(data.session.user.id).then(() => setLoading(false))
      else setLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setUser(nextSession?.user ?? null)
      if (nextSession?.user) void loadProfile(nextSession.user.id)
      else setProfile(null)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  async function signIn(email: string, password: string, captchaToken?: string) {
    if (!supabase) return { error: 'Supabase is not connected yet.' }
    // Captcha token is passed only when the Turnstile widget produced
    // one. Supabase enforces it only when Captcha protection is enabled
    // in Auth settings; without a site key, login works as before.
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
      options: captchaToken ? { captchaToken } : undefined,
    })
    return error ? { error: error.message } : {}
  }

  async function signInWithGoogle() {
    if (!supabase) return { error: 'Supabase is not connected yet.' }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/dashboard` },
    })
    return error ? { error: error.message } : {}
  }

  /** Link a Google account to the currently signed-in user (onboarding). */
  async function linkGoogle() {
    if (!supabase) return { error: 'Supabase is not connected yet.' }
    const { error } = await supabase.auth.linkIdentity({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/onboarding` },
    })
    return error ? { error: error.message } : {}
  }

  async function signOut() {
    if (supabase) await supabase.auth.signOut()
    setUser(null)
    setSession(null)
    setProfile(null)
  }

  return (
    <AuthContext.Provider
      value={{
        loading,
        user,
        session,
        profile,
        configured: supabase !== null,
        signIn,
        signInWithGoogle,
        linkGoogle,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

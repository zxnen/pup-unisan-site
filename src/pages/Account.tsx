import { useState } from 'react'
import { useAuth } from '../lib/auth'

/** /dashboard/account — per the plan: your account + link Google.
 *
 *  Password rule (Ian, 2026-11-30, clarified): the admin NEVER changes
 *  a password directly, and nobody changes their own password here.
 *  The admin only TRIGGERS a reset — sets the user's password back to
 *  the default and sets must_onboard = true. The user then logs in with
 *  the default password and sets their OWN new password in onboarding.
 *  So there is deliberately NO password form on this page, for anyone,
 *  admin included. Resetting is an admin action in accounts management
 *  (step 10); until then it is done in the Supabase Auth dashboard. */
export default function Account() {
  const { user, profile, linkGoogle, signOut } = useAuth()
  const [googleError, setGoogleError] = useState('')

  async function onLinkGoogle() {
    setGoogleError('')
    const result = await linkGoogle()
    if (result.error) setGoogleError(result.error)
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl">My account</h1>
      <p className="text-black">
        Signed in as <strong>{profile?.display_name ?? user?.email ?? ''}</strong>
        {profile ? (
          <>
            {' '}
            — role: <strong>{profile.role}</strong>
          </>
        ) : null}
      </p>

      <h2 className="mt-6 text-xl">Password</h2>
      <p className="mt-3 rounded-lg bg-amber-50 p-3 text-black" role="status">
        Passwords are changed in onboarding, after the admin resets them to the default. If you
        need a password reset, ask the admin — the admin resets it to the default, then you log
        in with that default password and set your own new one.
      </p>

      <h2 className="mt-8 text-xl">Google account</h2>
      <p className="text-black/70">
        Link your Google account so you can sign in with Google next time.
      </p>
      <button
        type="button"
        onClick={onLinkGoogle}
        className="mt-3 rounded-lg border border-gray-300 bg-white px-5 py-3 font-semibold text-black"
      >
        Link Google account
      </button>
      {googleError ? (
        <p className="mt-3 rounded-lg bg-red-50 p-3 text-red-800" role="alert">
          {googleError}
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => void signOut()}
        className="mt-8 rounded-lg border border-gray-300 bg-white px-5 py-3 font-semibold text-black"
      >
        Sign out
      </button>
    </div>
  )
}

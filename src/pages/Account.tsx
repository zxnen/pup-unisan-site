import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import AppearancePicker from '../components/AppearancePicker'
import { useAppearance } from '../lib/appearance'
import { GOOGLE_AUTH_ENABLED, useAuth, type Role } from '../lib/auth'
import { fetchOwnFaculty } from '../lib/faculty'
import {
  hasPasswordChangeRequestToday,
  requestPasswordChange,
} from '../lib/inquiries'

/** /dashboard/account — your account, appearance, password, Google.
 *
 *  Password rule (Ian, 2026-11-30, clarified): the admin NEVER changes
 *  a password directly, and nobody changes their own password here.
 *  The admin only TRIGGERS a reset — sets the user's password back to
 *  the default and sets must_onboard = true. The user then logs in with
 *  the default password and sets their OWN new password in onboarding.
 *  So there is deliberately NO password form on this page, for anyone,
 *  admin included.
 *
 *  Dec 11, 2026 (Ian): a "Request password change" button sends the
 *  request to the admin as a General inquiry (visible in Manage
 *  requests) + an activity-log entry. One request per user per day
 *  (unique duplicate_key); the current password keeps working until
 *  the admin acts. Admins don't see the button — they reset accounts
 *  (including their own) from Manage accounts.
 *
 *  Redesigned Dec 11: header card + section cards, theme tokens. */

const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin / Dev',
  lead_manager: 'Lead Manager',
  manager: 'Manager',
  faculty: 'Faculty',
}

const cardClass = 'rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6'
const eyebrowClass =
  'text-sm font-semibold tracking-widest text-maroon-700 uppercase dark:text-gold-300'
const focusClass =
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/60'

function initials(name: string) {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || '?'
  )
}

function sentMarkerKey(userId: string) {
  return `pup-password-change-request:${userId}`
}

function sentToday(userId: string) {
  try {
    const stored = localStorage.getItem(sentMarkerKey(userId))
    if (!stored) return false
    const today = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    return stored === `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`
  } catch {
    return false
  }
}

function markSentToday(userId: string) {
  try {
    const today = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    localStorage.setItem(
      sentMarkerKey(userId),
      `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`,
    )
  } catch {
    // Storage unavailable — the server duplicate_key still guards spam.
  }
}

export default function Account() {
  const { user, profile, loading, linkGoogle, signOut } = useAuth()
  const { mode, resolved } = useAppearance()
  const [googleError, setGoogleError] = useState('')
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [requestBusy, setRequestBusy] = useState(false)
  const [requestSentOverride, setRequestSentOverride] = useState(false)
  const [requestError, setRequestError] = useState('')

  const userId = user?.id
  const role = profile?.role
  const requestSent = requestSentOverride || (userId ? sentToday(userId) : false)

  useEffect(() => {
    if (!userId) return
    // Staff can read inquiries, so this also catches a request sent
    // from another device today; faculty rely on the marker above.
    void hasPasswordChangeRequestToday(userId).then((found) => {
      if (found) {
        setRequestSentOverride(true)
        markSentToday(userId)
      }
    })
    if (role === 'faculty') {
      void fetchOwnFaculty(userId).then((row) => setPhotoUrl(row?.photo_url ?? null))
    }
  }, [userId, role])

  if (loading) return <p className="py-10 text-center text-muted">Loading…</p>
  if (!user) return <Navigate to="/login" replace />

  const displayName = profile?.display_name?.trim() || user.email || 'My account'
  const loginEmail = user.email ?? profile?.email ?? ''
  const isAdmin = role === 'admin'

  async function onLinkGoogle() {
    setGoogleError('')
    const result = await linkGoogle()
    if (result.error) setGoogleError(result.error)
  }

  async function onConfirmRequest() {
    if (!user || requestBusy || requestSent) return
    setRequestBusy(true)
    setRequestError('')
    const result = await requestPasswordChange({
      userId: user.id,
      name: displayName,
      email: loginEmail,
      role: role ?? 'unknown',
    })
    setRequestBusy(false)
    if (!result.ok) {
      setRequestError(result.message)
      return
    }
    markSentToday(user.id)
    setRequestSentOverride(true)
    setConfirmOpen(false)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Header card */}
      <section className={cardClass}>
        <p className={eyebrowClass}>My account</p>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          {photoUrl ? (
            <img
              src={photoUrl}
              alt=""
              className="h-16 w-16 rounded-full object-cover ring-2 ring-gold-500"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-16 w-16 items-center justify-center rounded-full bg-maroon-700 text-xl font-bold text-white ring-2 ring-gold-500"
            >
              {initials(displayName)}
            </span>
          )}
          <div className="min-w-0">
            <h1 className="text-3xl break-words">{displayName}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-muted">
              {role ? (
                <span className="rounded-full bg-gold-500/20 px-2.5 py-0.5 text-xs font-bold text-maroon-800 dark:text-gold-300">
                  {ROLE_LABELS[role]}
                </span>
              ) : null}
              <span className="break-all">{loginEmail}</span>
            </p>
            {profile?.must_onboard ? (
              <p className="mt-2 text-sm font-semibold text-maroon-700 dark:text-gold-300">
                Onboarding pending — you will set your own password and email at next login.
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {/* Account details */}
      <section className={cardClass} aria-labelledby="account-details-heading">
        <h2 id="account-details-heading" className="text-xl">
          Account details
        </h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm font-semibold text-muted">Display name</dt>
            <dd className="mt-0.5 break-words text-ink">{displayName}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-muted">Role</dt>
            <dd className="mt-0.5 text-ink">{role ? ROLE_LABELS[role] : '—'}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-sm font-semibold text-muted">Login email</dt>
            <dd className="mt-0.5 break-all text-ink">{loginEmail}</dd>
            <p className="mt-1 text-sm text-muted">
              This is the email you sign in with. It only changes in onboarding, after an
              admin password reset.
            </p>
          </div>
        </dl>
      </section>

      {/* Appearance */}
      <section className={cardClass} aria-labelledby="account-appearance-heading">
        <h2 id="account-appearance-heading" className="text-xl">
          Appearance
        </h2>
        <p className="mt-2 text-muted">
          Choose how the website looks on this device. System follows your device's
          light/dark setting automatically.
          {mode === 'system' ? ` Right now your device is in ${resolved} mode.` : ''}
        </p>
        <div className="mt-3">
          <AppearancePicker showLabels />
        </div>
      </section>

      {/* Password */}
      <section className={cardClass} aria-labelledby="account-password-heading">
        <h2 id="account-password-heading" className="text-xl">
          Password
        </h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-ink">
          <li>You send a request below — your current password keeps working.</li>
          <li>
            The admin resets your password to the default and triggers onboarding. The
            admin never sets or sees your personal password.
          </li>
          <li>
            You log in with the default password and set your own new password in
            onboarding.
          </li>
        </ol>

        {isAdmin ? (
          <p className="mt-4 rounded-xl border border-line bg-gold-500/10 p-3 text-ink" role="status">
            You're the admin, so there's no one to send a request to. Reset accounts —
            including your own — from{' '}
            <Link
              to="/dashboard/accounts"
              className={`font-semibold text-maroon-700 underline dark:text-gold-300 ${focusClass}`}
            >
              Manage accounts
            </Link>
            . Password-change requests from other users arrive in Manage requests.
          </p>
        ) : requestSent ? (
          <p
            className="mt-4 rounded-xl border border-line bg-gold-500/10 p-3 font-semibold text-ink"
            role="status"
          >
            ✓ Request sent — the admin will see it in Manage requests. Your current
            password keeps working until the admin resets it; then you'll set your own
            new password in onboarding. You can send another request tomorrow if needed.
          </p>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                setRequestError('')
                setConfirmOpen(true)
              }}
              className={`mt-4 rounded-xl bg-maroon-700 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-maroon-800 ${focusClass}`}
            >
              Request password change
            </button>
            {requestError ? (
              <p
                className="mt-3 rounded-xl bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200"
                role="alert"
              >
                {requestError}
              </p>
            ) : null}
          </>
        )}
      </section>

      {/* Google */}
      <section className={cardClass} aria-labelledby="account-google-heading">
        <h2 id="account-google-heading" className="text-xl">
          Google account
        </h2>
        {GOOGLE_AUTH_ENABLED ? (
          <>
            <p className="mt-2 text-muted">
              Link your Google account so you can sign in with Google next time.
            </p>
            <button
              type="button"
              onClick={() => void onLinkGoogle()}
              className={`mt-3 rounded-xl border border-line bg-surface px-5 py-3 font-semibold text-ink shadow-sm transition hover:border-gold-500 ${focusClass}`}
            >
              Link Google account
            </button>
            {googleError ? (
              <p
                className="mt-3 rounded-xl bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200"
                role="alert"
              >
                {googleError}
              </p>
            ) : null}
          </>
        ) : (
          <>
            <p className="mt-2 text-muted">
              Google sign-in is not enabled yet, so linking is unavailable for now. Email
              + password login works as usual; this section will activate when Google
              sign-in is turned on.
            </p>
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="mt-3 cursor-not-allowed rounded-xl border border-line bg-surface px-5 py-3 font-semibold text-muted opacity-60"
            >
              Link Google account (not available yet)
            </button>
          </>
        )}
      </section>

      {/* Session */}
      <section className={cardClass} aria-labelledby="account-session-heading">
        <h2 id="account-session-heading" className="text-xl">
          Session
        </h2>
        <p className="mt-2 text-muted">
          Signed in as <span className="break-all font-semibold text-ink">{loginEmail}</span>{' '}
          on this device.
        </p>
        <button
          type="button"
          onClick={() => void signOut()}
          className={`mt-3 rounded-xl border border-line bg-surface px-5 py-3 font-semibold text-ink shadow-sm transition hover:border-gold-500 ${focusClass}`}
        >
          Sign out
        </button>
      </section>

      {/* Confirm dialog */}
      {confirmOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="password-request-dialog-heading"
        >
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-xl">
            <h2 id="password-request-dialog-heading" className="text-xl">
              Request a password change?
            </h2>
            <p className="mt-3 text-ink">
              This sends a request to the admin — it does not change your password now.
            </p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted">
              <li>Your current password keeps working until the admin acts.</li>
              <li>
                The admin will reset your password to the default and force onboarding.
              </li>
              <li>
                At your next login you'll use the default password, then set your own new
                password in onboarding.
              </li>
            </ul>
            {requestError ? (
              <p
                className="mt-3 rounded-xl bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200"
                role="alert"
              >
                {requestError}
              </p>
            ) : null}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={requestBusy}
                onClick={() => setConfirmOpen(false)}
                className={`rounded-xl border border-line bg-surface px-4 py-2.5 font-semibold text-ink transition hover:border-gold-500 disabled:opacity-60 ${focusClass}`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={requestBusy}
                onClick={() => void onConfirmRequest()}
                className={`rounded-xl bg-maroon-700 px-4 py-2.5 font-semibold text-white transition hover:bg-maroon-800 disabled:opacity-60 ${focusClass}`}
              >
                {requestBusy ? 'Sending…' : 'Send request'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

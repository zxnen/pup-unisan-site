import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { logActivity } from '../lib/activity'
import {
  createProfile,
  DEFAULT_PASSWORD,
  deleteProfile,
  fetchProfiles,
  makeTempEmail,
  makeTempPassword,
  triggerPasswordReset,
  updateProfileRole,
} from '../lib/admin'
import type { StaffProfile } from '../lib/types'

const ROLES: StaffProfile['role'][] = ['admin', 'lead_manager', 'manager', 'faculty']

/** /dashboard/accounts — admin only.
 *  Account creation stays MANUAL (option A): the admin creates the
 *  Auth user in Supabase → Authentication with the generated temp
 *  email + temp password, then pastes the new user's id here to
 *  create their profiles row. Roles, the password-reset trigger, and
 *  profile deletion live here. */
export default function ManageAccounts() {
  const { user, profile, loading } = useAuth()
  const [profiles, setProfiles] = useState<StaffProfile[]>([])
  const [loaded, setLoaded] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [generated, setGenerated] = useState<{ email: string; password: string } | null>(null)
  const [newUid, setNewUid] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newName, setNewName] = useState('')
  const [newRole, setNewRole] = useState<StaffProfile['role']>('faculty')
  const [resetting, setResetting] = useState<StaffProfile | null>(null)

  async function reload() {
    setProfiles(await fetchProfiles())
  }

  useEffect(() => {
    if (!user) return
    reload().then(() => setLoaded(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  if (loading || !loaded) return <p className="text-black">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.role !== 'admin') {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">Manage accounts</h1>
        <p className="text-black">Only the admin can manage accounts.</p>
      </div>
    )
  }

  function onGenerate(e: FormEvent) {
    e.preventDefault()
    if (!firstName.trim() || !lastName.trim()) {
      setError('Give the first and last name to generate the temp email.')
      return
    }
    setError('')
    const email = makeTempEmail(firstName, lastName)
    setGenerated({ email, password: makeTempPassword() })
    setNewEmail(email)
    setNewName(`${firstName.trim()} ${lastName.trim()}`)
    // Log the generation (email only — never the temp password).
    logActivity('account.temp_generated', 'profile', null, {
      summary: `Generated temp account credentials for ${email}`,
      email,
    })
  }

  async function onCreateProfile(e: FormEvent) {
    e.preventDefault()
    if (!newUid.trim() || !newEmail.trim()) {
      setNotice('Paste the new user’s UID and email first.')
      return
    }
    const result = await createProfile({
      id: newUid,
      email: newEmail,
      role: newRole,
      display_name: newName,
    })
    setNotice(
      result.ok
        ? `Account ready for ${newEmail.trim().toLowerCase()} (${newRole}). They will be forced through onboarding on first login.`
        : result.message ?? 'Could not create the account profile.',
    )
    if (result.ok) {
      setNewUid('')
      await reload()
    }
  }

  async function onRoleChange(p: StaffProfile, role: StaffProfile['role']) {
    const result = await updateProfileRole(p.id, role)
    setNotice(result.ok ? `Role for ${p.email} is now ${role}.` : result.message ?? 'Could not change the role.')
    await reload()
  }

  async function onReset(p: StaffProfile) {
    const result = await triggerPasswordReset(p.id)
    if (!result.ok) {
      setNotice(result.message ?? 'Could not trigger the reset.')
      return
    }
    setResetting(p)
    await reload()
  }

  async function onDelete(p: StaffProfile) {
    if (p.id === user?.id) {
      setNotice('You cannot delete your own account from here.')
      return
    }
    const ok = window.confirm(`Delete the profile for ${p.email}? This removes their dashboard access. The login itself must also be deleted in Supabase → Authentication.`)
    if (!ok) return
    const result = await deleteProfile(p.id)
    setNotice(result.ok ? `Profile for ${p.email} deleted.` : result.message ?? 'Could not delete the profile.')
    await reload()
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl">Manage accounts</h1>
      <p className="text-black">
        Accounts are created in Supabase → Authentication. Generate a temp email and password
        below, create the user there with them, then copy the new user's id (Authentication →
        Users → click the user → User UID) and finish the account with the form under the
        generator — no SQL Editor step needed (migration 008).
      </p>

      <form onSubmit={onGenerate} className="mt-4 rounded-xl border border-gray-300 bg-white/65 p-4">
        <h2 className="text-xl">Generate a temp account</h2>
        <label htmlFor="tmp-first" className="mt-2 block font-semibold">
          First name
        </label>
        <input id="tmp-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black" />
        <label htmlFor="tmp-last" className="mt-2 block font-semibold">
          Last name
        </label>
        <input id="tmp-last" value={lastName} onChange={(e) => setLastName(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black" />
        {error ? <p className="mt-2 text-red-800">{error}</p> : null}
        <button type="submit" className="mt-3 rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white">
          Generate temp email + password
        </button>
        {generated ? (
          <div className="mt-3 rounded-lg bg-white p-3 text-black">
            <p>
              Temp email: <strong className="select-all">{generated.email}</strong>
            </p>
            <p>
              Temp password: <strong className="select-all">{generated.password}</strong>
            </p>
            <p className="text-sm text-black/70">
              Give these to the faculty member privately. They will be forced through onboarding
              on first login and must set a real email and a new password.
            </p>
          </div>
        ) : null}
      </form>

      <form onSubmit={onCreateProfile} className="mt-4 rounded-xl border border-gray-300 bg-white/65 p-4">
        <h2 className="text-xl">Finish creating the account</h2>
        <p className="text-black">
          After creating the Auth user in Supabase, paste their User UID here to give them a
          role and dashboard access.
        </p>
        <label htmlFor="new-uid" className="mt-2 block font-semibold">
          User UID (from Supabase → Authentication)
        </label>
        <input id="new-uid" value={newUid} onChange={(e) => setNewUid(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black" />
        <label htmlFor="new-email" className="mt-2 block font-semibold">
          Email (the temp email you created them with)
        </label>
        <input id="new-email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black" />
        <label htmlFor="new-name" className="mt-2 block font-semibold">
          Display name
        </label>
        <input id="new-name" value={newName} onChange={(e) => setNewName(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black" />
        <label htmlFor="new-role" className="mt-2 block font-semibold">
          Role
        </label>
        <select id="new-role" value={newRole} onChange={(e) => setNewRole(e.target.value as StaffProfile['role'])} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black">
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <button type="submit" className="mt-3 rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white">
          Create account profile
        </button>
      </form>

      {notice ? <p className="mt-3 text-sm text-black">{notice}</p> : null}

      <h2 className="mt-6 text-2xl">All accounts</h2>
      {profiles.length === 0 ? (
        <p className="text-black">No accounts found.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {profiles.map((p) => (
            <li key={p.id} className="rounded-xl border border-gray-300 bg-white/65 p-4">
              <p className="font-semibold text-black">
                {p.display_name ?? p.email} {p.must_onboard ? <span className="text-sm font-normal text-black/70">(onboarding pending)</span> : null}
              </p>
              <p className="text-sm text-black/70">{p.email}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label htmlFor={`role-${p.id}`} className="text-sm font-semibold">
                  Role
                </label>
                <select
                  id={`role-${p.id}`}
                  value={p.role}
                  onChange={(e) => void onRoleChange(p, e.target.value as StaffProfile['role'])}
                  className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-black"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void onReset(p)}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-2 font-semibold text-black"
                >
                  Reset password
                </button>
                <button
                  type="button"
                  onClick={() => void onDelete(p)}
                  className="rounded-lg border border-red-300 bg-white px-3 py-2 font-semibold text-red-800"
                >
                  Delete profile
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {resetting ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Password reset triggered">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-2xl">Password reset triggered</h2>
            <p className="mt-2 text-black">
              {resetting.email} will be forced through onboarding on next login and must set a
              new password there.
            </p>
            <p className="mt-2 text-black">
              <strong>Still do this in Supabase → Authentication:</strong> open the user and set
              their password back to the default:
            </p>
            <p className="mt-2 rounded-lg bg-white/65 p-3 text-black">
              Default password: <strong className="select-all">{DEFAULT_PASSWORD}</strong>
            </p>
            <button type="button" onClick={() => setResetting(null)} className="mt-4 rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white">
              Done
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

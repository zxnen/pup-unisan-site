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

const ROLE_LABEL: Record<StaffProfile['role'], string> = {
  admin: 'Admin',
  lead_manager: 'Lead Manager',
  manager: 'Manager',
  faculty: 'Faculty',
}

const ROLE_BADGE: Record<StaffProfile['role'], string> = {
  admin: 'bg-maroon-700 text-white',
  lead_manager: 'bg-gold-100 text-yellow-900 dark:bg-yellow-900 dark:text-yellow-100',
  manager: 'bg-blue-100 text-blue-900 dark:bg-blue-900 dark:text-blue-100',
  faculty: 'bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100',
}

const inputCls =
  'w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-gold-500'
const btnPrimary =
  'rounded-lg bg-maroon-700 px-5 py-3 font-semibold text-white hover:opacity-90 disabled:opacity-60'
const btnGhost =
  'rounded-lg border border-line bg-surface px-4 py-2 font-semibold text-ink hover:border-gold-500 disabled:opacity-60'
const labelCls = 'mt-3 block font-semibold text-ink'

function initials(name: string): string {
  return (
    name
      .replace(/@.*/, '')
      .split(/[\s.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || '?'
  )
}

type RoleFilter = 'all' | StaffProfile['role'] | 'pending'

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
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all')
  const [copied, setCopied] = useState('')

  async function reload() {
    setProfiles(await fetchProfiles())
  }

  useEffect(() => {
    if (!user) return
    reload().then(() => setLoaded(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const counts = {
    total: profiles.length,
    admin: profiles.filter((p) => p.role === 'admin').length,
    faculty: profiles.filter((p) => p.role === 'faculty').length,
    managers: profiles.filter((p) => p.role === 'manager' || p.role === 'lead_manager').length,
    pending: profiles.filter((p) => p.must_onboard).length,
  }
  const visibleProfiles = profiles.filter((p) => {
    if (roleFilter === 'pending' && !p.must_onboard) return false
    if (roleFilter !== 'all' && roleFilter !== 'pending' && p.role !== roleFilter) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return [p.display_name ?? '', p.email, ROLE_LABEL[p.role]].join(' ').toLowerCase().includes(q)
  })

  if (loading || !loaded) return <p className="text-ink">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.role !== 'admin') {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">Manage accounts</h1>
        <p className="text-ink">Only the admin can manage accounts.</p>
      </div>
    )
  }

  async function copyText(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(label)
      window.setTimeout(() => setCopied(''), 2000)
    } catch {
      setNotice('Copy failed — select the text and copy it manually.')
    }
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
    if (p.id === user?.id) {
      setNotice('You cannot change your own role. Ask another admin to do it.')
      return
    }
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

  function clearFilters() {
    setSearch('')
    setRoleFilter('all')
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-bold uppercase tracking-wide text-gold-600 dark:text-gold-300">
        Admin · Accounts
      </p>
      <h1 className="text-3xl">Manage accounts</h1>
      <p className="mt-2 max-w-xl text-muted">
        Accounts are created in Supabase → Authentication. Generate a temp email and password
        below, create the user there with them, then copy the new user's id (Authentication →
        Users → click the user → User UID) and finish the account with the form under the
        generator — no SQL Editor step needed (migration 008).
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(
          [
            ['Total', counts.total],
            ['Admin', counts.admin],
            ['Faculty', counts.faculty],
            ['Managers', counts.managers],
            ['Onboarding pending', counts.pending],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-surface p-3 text-center">
            <p className="text-2xl font-bold text-ink">{value}</p>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
          </div>
        ))}
      </div>

      <form onSubmit={onGenerate} className="mt-4 rounded-2xl border border-line bg-surface p-4">
        <h2 className="text-xl">Generate a temp account</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>Enter the person's name and generate the temp email + password.</li>
          <li>Create the user in Supabase → Authentication with those credentials.</li>
          <li>Copy their User UID and finish the account in the form below.</li>
        </ol>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="tmp-first" className={labelCls}>
              First name
            </label>
            <input id="tmp-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="tmp-last" className={labelCls}>
              Last name
            </label>
            <input id="tmp-last" value={lastName} onChange={(e) => setLastName(e.target.value)} className={inputCls} />
          </div>
        </div>
        {error ? <p className="mt-2 text-red-700 dark:text-red-300">{error}</p> : null}
        <button type="submit" className={`${btnPrimary} mt-3`}>
          Generate temp email + password
        </button>
        {generated ? (
          <div className="mt-3 rounded-xl border border-gold-500 bg-surface p-3 text-ink">
            <p className="flex flex-wrap items-center gap-2">
              Temp email: <strong className="select-all break-all">{generated.email}</strong>
              <button type="button" className={`${btnGhost} px-3 py-1 text-sm`} onClick={() => void copyText('email', generated.email)}>
                {copied === 'email' ? '✓ Copied' : 'Copy'}
              </button>
            </p>
            <p className="mt-2 flex flex-wrap items-center gap-2">
              Temp password: <strong className="select-all break-all">{generated.password}</strong>
              <button type="button" className={`${btnGhost} px-3 py-1 text-sm`} onClick={() => void copyText('password', generated.password)}>
                {copied === 'password' ? '✓ Copied' : 'Copy'}
              </button>
            </p>
            <p className="mt-2 text-sm text-muted">
              Give these to the faculty member privately. They will be forced through onboarding
              on first login and must set a real email and a new password.
            </p>
          </div>
        ) : null}
      </form>

      <form onSubmit={onCreateProfile} className="mt-4 rounded-2xl border border-line bg-surface p-4">
        <h2 className="text-xl">Finish creating the account</h2>
        <p className="mt-1 text-muted">
          After creating the Auth user in Supabase, paste their User UID here to give them a
          role and dashboard access.
        </p>
        <label htmlFor="new-uid" className={labelCls}>
          User UID (from Supabase → Authentication)
        </label>
        <input id="new-uid" value={newUid} onChange={(e) => setNewUid(e.target.value)} className={inputCls} />
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="new-email" className={labelCls}>
              Email (the temp email you created them with)
            </label>
            <input id="new-email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="new-name" className={labelCls}>
              Display name
            </label>
            <input id="new-name" value={newName} onChange={(e) => setNewName(e.target.value)} className={inputCls} />
          </div>
        </div>
        <label htmlFor="new-role" className={labelCls}>
          Role
        </label>
        <select id="new-role" value={newRole} onChange={(e) => setNewRole(e.target.value as StaffProfile['role'])} className={inputCls}>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </select>
        <button type="submit" className={`${btnPrimary} mt-3`}>
          Create account profile
        </button>
      </form>

      {notice ? (
        <p className="mt-3 rounded-lg border border-line bg-surface p-3 text-sm text-ink">{notice}</p>
      ) : null}

      <h2 className="mt-6 text-2xl">All accounts</h2>

      <div className="sticky top-0 z-10 mt-3 rounded-2xl border border-line bg-surface/95 p-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, role…"
            aria-label="Search accounts"
            className="min-w-52 flex-1 rounded-lg border border-line bg-surface px-3 py-2.5 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-gold-500"
          />
          {(
            [
              ['all', `All (${counts.total})`],
              ['admin', `Admin (${counts.admin})`],
              ['faculty', `Faculty (${counts.faculty})`],
              ['lead_manager', 'Lead Manager'],
              ['manager', 'Manager'],
              ['pending', `Onboarding pending (${counts.pending})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={roleFilter === key}
              onClick={() => setRoleFilter(key)}
              className={`rounded-full px-3 py-2 text-sm font-semibold ${
                roleFilter === key
                  ? 'bg-maroon-700 text-white'
                  : 'border border-line bg-surface text-ink hover:border-gold-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">
          Showing {visibleProfiles.length} of {counts.total}
          {search || roleFilter !== 'all' ? (
            <>
              {' · '}
              <button type="button" className="font-semibold underline" onClick={clearFilters}>
                Clear search & filters
              </button>
            </>
          ) : null}
        </p>
      </div>

      {profiles.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="text-ink">No accounts found.</p>
        </div>
      ) : visibleProfiles.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="text-ink">No accounts match your search or filter.</p>
          <button type="button" className={`${btnGhost} mt-3`} onClick={clearFilters}>
            Clear search & filters
          </button>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {visibleProfiles.map((p) => (
            <li key={p.id} className="rounded-2xl border border-line bg-surface p-4">
              <div className="flex items-start gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-maroon-700 font-bold text-white ring-2 ring-gold-500">
                  {initials(p.display_name ?? p.email)}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-ink">
                    {p.display_name ?? p.email}{' '}
                    <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-bold ${ROLE_BADGE[p.role]}`}>
                      {ROLE_LABEL[p.role]}
                    </span>
                    {p.must_onboard ? (
                      <span className="ml-1 rounded-full bg-gold-100 px-2 py-0.5 text-xs font-bold text-yellow-900 dark:bg-yellow-900 dark:text-yellow-100">
                        Onboarding pending
                      </span>
                    ) : (
                      <span className="ml-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-900 dark:bg-green-900 dark:text-green-100">
                        Active
                      </span>
                    )}
                    {p.id === user.id ? (
                      <span className="ml-1 rounded-full bg-gray-200 px-2 py-0.5 text-xs font-bold text-gray-800 dark:bg-gray-700 dark:text-gray-100">
                        You
                      </span>
                    ) : null}
                  </p>
                  <p className="break-all text-sm text-muted">{p.email}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label htmlFor={`role-${p.id}`} className="text-sm font-semibold text-ink">
                  Role
                </label>
                <select
                  id={`role-${p.id}`}
                  value={p.role}
                  disabled={p.id === user.id}
                  title={p.id === user.id ? 'You cannot change your own role' : undefined}
                  onChange={(e) => void onRoleChange(p, e.target.value as StaffProfile['role'])}
                  className="rounded-lg border border-line bg-surface px-2 py-1.5 text-ink focus:outline-none focus:ring-2 focus:ring-gold-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </select>
                <button type="button" onClick={() => void onReset(p)} className={btnGhost}>
                  Reset password
                </button>
                <button
                  type="button"
                  disabled={p.id === user.id}
                  title={p.id === user.id ? 'You cannot delete your own account' : undefined}
                  onClick={() => void onDelete(p)}
                  className="ml-auto rounded-lg border border-red-300 bg-surface px-4 py-2 font-semibold text-red-800 hover:border-red-500 disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-300"
                >
                  Delete profile
                </button>
              </div>
              {p.id === user.id ? (
                <p className="mt-2 text-sm text-muted">
                  This is your own account — role change and delete are disabled so you cannot lock
                  yourself out. Another admin can make those changes.
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {resetting ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Password reset triggered">
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-xl">
            <h2 className="text-2xl">Password reset triggered</h2>
            <p className="mt-2 text-ink">
              {resetting.email} will be forced through onboarding on next login and must set a
              new password there.
            </p>
            <p className="mt-2 text-ink">
              <strong>Still do this in Supabase → Authentication:</strong> open the user and set
              their password back to the default:
            </p>
            <p className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface p-3 text-ink">
              Default password: <strong className="select-all break-all">{DEFAULT_PASSWORD}</strong>
              <button type="button" className={`${btnGhost} px-3 py-1 text-sm`} onClick={() => void copyText('default', DEFAULT_PASSWORD)}>
                {copied === 'default' ? '✓ Copied' : 'Copy'}
              </button>
            </p>
            <button type="button" onClick={() => setResetting(null)} className={`${btnPrimary} mt-4`}>
              Done
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

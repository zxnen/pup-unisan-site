import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { fetchAllFaculty, setFacultyVisible } from '../lib/admin'
import { missingPublicFields } from '../lib/faculty'
import type { Faculty } from '../lib/types'

const btnGhost =
  'rounded-lg border border-line bg-surface px-4 py-2 font-semibold text-ink hover:border-gold-500 disabled:opacity-60'

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || '?'
  )
}

function missingOf(f: Faculty): string[] {
  return missingPublicFields({
    name: f.name,
    position: f.position,
    department: f.department,
    email: f.email,
    bio: f.bio ?? '',
    socials: {},
    photo_url: f.photo_url ?? null,
  })
}

type StatusFilter = 'all' | 'public' | 'hidden' | 'incomplete' | 'unlinked'

/** /dashboard/faculty — admin only.
 *  Lists every faculty profile with its public status (which of the
 *  five required fields are still missing) and an admin Hide / Show
 *  override on top of the auto-public rule. */
export default function ManageFaculty() {
  const { user, profile, loading } = useAuth()
  const [faculty, setFaculty] = useState<Faculty[]>([])
  const [loaded, setLoaded] = useState(false)
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  async function reload() {
    setFaculty(await fetchAllFaculty())
  }

  useEffect(() => {
    if (!user) return
    reload().then(() => setLoaded(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const counts = {
    total: faculty.length,
    public: faculty.filter((f) => f.is_visible).length,
    hidden: faculty.filter((f) => !f.is_visible).length,
    incomplete: faculty.filter((f) => missingOf(f).length > 0).length,
    unlinked: faculty.filter((f) => !f.auth_user_id).length,
  }
  const visibleFaculty = faculty.filter((f) => {
    if (statusFilter === 'public' && !f.is_visible) return false
    if (statusFilter === 'hidden' && f.is_visible) return false
    if (statusFilter === 'incomplete' && missingOf(f).length === 0) return false
    if (statusFilter === 'unlinked' && f.auth_user_id) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return [f.name, f.position, f.department, f.email].join(' ').toLowerCase().includes(q)
  })

  if (loading || !loaded) return <p className="text-ink">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.role !== 'admin') {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">Manage faculty</h1>
        <p className="text-ink">Only the admin can manage faculty.</p>
      </div>
    )
  }

  async function onToggle(f: Faculty) {
    const result = await setFacultyVisible(f.id, !f.is_visible)
    setNotice(
      result.ok
        ? f.is_visible
          ? `${f.name} is now hidden from the public Faculty page.`
          : `${f.name} is now shown on the public Faculty page.`
        : result.message ?? 'Could not change the profile.',
    )
    await reload()
  }

  function clearFilters() {
    setSearch('')
    setStatusFilter('all')
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-bold uppercase tracking-wide text-gold-600 dark:text-gold-300">
        Admin · Directory
      </p>
      <h1 className="text-3xl">Manage faculty</h1>
      <p className="mt-2 max-w-xl text-muted">
        A profile goes public automatically when name, position, department, email, and profile
        picture are all filled. The Hide / Show button is an admin override on top of that rule.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(
          [
            ['Total', counts.total],
            ['Public', counts.public],
            ['Hidden', counts.hidden],
            ['Missing fields', counts.incomplete],
            ['No account', counts.unlinked],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-surface p-3 text-center">
            <p className="text-2xl font-bold text-ink">{value}</p>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
          </div>
        ))}
      </div>

      <div className="sticky top-0 z-10 mt-4 rounded-2xl border border-line bg-surface/95 p-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, position, department, email…"
            aria-label="Search faculty"
            className="min-w-52 flex-1 rounded-lg border border-line bg-surface px-3 py-2.5 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-gold-500"
          />
          {(
            [
              ['all', `All (${counts.total})`],
              ['public', `Public (${counts.public})`],
              ['hidden', `Hidden (${counts.hidden})`],
              ['incomplete', `Incomplete (${counts.incomplete})`],
              ['unlinked', `No account (${counts.unlinked})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={statusFilter === key}
              onClick={() => setStatusFilter(key)}
              className={`rounded-full px-3 py-2 text-sm font-semibold ${
                statusFilter === key
                  ? 'bg-maroon-700 text-white'
                  : 'border border-line bg-surface text-ink hover:border-gold-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">
          Showing {visibleFaculty.length} of {counts.total}
          {search || statusFilter !== 'all' ? (
            <>
              {' · '}
              <button type="button" className="font-semibold underline" onClick={clearFilters}>
                Clear search & filters
              </button>
            </>
          ) : null}
        </p>
      </div>

      {notice ? (
        <p className="mt-3 rounded-lg border border-line bg-surface p-3 text-sm text-ink">{notice}</p>
      ) : null}

      {faculty.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="text-ink">No faculty profiles yet.</p>
          <p className="mt-1 text-sm text-muted">
            Faculty appear here once their account is created in Manage accounts and they save
            their profile.
          </p>
        </div>
      ) : visibleFaculty.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="text-ink">No faculty match your search or filter.</p>
          <button type="button" className={`${btnGhost} mt-3`} onClick={clearFilters}>
            Clear search & filters
          </button>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {visibleFaculty.map((f) => {
            const missing = missingOf(f)
            return (
              <li key={f.id} className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-start gap-3">
                  {f.photo_url ? (
                    <img
                      src={f.photo_url}
                      alt=""
                      className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-gold-500"
                    />
                  ) : (
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-maroon-700 font-bold text-white ring-2 ring-gold-500">
                      {initials(f.name)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">
                      {f.name || '(no name)'}{' '}
                      <span
                        className={`ml-1 rounded-full px-2 py-0.5 text-xs font-bold ${
                          f.is_visible
                            ? 'bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100'
                            : 'bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-100'
                        }`}
                      >
                        {f.is_visible ? '● Public' : '● Hidden'}
                      </span>
                      {f.auth_user_id ? (
                        <span className="ml-1 rounded-full bg-maroon-100 px-2 py-0.5 text-xs font-bold text-maroon-900 dark:bg-maroon-900 dark:text-maroon-100">
                          Account linked
                        </span>
                      ) : (
                        <span className="ml-1 rounded-full bg-gold-100 px-2 py-0.5 text-xs font-bold text-yellow-900 dark:bg-yellow-900 dark:text-yellow-100">
                          No account linked
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-muted">
                      {f.position || '(no position)'} · {f.department || '(no department)'}
                    </p>
                    <p className="text-sm text-muted">{f.email || '(no public email)'}</p>
                    {missing.length > 0 ? (
                      <p className="mt-1 flex flex-wrap gap-1">
                        {missing.map((m) => (
                          <span
                            key={m}
                            className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-900 dark:bg-red-900 dark:text-red-100"
                          >
                            Missing: {m}
                          </span>
                        ))}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs font-semibold text-green-700 dark:text-green-300">
                        ✓ All five public fields filled
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {f.is_visible ? (
                    <Link to={`/faculty/${f.id}`} className={`${btnGhost} inline-block`}>
                      View profile
                    </Link>
                  ) : null}
                  <button type="button" onClick={() => void onToggle(f)} className={btnGhost}>
                    {f.is_visible ? 'Hide from public' : 'Show on public page'}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

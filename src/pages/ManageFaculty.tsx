import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { fetchAllFaculty, setFacultyVisible } from '../lib/admin'
import { missingPublicFields } from '../lib/faculty'
import type { Faculty } from '../lib/types'

/** /dashboard/faculty — admin only.
 *  Lists every faculty profile with its public status (which of the
 *  five required fields are still missing) and an admin Hide / Show
 *  override on top of the auto-public rule. */
export default function ManageFaculty() {
  const { user, profile, loading } = useAuth()
  const [faculty, setFaculty] = useState<Faculty[]>([])
  const [loaded, setLoaded] = useState(false)
  const [notice, setNotice] = useState('')

  async function reload() {
    setFaculty(await fetchAllFaculty())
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
        <h1 className="text-3xl">Manage faculty</h1>
        <p className="text-black">Only the admin can manage faculty.</p>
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

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl">Manage faculty</h1>
      <p className="text-black">
        A profile goes public automatically when name, position, department, email, and profile
        picture are all filled. The Hide / Show button below is an admin override on top of
        that rule.
      </p>
      {notice ? <p className="mt-3 text-sm text-black">{notice}</p> : null}
      {faculty.length === 0 ? (
        <p className="mt-4 text-black">No faculty profiles yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {faculty.map((f) => {
            const missing = missingPublicFields({
              name: f.name,
              position: f.position,
              department: f.department,
              email: f.email,
              bio: f.bio ?? '',
              socials: { facebook: '', instagram: '', x: '', linkedin: '', youtube: '', website: '' },
              photo_url: f.photo_url ?? null,
            })
            return (
              <li key={f.id} className="rounded-xl border border-gray-300 bg-white/65 p-4">
                <p className="font-semibold text-black">
                  {f.name || '(no name)'} · {f.position || '(no position)'} · {f.department || '(no department)'}
                </p>
                <p className="text-sm text-black/70">
                  {f.email || '(no public email)'} ·{' '}
                  {f.is_visible ? 'Public' : 'Hidden'}
                  {missing.length > 0 ? ` · still missing: ${missing.join(', ')}` : ' · all five fields filled'}
                </p>
                <button
                  type="button"
                  onClick={() => void onToggle(f)}
                  className="mt-2 rounded-lg border border-gray-300 bg-white px-3 py-2 font-semibold text-black"
                >
                  {f.is_visible ? 'Hide from public' : 'Show on public page'}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import SuccessModal from '../components/SuccessModal'
import { useAuth } from '../lib/auth'
import {
  BIO_MAX,
  fetchOwnFaculty,
  missingPublicFields,
  saveOwnFaculty,
  type Socials,
} from '../lib/faculty'
import type { Faculty } from '../lib/types'

const SOCIAL_FIELDS: { key: keyof Socials; label: string; placeholder: string }[] = [
  { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/your-page' },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/your-handle' },
  { key: 'x', label: 'X', placeholder: 'https://x.com/your-handle' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/your-name' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@your-channel' },
  { key: 'website', label: 'Personal website', placeholder: 'https://your-website.com' },
]

/** /dashboard/profile — faculty edit their OWN public profile.
 *  No publicity switch: a profile goes public automatically only when
 *  name, position, department, email, and profile picture are all filled. Until
 *  then it stays hidden from the public Faculty page, and this page
 *  says exactly which fields are still missing. Bio is capped at 500
 *  characters. Department is free text. Photo uploads to Supabase
 *  Storage (faculty-photos bucket, free plan). */
export default function MyProfile() {
  const { user, profile, loading } = useAuth()
  const [existing, setExisting] = useState<Faculty | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [name, setName] = useState('')
  const [position, setPosition] = useState('')
  const [department, setDepartment] = useState('')
  const [email, setEmail] = useState('')
  const [bio, setBio] = useState('')
  const [socials, setSocials] = useState<Socials>({})
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<null | { isPublic: boolean; missing: string[] }>(null)

  useEffect(() => {
    if (!user) return
    fetchOwnFaculty(user.id).then((row) => {
      setExisting(row)
      if (row) {
        setName(row.name ?? '')
        setPosition(row.position ?? '')
        setDepartment(row.department ?? '')
        setEmail(row.email ?? '')
        setBio(row.bio ?? '')
        setSocials((row.socials ?? {}) as Socials)
        setPhotoUrl(row.photo_url ?? null)
      } else {
        // Pre-fill from the account so the five required fields are
        // easier to complete: name from onboarding, email from login.
        setName(profile?.display_name ?? '')
        setEmail(user.email ?? '')
      }
      setLoaded(true)
    })
  }, [user, profile])

  if (loading || !loaded) return <p className="text-black">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  // Managers and admin have no faculty row to edit.
  if (profile && profile.role !== 'faculty') {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">My profile</h1>
        <p className="text-black">
          This page is for faculty. Your account ({profile.role}) has no faculty profile linked
          to it.
        </p>
      </div>
    )
  }

  const form = { name, position, department, email, bio, socials }
  const missing = missingPublicFields({ ...form, photo_url: photoFile ? 'pending' : photoUrl })
  const publicNow = existing ? existing.is_visible : false

  function onPhotoChange(file: File | null) {
    setPhotoFile(file)
    if (file) {
      const reader = new FileReader()
      reader.onload = () => setPhotoPreview(String(reader.result))
      reader.readAsDataURL(file)
    } else {
      setPhotoPreview(null)
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (bio.length > BIO_MAX) {
      setError(`Bio must be ${BIO_MAX} characters or less.`)
      return
    }
    for (const [key, value] of Object.entries(socials)) {
      if (value && !/^https?:\/\/.+\..+/.test(value.trim())) {
        setError(`The ${key} link does not look like a valid URL — it should start with https://`)
        return
      }
    }
    if (!user) return
    setBusy(true)
    const result = await saveOwnFaculty(user.id, existing, form, photoFile, photoUrl)
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    const after = { ...form, photo_url: photoFile ? 'pending' : photoUrl }
    setSaved({ isPublic: result.isPublic, missing: missingPublicFields(after) })
    // Reload the saved row so the public status shown is the real one.
    const row = await fetchOwnFaculty(user.id)
    if (row) {
      setExisting(row)
      setPhotoUrl(row.photo_url ?? null)
      setPhotoFile(null)
      setPhotoPreview(null)
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl">My profile</h1>
      <p className="text-black">
        This is the profile the public sees on the Faculty page. Your profile goes public
        automatically once <strong>name, position, department, email, and profile picture</strong> are all
        filled in — there is no publicity switch.
      </p>
      <p className="rounded-lg bg-amber-50 p-3 text-black" role="status">
        {publicNow
          ? 'Your profile is public on the Faculty page.'
          : missing.length === 0
            ? 'All five required fields are filled — save to make your profile public.'
            : `Your profile is not public yet —  still missing: ${missing.join(', ')}.`}
      </p>

      <form onSubmit={onSubmit} noValidate>
        <label htmlFor="fp-name" className="mt-3 block font-semibold">
          Full name *
        </label>
        <input
          id="fp-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
        />

        <label htmlFor="fp-position" className="mt-3 block font-semibold">
          Position *
        </label>
        <input
          id="fp-position"
          value={position}
          onChange={(e) => setPosition(e.target.value)}
          placeholder="e.g. Instructor I, BSIT Program Chair"
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
        />

        <label htmlFor="fp-department" className="mt-3 block font-semibold">
          Department *
        </label>
        <input
          id="fp-department"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          placeholder="e.g. Information Technology"
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
        />

        <label htmlFor="fp-email" className="mt-3 block font-semibold">
          Public email *
        </label>
        <input
          id="fp-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
        />
        <p className="text-sm text-black/70">
          This is the email shown publicly. It does not change your login email.
        </p>

        <label htmlFor="fp-photo" className="mt-3 block font-semibold">
          Profile picture *
        </label>
        {(photoPreview ?? photoUrl) ? (
          <img
            src={photoPreview ?? photoUrl ?? ''}
            alt="Your profile picture"
            className="mb-2 h-28 w-28 rounded-full object-cover"
          />
        ) : null}
        <input
          id="fp-photo"
          type="file"
          accept="image/*"
          onChange={(e) => onPhotoChange(e.target.files?.[0] ?? null)}
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
        />

        <label htmlFor="fp-bio" className="mt-3 block font-semibold">
          Bio
        </label>
        <textarea
          id="fp-bio"
          rows={4}
          value={bio}
          maxLength={BIO_MAX}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Short bio or credentials…"
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
        />
        <p className="text-sm text-black/70">
          {bio.length} / {BIO_MAX} characters
        </p>

        <h2 className="mt-6 text-xl">Socials</h2>
        <p className="text-sm text-black/70">All optional. Leave any blank to skip it.</p>
        {SOCIAL_FIELDS.map((s) => (
          <div key={s.key}>
            <label htmlFor={`fp-${s.key}`} className="mt-3 block font-semibold">
              {s.label}
            </label>
            <input
              id={`fp-${s.key}`}
              type="url"
              value={socials[s.key] ?? ''}
              onChange={(e) => setSocials((prev) => ({ ...prev, [s.key]: e.target.value }))}
              placeholder={s.placeholder}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
            />
          </div>
        ))}

        {error ? (
          <p className="mt-3 rounded-lg bg-red-50 p-3 text-red-800" role="alert">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className="mt-4 rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white disabled:opacity-60"
        >
          {busy ? 'Saving…' : 'Save profile'}
        </button>
      </form>

      {saved ? (
        <SuccessModal
          title="Profile saved"
          message={
            saved.isPublic
              ? 'Your profile is now public on the Faculty page.'
              : `Profile saved, but it is not public yet — still missing: ${saved.missing.join(', ')}.`
          }
          buttonText="Done"
          onClose={() => setSaved(null)}
        />
      ) : null}
    </div>
  )
}

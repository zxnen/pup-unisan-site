import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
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
import { useTheme } from '../theme/ThemeContext'

const SOCIAL_FIELDS: { key: keyof Socials; label: string; placeholder: string }[] = [
  { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/your-page' },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/your-handle' },
  { key: 'x', label: 'X', placeholder: 'https://x.com/your-handle' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/your-name' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@your-channel' },
  { key: 'website', label: 'Personal website', placeholder: 'https://your-website.com' },
]

const REQUIRED_FIELDS = ['name', 'position', 'department', 'email', 'profile picture'] as const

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

const inputClass =
  'w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-ink shadow-sm ' +
  'placeholder:text-muted/60 focus:border-gold-500 focus:outline-none ' +
  'focus:ring-2 focus:ring-gold-500/50 disabled:cursor-not-allowed disabled:opacity-60'
const labelClass = 'block text-sm font-semibold text-ink'
const cardClass = 'rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6'

/** /dashboard/profile — faculty edit their OWN public profile.
 *  No publicity switch: a profile goes public automatically only when
 *  name, position, department, email, and profile picture are all filled. Until
 *  then it stays hidden from the public Faculty page, and this page
 *  says exactly which fields are still missing. Bio is capped at 500
 *  characters. Department is free text. Photo uploads to Supabase
 *  Storage (faculty-photos bucket, free plan).
 *  Redesigned Dec 11: live header preview mirroring the public
 *  Facebook-style profile, sectioned form, sticky save bar. */
export default function MyProfile() {
  const { user, profile, loading } = useAuth()
  const settings = useTheme()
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

  if (loading || !loaded) return <p className="py-10 text-center text-muted">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  // Admin has no faculty profile/articles (Ian, Dec 11) — back to dashboard.
  if (profile?.role === 'admin') return <Navigate to="/dashboard" replace />
  // Managers and admin have no faculty row to edit.
  if (profile && profile.role !== 'faculty') {
    return (
      <div className="mx-auto max-w-2xl">
        <div className={cardClass}>
          <p className="text-sm font-semibold tracking-widest text-maroon-700 uppercase dark:text-gold-300">
            My profile
          </p>
          <h1 className="mt-1 text-3xl">Faculty profiles only</h1>
          <p className="mt-2 text-muted">
            This page is for faculty. Your account ({profile.role}) has no faculty profile
            linked to it.
          </p>
        </div>
      </div>
    )
  }

  const form = { name, position, department, email, bio, socials }
  const missing = missingPublicFields({ ...form, photo_url: photoFile ? 'pending' : photoUrl })
  const publicNow = existing ? existing.is_visible : false
  const willHide = publicNow && missing.length > 0
  const readyToPublish = !publicNow && missing.length === 0
  const cover = settings.banner_url || '/banner.jpg'
  const displayPhoto = photoPreview ?? photoUrl
  const dirty =
    photoFile !== null ||
    name !== (existing?.name ?? profile?.display_name ?? '') ||
    position !== (existing?.position ?? '') ||
    department !== (existing?.department ?? '') ||
    email !== (existing?.email ?? user.email ?? '') ||
    bio !== (existing?.bio ?? '') ||
    JSON.stringify(socials) !== JSON.stringify(existing?.socials ?? {})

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
    <div className="mx-auto max-w-4xl pb-4">
      <p className="text-sm font-semibold tracking-widest text-maroon-700 uppercase dark:text-gold-300">
        Faculty
      </p>
      <h1 className="mt-1 text-3xl sm:text-4xl">My profile</h1>
      <p className="mt-2 max-w-2xl text-muted">
        This is the profile the public sees on the Faculty page. It goes public automatically
        once <strong className="text-ink">name, position, department, email, and profile
        picture</strong> are all filled in — there is no publicity switch.
      </p>

      <form onSubmit={onSubmit} noValidate>
        {/* Live preview header, mirroring the public profile */}
        <section
          aria-label="Profile preview"
          className="mt-6 overflow-hidden rounded-2xl border border-line bg-surface shadow-sm"
        >
          <div
            className="relative h-40 bg-maroon-700 bg-cover bg-center sm:h-52"
            style={{
              backgroundImage: `linear-gradient(180deg, rgba(63,11,22,0.15), rgba(63,11,22,0.72)), url("${cover}")`,
            }}
          >
            <span className="absolute right-4 bottom-3 hidden text-sm font-semibold tracking-wide text-gold-300 sm:block">
              {settings.motto}
            </span>
            <span className="absolute top-3 left-4 rounded-full bg-black/45 px-3 py-1 text-xs font-semibold tracking-wide text-white uppercase">
              Live preview
            </span>
          </div>
          <div className="relative z-10 px-5 pb-5 sm:px-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-5">
              <div className="relative z-10 -mt-14 h-28 w-28 shrink-0 sm:-mt-16 sm:h-32 sm:w-32">
                {displayPhoto ? (
                  <img
                    src={displayPhoto}
                    alt="Your profile picture"
                    className="h-full w-full rounded-full border-4 border-surface object-cover shadow-md ring-2 ring-gold-500"
                  />
                ) : (
                  <span
                    className="grid h-full w-full place-items-center rounded-full border-4 border-surface bg-maroon-700 font-serif text-4xl font-bold text-white shadow-md ring-2 ring-gold-500"
                    aria-hidden="true"
                  >
                    {initials(name)}
                  </span>
                )}
                <label
                  htmlFor="fp-photo"
                  title={displayPhoto ? 'Change profile picture' : 'Add profile picture'}
                  className="absolute right-0 bottom-1 grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-line bg-surface text-maroon-700 shadow-md transition hover:border-gold-500 hover:text-gold-500 focus-within:ring-2 focus-within:ring-gold-500/60 dark:text-gold-300"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-5 w-5"
                    aria-hidden="true"
                  >
                    <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                    <circle cx="12" cy="13" r="3.5" />
                  </svg>
                  <span className="sr-only">
                    {displayPhoto ? 'Change profile picture' : 'Add profile picture'} (required)
                  </span>
                </label>
                <input
                  id="fp-photo"
                  type="file"
                  accept="image/*"
                  disabled={busy}
                  onChange={(e) => onPhotoChange(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </div>
              <div className="min-w-0 flex-1 sm:pt-16">
                <h2 className="text-2xl break-words sm:text-3xl">{name.trim() || 'Your name'}</h2>
                <p className="mt-1 text-muted">
                  {[position.trim(), department.trim()].filter(Boolean).join(' · ') ||
                    'Position · Department'}
                </p>
                {email.trim() ? (
                  <p className="break-all text-muted">{email.trim()}</p>
                ) : null}
                {photoFile ? (
                  <p className="mt-1 text-sm font-medium text-maroon-700 dark:text-gold-300">
                    New photo selected — it uploads when you save.
                  </p>
                ) : !displayPhoto ? (
                  <p className="mt-1 text-sm text-muted">
                    Tap the camera button to add your profile picture.
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end sm:pt-16">
                <span
                  role="status"
                  className={
                    publicNow && !willHide
                      ? 'rounded-full bg-emerald-100 px-3.5 py-1.5 text-sm font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                      : 'rounded-full bg-amber-100 px-3.5 py-1.5 text-sm font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-200'
                  }
                >
                  {publicNow && !willHide ? '● Public' : '● Hidden'}
                </span>
                {existing && publicNow ? (
                  <Link
                    to={`/faculty/${existing.id}`}
                    className="rounded-lg bg-maroon-700 px-4 py-2 font-semibold text-white no-underline shadow-sm transition hover:bg-maroon-600 focus:outline-none focus:ring-2 focus:ring-gold-500/60"
                  >
                    View public profile
                  </Link>
                ) : null}
              </div>
            </div>

            {/* Completeness checklist */}
            <div className="mt-5 rounded-xl border border-line bg-paper/60 p-4 dark:bg-black/20">
              <p className="text-sm font-semibold text-ink">
                {willHide
                  ? `⚠️ Saving now will hide your profile — still missing: ${missing.join(', ')}.`
                  : publicNow
                    ? 'Your profile is public on the Faculty page.'
                    : readyToPublish
                      ? 'All five required fields are filled — save to make your profile public.'
                      : `Not public yet — still missing: ${missing.join(', ')}.`}
              </p>
              <ul className="mt-3 flex flex-wrap gap-2" aria-label="Required fields">
                {REQUIRED_FIELDS.map((field) => {
                  const done = !missing.includes(field)
                  return (
                    <li
                      key={field}
                      className={
                        done
                          ? 'rounded-full bg-emerald-100 px-3 py-1 text-sm font-medium text-emerald-800 capitalize dark:bg-emerald-950 dark:text-emerald-200'
                          : 'rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-900 capitalize dark:bg-amber-950 dark:text-amber-200'
                      }
                    >
                      {done ? '✓ ' : '○ '}
                      {field}
                    </li>
                  )
                })}
              </ul>
              {dirty ? (
                <p className="mt-3 text-sm text-muted">
                  Preview shows your unsaved edits — the public page updates only after you save.
                </p>
              ) : null}
            </div>
          </div>
        </section>

        {/* Basic info */}
        <section className={`${cardClass} mt-5`} aria-labelledby="fp-basic-heading">
          <h2 id="fp-basic-heading" className="text-2xl">
            Basic info
          </h2>
          <p className="mt-1 text-sm text-muted">
            Required fields are marked *. All five must be filled for your profile to be public.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="fp-name" className={labelClass}>
                Full name <span className="text-maroon-700 dark:text-gold-300">*</span>
              </label>
              <input
                id="fp-name"
                value={name}
                disabled={busy}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                placeholder="e.g. Juan D. Dela Cruz"
                className={`${inputClass} mt-1.5`}
              />
            </div>
            <div>
              <label htmlFor="fp-position" className={labelClass}>
                Position <span className="text-maroon-700 dark:text-gold-300">*</span>
              </label>
              <input
                id="fp-position"
                value={position}
                disabled={busy}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="e.g. Instructor I, BSIT Program Chair"
                className={`${inputClass} mt-1.5`}
              />
            </div>
            <div>
              <label htmlFor="fp-department" className={labelClass}>
                Department <span className="text-maroon-700 dark:text-gold-300">*</span>
              </label>
              <input
                id="fp-department"
                value={department}
                disabled={busy}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Information Technology"
                className={`${inputClass} mt-1.5`}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="fp-email" className={labelClass}>
                Public email <span className="text-maroon-700 dark:text-gold-300">*</span>
              </label>
              <input
                id="fp-email"
                type="email"
                value={email}
                disabled={busy}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="e.g. jddelacruz.unisan@pup.edu.ph"
                className={`${inputClass} mt-1.5`}
              />
              <p className="mt-1.5 text-sm text-muted">
                This is the email shown publicly. It does not change your login email.
              </p>
            </div>
          </div>
        </section>

        {/* About */}
        <section className={`${cardClass} mt-5`} aria-labelledby="fp-about-heading">
          <h2 id="fp-about-heading" className="text-2xl">
            About
          </h2>
          <p className="mt-1 text-sm text-muted">
            Shown in the Intro card of your public profile.
          </p>
          <label htmlFor="fp-bio" className={`${labelClass} mt-4`}>
            Bio
          </label>
          <textarea
            id="fp-bio"
            rows={4}
            value={bio}
            maxLength={BIO_MAX}
            disabled={busy}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Short bio or credentials…"
            className={`${inputClass} mt-1.5 resize-y`}
          />
          <p
            className={`mt-1.5 text-right text-sm ${
              bio.length >= BIO_MAX ? 'font-semibold text-red-700 dark:text-red-300' : 'text-muted'
            }`}
            aria-live="polite"
          >
            {bio.length} / {BIO_MAX} characters
          </p>
        </section>

        {/* Social links */}
        <section className={`${cardClass} mt-5`} aria-labelledby="fp-socials-heading">
          <h2 id="fp-socials-heading" className="text-2xl">
            Social links
          </h2>
          <p className="mt-1 text-sm text-muted">
            All optional. Leave any blank to skip it — filled links appear as buttons on your
            public profile.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {SOCIAL_FIELDS.map((s) => (
              <div key={s.key}>
                <label htmlFor={`fp-${s.key}`} className={labelClass}>
                  {s.label}
                </label>
                <input
                  id={`fp-${s.key}`}
                  type="url"
                  value={socials[s.key] ?? ''}
                  disabled={busy}
                  onChange={(e) => setSocials((prev) => ({ ...prev, [s.key]: e.target.value }))}
                  placeholder={s.placeholder}
                  className={`${inputClass} mt-1.5`}
                />
              </div>
            ))}
          </div>
        </section>

        {error ? (
          <p
            className="mt-5 rounded-xl border border-red-300 bg-red-50 p-3 text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
            role="alert"
          >
            {error}
          </p>
        ) : null}

        {/* Sticky save bar */}
        <div className="sticky bottom-4 z-20 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-3 pl-5 shadow-lg">
          <p className="min-w-0 text-sm text-muted" role="status">
            {willHide ? (
              <span className="font-semibold text-amber-800 dark:text-amber-200">
                ⚠️ Saving will hide your profile (missing: {missing.join(', ')})
              </span>
            ) : dirty ? (
              'You have unsaved changes.'
            ) : publicNow ? (
              'Profile is public and up to date.'
            ) : (
              'No unsaved changes.'
            )}
          </p>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-maroon-700 px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-maroon-600 focus:outline-none focus:ring-2 focus:ring-gold-500/60 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Saving…' : 'Save profile'}
          </button>
        </div>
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

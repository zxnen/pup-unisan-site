import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  fetchArticleEngagement,
  fetchPublishedArticlesByAuthor,
  type ArticleEngagement,
} from '../lib/articles'
import { usePageTitle } from '../lib/pageMeta'
import { fetchFacultyProfile } from '../lib/content'
import type { Article, Faculty } from '../lib/types'
import { useTheme } from '../theme/ThemeContext'

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
}

function formatDate(d: string | null | undefined): string {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function excerpt(html: string): string {
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > 220 ? `${text.slice(0, 220)}…` : text
}

const SOCIAL_LABELS: Record<string, string> = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  x: 'X',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
  website: 'Personal website',
}

function Icon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mt-0.5 h-5 w-5 shrink-0 text-[#6e1124]"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  )
}

type LightboxKind = 'photo' | 'cover'

/** Facebook-style full-size viewer for the profile picture / cover photo. */
function Lightbox({
  kind,
  faculty,
  cover,
  onClose,
}: {
  kind: LightboxKind
  faculty: Faculty
  cover: string
  onClose: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [onClose])

  const caption = `${faculty.name} — ${kind === 'photo' ? 'Profile picture' : 'Cover photo'}`

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={caption}
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close viewer"
        className="absolute top-4 right-4 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-2xl text-white transition hover:bg-white/25"
      >
        ×
      </button>
      <div className="flex max-h-full flex-col items-center" onClick={(e) => e.stopPropagation()}>
        {kind === 'cover' ? (
          <img
            src={cover}
            alt={`Cover photo of ${faculty.name}`}
            className="max-h-[80vh] w-auto max-w-[95vw] rounded-lg object-contain shadow-2xl"
          />
        ) : faculty.photo_url ? (
          <img
            src={faculty.photo_url}
            alt={`Photo of ${faculty.name}`}
            className="max-h-[80vh] w-auto max-w-[95vw] rounded-lg object-contain shadow-2xl"
          />
        ) : (
          <span
            className="grid h-64 w-64 place-items-center rounded-full border-4 border-white bg-[#6e1124] font-serif text-8xl font-bold text-white shadow-2xl ring-2 ring-[#c99a1b] sm:h-80 sm:w-80"
            aria-hidden="true"
          >
            {initials(faculty.name)}
          </span>
        )}
        <p className="mt-4 text-center text-base font-semibold text-white">{caption}</p>
      </div>
    </div>
  )
}

/** Immersive, Facebook-style public profile for one faculty member:
 *  cover banner, overlapping avatar, intro/info card, and their
 *  published articles as a feed. Only is_visible profiles resolve. */
export default function FacultyProfile() {
  const { id } = useParams<{ id: string }>()
  const settings = useTheme()
  const [lightbox, setLightbox] = useState<LightboxKind | null>(null)
  const [result, setResult] = useState<{
    id: string
    faculty: Faculty | null
    articles: Article[]
    engagement: Map<string, ArticleEngagement>
  } | null>(null)
  const loading = !!id && result?.id !== id
  const faculty = loading || !result ? null : result.faculty
  usePageTitle(
    faculty?.name,
    faculty
      ? `${faculty.name}, ${faculty.position} at PUP Unisan Campus (${faculty.department}).`
      : undefined,
  )
  const articles = loading || !result ? [] : result.articles
  const engagement =
    loading || !result ? new Map<string, ArticleEngagement>() : result.engagement

  useEffect(() => {
    let cancelled = false
    if (!id) return
    fetchFacultyProfile(id).then(async (row) => {
      const posts = row?.auth_user_id
        ? await fetchPublishedArticlesByAuthor(row.auth_user_id)
        : []
      const counts = await fetchArticleEngagement(posts.map((p) => p.id))
      if (!cancelled) setResult({ id, faculty: row, articles: posts, engagement: counts })
    })
    return () => {
      cancelled = true
    }
  }, [id])

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        <p className="rounded-xl bg-white/85 p-6 text-black">Loading profile…</p>
      </div>
    )
  }

  if (!faculty) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        <div className="rounded-xl bg-white/85 p-6">
          <h1 className="text-3xl">Profile not found</h1>
          <p className="mt-2 text-black">
            This faculty profile does not exist or is not public yet.
          </p>
          <p className="mt-4">
            <Link to="/faculty" className="font-semibold text-[#6e1124] underline">
              ← Back to Faculty
            </Link>
          </p>
        </div>
      </div>
    )
  }

  const cover = settings.banner_url || '/banner.jpg'
  const socials = Object.entries(faculty.socials ?? {}).filter(([, v]) => v && v.trim())
  const totalReactions = [...engagement.values()].reduce((sum, e) => sum + e.reactions, 0)
  const totalComments = [...engagement.values()].reduce((sum, e) => sum + e.comments, 0)

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <p className="mb-3">
        <Link to="/faculty" className="font-semibold text-[#6e1124] underline">
          ← Back to Faculty
        </Link>
      </p>

      {/* Cover + identity header */}
      <section className="overflow-hidden rounded-2xl bg-white/90 shadow-sm">
        <button
          type="button"
          onClick={() => setLightbox('cover')}
          aria-label={`View cover photo of ${faculty.name}`}
          title="View cover photo"
          className="relative block h-48 w-full cursor-zoom-in bg-[#6e1124] bg-cover bg-center sm:h-64"
          style={{
            backgroundImage: `linear-gradient(180deg, rgba(63,11,22,0.15), rgba(63,11,22,0.72)), url("${cover}")`,
          }}
        >
          <span className="absolute right-4 bottom-3 hidden text-sm font-semibold tracking-wide text-[#ecd078] sm:block">
            {settings.motto}
          </span>
        </button>
        <div className="relative z-10 px-5 pb-5 sm:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-5">
            <button
              type="button"
              onClick={() => setLightbox('photo')}
              aria-label={`View profile picture of ${faculty.name}`}
              title="View profile picture"
              className="relative z-10 -mt-14 h-28 w-28 shrink-0 cursor-zoom-in rounded-full sm:-mt-16 sm:h-36 sm:w-36"
            >
              {faculty.photo_url ? (
                <img
                  src={faculty.photo_url}
                  alt={`Photo of ${faculty.name}`}
                  className="h-full w-full rounded-full border-4 border-white object-cover shadow-md ring-2 ring-[#c99a1b]"
                />
              ) : (
                <span
                  className="grid h-full w-full place-items-center rounded-full border-4 border-white bg-[#6e1124] font-serif text-5xl font-bold text-white shadow-md ring-2 ring-[#c99a1b]"
                  aria-hidden="true"
                >
                  {initials(faculty.name)}
                </span>
              )}
            </button>
            <div className="min-w-0 flex-1 sm:pt-[4.5rem]">
              <h1 className="text-3xl break-words sm:text-4xl">{faculty.name}</h1>
              <p className="mt-1 text-lg text-black">
                {faculty.position} · {faculty.department}
              </p>
              <p className="break-all text-black/80">
                <a href={`mailto:${faculty.email}`} className="text-[#6e1124] underline">
                  {faculty.email}
                </a>
              </p>
            </div>
            <a
              href={`mailto:${faculty.email}`}
              className="self-start rounded-lg bg-[#6e1124] px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-[#861a30] sm:mb-2 sm:self-end"
            >
              Email
            </a>
          </div>

          {/* Stats strip */}
          <dl className="mt-5 grid grid-cols-3 divide-x divide-gray-200 rounded-xl border border-gray-200 bg-white/80 py-3 text-center">
            <div>
              <dt className="text-sm text-black/70">Articles</dt>
              <dd className="font-serif text-2xl font-bold text-[#6e1124]">{articles.length}</dd>
            </div>
            <div>
              <dt className="text-sm text-black/70">Reactions</dt>
              <dd className="font-serif text-2xl font-bold text-[#6e1124]">{totalReactions}</dd>
            </div>
            <div>
              <dt className="text-sm text-black/70">Comments</dt>
              <dd className="font-serif text-2xl font-bold text-[#6e1124]">{totalComments}</dd>
            </div>
          </dl>
        </div>
      </section>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        {/* Intro / info column */}
        <div className="grid gap-5">
          <section className="rounded-2xl bg-white/90 p-5 shadow-sm sm:p-6">
            <h2 className="text-2xl">Intro</h2>
            {faculty.bio ? (
              <p className="mt-2 whitespace-pre-line text-black">{faculty.bio}</p>
            ) : (
              <p className="mt-2 text-black/70 italic">
                Profile details to be updated by {faculty.name}.
              </p>
            )}
            <ul className="mt-4 grid gap-3 text-black">
              <li className="flex gap-3">
                <Icon d="M4 7h16v13H4z M9 7V5a3 3 0 0 1 6 0v2 M4 13h16" />
                <span>
                  <strong>{faculty.position}</strong> at PUP Unisan Campus
                </span>
              </li>
              <li className="flex gap-3">
                <Icon d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16 M2 21h20 M16 9h4v12 M8 7h2 M8 11h2 M8 15h2" />
                <span>{faculty.department}</span>
              </li>
              <li className="flex gap-3">
                <Icon d="M4 6h16v12H4z M4 7l8 6 8-6" />
                <span className="break-all">
                  <a href={`mailto:${faculty.email}`} className="text-[#6e1124] underline">
                    {faculty.email}
                  </a>
                </span>
              </li>
            </ul>
            {socials.length > 0 ? (
              <div className="mt-5 flex flex-wrap gap-2">
                {socials.map(([key, value]) => (
                  <a
                    key={key}
                    href={value}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full border border-[#6e1124]/30 bg-white px-3.5 py-1.5 font-semibold text-[#6e1124] transition hover:border-[#c99a1b] hover:bg-[#6e1124] hover:text-white"
                  >
                    {SOCIAL_LABELS[key] ?? key}
                  </a>
                ))}
              </div>
            ) : null}
          </section>
        </div>

        {/* Articles feed */}
        <section aria-label={`Articles by ${faculty.name}`}>
          <h2 className="rounded-2xl bg-white/90 px-5 py-4 text-2xl shadow-sm sm:px-6">
            Articles
          </h2>
          {articles.length === 0 ? (
            <p className="mt-4 rounded-2xl bg-white/90 p-6 text-black shadow-sm">
              No published articles yet. When {faculty.name} publishes an article, it will appear
              here.
            </p>
          ) : (
            <div className="mt-4 grid gap-4">
              {articles.map((a) => {
                const counts = engagement.get(a.id)
                return (
                  <article key={a.id} className="rounded-2xl bg-white/90 p-5 shadow-sm sm:p-6">
                    <header className="flex items-center gap-3">
                      {faculty.photo_url ? (
                        <img
                          src={faculty.photo_url}
                          alt={`Photo of ${faculty.name}`}
                          className="h-11 w-11 rounded-full object-cover"
                        />
                      ) : (
                        <span
                          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#6e1124] font-serif font-bold text-white"
                          aria-hidden="true"
                        >
                          {initials(faculty.name)}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-black">{faculty.name}</p>
                        <p className="text-sm text-black/70">
                          {formatDate(a.published_at ?? a.created_at)}
                          {a.category ? ` · ${a.category}` : ''}
                        </p>
                      </div>
                    </header>
                    {a.cover_image_url ? (
                      <Link to={`/articles/${a.id}`} className="mt-4 block">
                        <img
                          src={a.cover_image_url}
                          alt={a.title}
                          className="max-h-72 w-full rounded-xl object-cover"
                        />
                      </Link>
                    ) : null}
                    <h3 className="mt-3 text-2xl">
                      <Link to={`/articles/${a.id}`} className="hover:underline">
                        {a.title}
                      </Link>
                    </h3>
                    <p className="mt-1 text-black">{excerpt(a.body)}</p>
                    <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-3 text-sm text-black/70">
                      <span>
                        {counts?.reactions ?? 0} reactions · {counts?.comments ?? 0} comments
                      </span>
                      <Link
                        to={`/articles/${a.id}`}
                        className="font-semibold text-[#6e1124] underline"
                      >
                        Read article →
                      </Link>
                    </footer>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </div>

      {lightbox ? (
        <Lightbox
          kind={lightbox}
          faculty={faculty}
          cover={cover}
          onClose={() => setLightbox(null)}
        />
      ) : null}
    </div>
  )
}

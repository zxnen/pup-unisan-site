import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Comments from '../components/Comments'
import { PageShell } from '../components/Layout'
import { usePageTitle } from '../lib/pageMeta'
import Reactions from '../components/Reactions'
import { useAuth } from '../lib/auth'
import { fetchPublishedArticle, fetchPublishedArticles, setPublished } from '../lib/articles'
import type { Article } from '../lib/types'
import { useTheme } from '../theme/ThemeContext'

function formatDate(d: string | null | undefined): string {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
}

function readingMinutes(html: string): number {
  const words = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}

function excerpt(html: string): string {
  const text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  return text.length > 140 ? `${text.slice(0, 140)}…` : text
}

/** Public single article — published only. The body is HTML from the
 *  rich-text editor, written by the faculty author (not public input). */
export default function ArticleDetail() {
  const { id } = useParams<{ id: string }>()
  const { profile } = useAuth()
  const settings = useTheme()
  const cover = settings.banner_url || '/banner.jpg'
  const [article, setArticle] = useState<Article | null>(null)
  const [related, setRelated] = useState<Article[]>([])
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const loaded = loadedFor === id
  const [notice, setNotice] = useState<{ id: string; text: string } | null>(null)
  const adminNotice = notice && notice.id === id ? notice.text : ''
  const setAdminNotice = (text: string) => setNotice({ id: id ?? '', text })

  usePageTitle(
    article?.title,
    article
      ? `${article.title} — article by ${article.author_name ?? 'PUP Unisan Campus faculty'}.`
      : undefined,
  )

  useEffect(() => {
    if (!id) return
    let cancelled = false
    Promise.all([fetchPublishedArticle(id), fetchPublishedArticles()]).then(([row, all]) => {
      if (cancelled) return
      setArticle(row)
      if (row) {
        const others = all.filter((a) => a.id !== row.id)
        const sameCategory = row.category
          ? others.filter((a) => (a.category?.trim() ?? '') === row.category?.trim())
          : []
        const rest = others.filter((a) => !sameCategory.includes(a))
        setRelated([...sameCategory, ...rest].slice(0, 3))
      } else {
        setRelated([])
      }
      setLoadedFor(id)
    })
    return () => {
      cancelled = true
    }
  }, [id])

  if (!loaded) {
    return (
      <PageShell narrow>
        <div className="animate-pulse" aria-label="Loading article">
          <div className="h-56 rounded-2xl bg-maroon-700/30" />
          <div className="mt-5 h-8 w-3/4 rounded bg-line" />
          <div className="mt-3 h-4 w-1/2 rounded bg-line" />
          <div className="mt-6 space-y-2">
            <div className="h-4 w-full rounded bg-line" />
            <div className="h-4 w-full rounded bg-line" />
            <div className="h-4 w-2/3 rounded bg-line" />
          </div>
        </div>
      </PageShell>
    )
  }

  if (!article) {
    return (
      <PageShell narrow>
        <div className="rounded-2xl border border-line bg-surface p-6 text-center shadow-sm">
          <h1 className="text-3xl">Article not found</h1>
          <p className="mx-auto mt-2 max-w-md text-muted">
            This article may have been unpublished.
          </p>
          <Link
            to="/articles"
            className="mt-4 inline-block rounded-xl bg-maroon-700 px-4 py-2 font-semibold text-white shadow-sm transition hover:bg-maroon-600"
          >
            ← Back to Articles
          </Link>
        </div>
      </PageShell>
    )
  }

  const author = article.author_name ?? 'PUP Unisan'
  const authorCard = (
    <>
      {article.author_photo_url ? (
        <img
          src={article.author_photo_url}
          alt=""
          className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-gold-500"
        />
      ) : (
        <span
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-maroon-700 font-serif text-base font-bold text-white ring-2 ring-gold-500"
          aria-hidden="true"
        >
          {initials(author)}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-ink">{author}</span>
        <span className="block truncate text-sm text-muted">
          {[article.author_position, article.author_department].filter(Boolean).join(' · ') ||
            'PUP Unisan Campus'}
        </span>
      </span>
      {article.author_faculty_id ? (
        <span className="shrink-0 text-sm font-semibold text-maroon-700 dark:text-gold-300">
          View profile →
        </span>
      ) : null}
    </>
  )

  return (
    <PageShell narrow>
      <article>
        <Link
          to="/articles"
          className="text-sm font-semibold text-maroon-700 hover:underline dark:text-gold-300"
        >
          ← Back to Articles
        </Link>

        {/* Hero / cover */}
        <div className="relative mt-3 overflow-hidden rounded-2xl shadow-md">
          <img
            src={article.cover_image_url || cover}
            alt=""
            className="h-56 w-full object-cover sm:h-72"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#3f0b16]/85 via-[#6e1124]/35 to-transparent" />
          <div className="absolute right-0 bottom-0 left-0 p-5 text-white sm:p-6">
            {article.category ? (
              <span className="rounded-full bg-maroon-700 px-2.5 py-0.5 text-xs font-bold tracking-wide text-white uppercase shadow ring-1 ring-white/40">
                {article.category}
              </span>
            ) : null}
            <h1
              className="mt-2 text-3xl leading-tight sm:text-4xl"
              style={{ color: '#ffffff' }}
            >
              {article.title}
            </h1>
            <p className="mt-2 text-sm text-white/90">
              {formatDate(article.published_at)} · {readingMinutes(article.body)} min read
            </p>
          </div>
        </div>

        {/* Author card */}
        {article.author_faculty_id ? (
          <Link
            to={`/faculty/${article.author_faculty_id}`}
            aria-label={`View profile of ${author}`}
            className="mt-4 flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm transition hover:border-gold-500/70 hover:shadow-md"
          >
            {authorCard}
          </Link>
        ) : (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm">
            {authorCard}
          </div>
        )}

        {/* Body is HTML produced by the faculty author's rich-text editor. */}
        <div
          className="mt-4 rounded-2xl border border-line bg-surface p-5 text-ink shadow-sm sm:p-6 [&_a]:font-medium [&_a]:text-maroon-700 [&_a]:underline dark:[&_a]:text-gold-300 [&_blockquote]:border-l-4 [&_blockquote]:border-gold-500 [&_blockquote]:pl-4 [&_blockquote]:text-muted [&_blockquote]:italic [&_h2]:mt-6 [&_h2]:text-2xl [&_h3]:mt-4 [&_h3]:text-xl [&_li]:ml-5 [&_ol]:list-decimal [&_p]:my-3 [&_p]:leading-relaxed [&_strong]:text-ink [&_ul]:list-disc"
          dangerouslySetInnerHTML={{ __html: article.body }}
        />

        {profile?.role === 'admin' ? (
          <div className="mt-4 rounded-2xl border border-line bg-surface p-4 shadow-sm">
            <p className="font-semibold text-ink">Admin tools</p>
            <button
              type="button"
              onClick={async () => {
                const result = await setPublished(article.id, false)
                setAdminNotice(
                  result.ok
                    ? 'This article is now unpublished — it is hidden from the public.'
                    : result.message ?? 'Could not unpublish the article.',
                )
              }}
              className="mt-2 rounded-lg border border-red-300 bg-surface px-3 py-2 font-semibold text-red-800 transition hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950"
            >
              Unpublish this article
            </button>
            {adminNotice ? <p className="mt-2 text-sm text-ink">{adminNotice}</p> : null}
          </div>
        ) : null}

        {/* Reactions + comments */}
        <div className="mt-4 rounded-2xl border border-line bg-surface px-5 py-2 shadow-sm">
          <Reactions targetType="article" targetId={article.id} />
        </div>
        <div className="mt-4 rounded-2xl border border-line bg-surface p-5 shadow-sm [&>section]:mt-0">
          <Comments targetType="article" targetId={article.id} authorId={article.author_id} />
        </div>

        {/* More articles */}
        {related.length > 0 ? (
          <section className="mt-8" aria-label="More articles">
            <h2 className="text-2xl">More articles</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-3">
              {related.map((a) => (
                <Link
                  key={a.id}
                  to={`/articles/${a.id}`}
                  aria-label={`Read article: ${a.title}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition duration-200 hover:-translate-y-1 hover:border-gold-500/70 hover:shadow-lg"
                >
                  <span className="relative block h-24 shrink-0 overflow-hidden">
                    <img
                      src={a.cover_image_url || cover}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <span className="absolute inset-0 bg-gradient-to-t from-[#3f0b16]/60 to-transparent" />
                    {a.category ? (
                      <span className="absolute bottom-2 left-2 rounded-full bg-maroon-700 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase shadow">
                        {a.category}
                      </span>
                    ) : null}
                  </span>
                  <span className="flex flex-1 flex-col p-4">
                    <span className="font-serif text-base leading-snug font-semibold text-ink group-hover:underline">
                      {a.title}
                    </span>
                    <span className="mt-1.5 line-clamp-2 text-sm text-muted">
                      {excerpt(a.body)}
                    </span>
                    <span className="flex-1" />
                    <span className="mt-3 text-xs text-muted">
                      {[a.author_name ?? 'PUP Unisan', formatDate(a.published_at)]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </article>
    </PageShell>
  )
}

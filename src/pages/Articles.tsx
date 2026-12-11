import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageShell } from '../components/Layout'
import {
  fetchArticleEngagement,
  fetchPublishedArticles,
  type ArticleEngagement,
} from '../lib/articles'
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

function excerpt(html: string): string {
  const text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  return text.length > 180 ? `${text.slice(0, 180)}…` : text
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

function Icon({ d, className = 'h-4 w-4' }: { d: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  )
}

/** Public Articles list — published articles only, with search by
 *  title, author, or category, plus category filter chips. */
export default function Articles() {
  const settings = useTheme()
  const cover = settings.banner_url || '/banner.jpg'
  const [articles, setArticles] = useState<Article[]>([])
  const [engagement, setEngagement] = useState<Map<string, ArticleEngagement>>(new Map())
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetchPublishedArticles().then(async (rows) => {
      if (cancelled) return
      setArticles(rows)
      setLoading(false)
      const counts = await fetchArticleEngagement(rows.map((r) => r.id))
      if (!cancelled) setEngagement(counts)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const categories = useMemo(
    () =>
      [...new Set(articles.map((a) => a.category?.trim()).filter(Boolean) as string[])].sort(),
    [articles],
  )
  const authorCount = useMemo(
    () => new Set(articles.map((a) => a.author_id)).size,
    [articles],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return articles.filter((a) => {
      if (category !== 'All' && (a.category?.trim() ?? '') !== category) return false
      if (!q) return true
      return [a.title, a.author_name ?? '', a.author_position ?? '', a.category ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [articles, query, category])

  const hasFilters = query.trim() !== '' || category !== 'All'
  const clearFilters = () => {
    setQuery('')
    setCategory('All')
  }

  return (
    <PageShell>
      {/* Hero band */}
      <section className="relative overflow-hidden rounded-2xl shadow-md">
        <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#3f0b16]/95 via-[#6e1124]/85 to-[#6e1124]/55" />
        <div className="relative px-5 py-8 text-white sm:px-8 sm:py-10">
          <p className="text-xs font-bold tracking-[0.2em] text-gold-300 uppercase">
            {settings.site_name} · Unisan Campus
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl" style={{ color: '#ffffff' }}>
            Articles
          </h1>
          <p className="mt-2 max-w-2xl text-white/90">
            Articles written by PUP Unisan faculty — open one to read it, react, and join
            the discussion in the comments.
          </p>
          {!loading && articles.length > 0 ? (
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold ring-1 ring-white/30 backdrop-blur">
                {articles.length} published {articles.length === 1 ? 'article' : 'articles'}
              </span>
              <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold ring-1 ring-white/30 backdrop-blur">
                {authorCount} faculty {authorCount === 1 ? 'author' : 'authors'}
              </span>
              {categories.length > 0 ? (
                <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold ring-1 ring-white/30 backdrop-blur">
                  {categories.length} {categories.length === 1 ? 'category' : 'categories'}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>

      {/* Search + category filter */}
      <div className="sticky top-3 z-10 mt-5 rounded-2xl border border-line bg-surface/95 p-3 shadow-sm backdrop-blur sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1">
            <label htmlFor="articles-search" className="sr-only">
              Search articles by title, author, or category
            </label>
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">
              <Icon d="m21 21-4.3-4.3M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z" className="h-5 w-5" />
            </span>
            <input
              id="articles-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, author, or category…"
              className="w-full rounded-xl border border-line bg-paper py-2.5 pr-10 pl-10 text-ink placeholder:text-muted focus:border-gold-500 focus:ring-2 focus:ring-gold-500/40 focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-muted transition hover:bg-line/60 hover:text-ink"
              >
                ×
              </button>
            ) : null}
          </div>
          <p aria-live="polite" className="text-sm font-medium whitespace-nowrap text-muted">
            {loading ? 'Loading…' : `Showing ${filtered.length} of ${articles.length}`}
          </p>
        </div>
        {categories.length > 1 ? (
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
            {['All', ...categories].map((c) => {
              const active = category === c
              const count =
                c === 'All'
                  ? articles.length
                  : articles.filter((a) => (a.category?.trim() ?? '') === c).length
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(c)}
                  className={
                    active
                      ? 'rounded-full bg-maroon-700 px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm transition'
                      : 'rounded-full border border-line bg-paper px-3.5 py-1.5 text-sm font-medium text-ink transition hover:border-gold-500 hover:text-maroon-700 dark:hover:text-gold-300'
                  }
                >
                  {c} <span className={active ? 'text-gold-300' : 'text-muted'}>({count})</span>
                </button>
              )
            })}
          </div>
        ) : null}
      </div>

      {/* Results */}
      {loading ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading articles">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="animate-pulse overflow-hidden rounded-2xl border border-line bg-surface shadow-sm"
            >
              <div className="h-36 bg-maroon-700/30" />
              <div className="p-5">
                <div className="h-5 w-3/4 rounded bg-line" />
                <div className="mt-2 h-4 w-1/2 rounded bg-line" />
                <div className="mt-2 h-4 w-full rounded bg-line" />
                <div className="mt-2 h-4 w-2/3 rounded bg-line" />
              </div>
            </div>
          ))}
        </div>
      ) : articles.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-line bg-surface p-6 text-center shadow-sm">
          <p className="font-serif text-xl text-maroon-700 dark:text-gold-300">
            No articles published yet
          </p>
          <p className="mx-auto mt-2 max-w-md text-muted">
            Faculty articles will appear here once they are published. Check back soon.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-line bg-surface p-6 text-center shadow-sm">
          <p className="font-serif text-xl text-maroon-700 dark:text-gold-300">
            No articles match your search
          </p>
          <p className="mx-auto mt-2 max-w-md text-muted">
            Try a different title or author, or clear the search and category filter to see
            everything.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 rounded-xl bg-maroon-700 px-4 py-2 font-semibold text-white shadow-sm transition hover:bg-maroon-600"
          >
            Clear search &amp; filters
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((a) => {
            const e = engagement.get(a.id)
            const author = a.author_name ?? 'PUP Unisan'
            return (
              <Link
                key={a.id}
                to={`/articles/${a.id}`}
                aria-label={`Read article: ${a.title}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition duration-200 hover:-translate-y-1 hover:border-gold-500/70 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-gold-500"
              >
                <span className="relative block h-36 shrink-0 overflow-hidden">
                  <img
                    src={a.cover_image_url || cover}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <span className="absolute inset-0 bg-gradient-to-t from-[#3f0b16]/70 via-transparent to-transparent" />
                  {a.category ? (
                    <span className="absolute bottom-3 left-3 rounded-full bg-maroon-700 px-2.5 py-0.5 text-xs font-bold tracking-wide text-white uppercase shadow">
                      {a.category}
                    </span>
                  ) : null}
                </span>
                <span className="flex flex-1 flex-col p-5">
                  <h2 className="text-xl leading-snug group-hover:underline">{a.title}</h2>
                  <span className="mt-2 line-clamp-3 text-sm text-muted">{excerpt(a.body)}</span>
                  <span className="flex-1" />
                  <span className="mt-4 flex items-center gap-2.5 border-t border-line pt-3.5">
                    {a.author_photo_url ? (
                      <img
                        src={a.author_photo_url}
                        alt=""
                        className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-gold-500"
                      />
                    ) : (
                      <span
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-maroon-700 text-xs font-bold text-white ring-2 ring-gold-500"
                        aria-hidden="true"
                      >
                        {initials(author)}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{author}</span>
                      <span className="block truncate text-xs text-muted">
                        {[a.author_position, formatDate(a.published_at)].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                  </span>
                  <span className="mt-3 flex items-center justify-between">
                    <span className="flex items-center gap-3 text-sm text-muted">
                      <span className="flex items-center gap-1" title="Reactions">
                        <Icon d="M7 10v12H4a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1h3Zm0 0 4-7c1.5 0 2.5 1 2.5 2.5L13 10h6.5a2 2 0 0 1 2 2.4l-1.2 7A2 2 0 0 1 18.3 21H7" />
                        {e?.reactions ?? 0}
                      </span>
                      <span className="flex items-center gap-1" title="Comments">
                        <Icon d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
                        {e?.comments ?? 0}
                      </span>
                    </span>
                    <span className="font-semibold text-maroon-700 transition group-hover:translate-x-0.5 dark:text-gold-300">
                      Read more →
                    </span>
                  </span>
                </span>
              </Link>
            )
          })}
        </div>
      )}

      {hasFilters && filtered.length > 0 ? (
        <p className="mt-5 text-center text-sm text-muted">
          Filtered view —{' '}
          <button
            type="button"
            onClick={clearFilters}
            className="font-semibold text-maroon-700 underline dark:text-gold-300"
          >
            clear search &amp; filters
          </button>{' '}
          to see all {articles.length} articles.
        </p>
      ) : null}
    </PageShell>
  )
}

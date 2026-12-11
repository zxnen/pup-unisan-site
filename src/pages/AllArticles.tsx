import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { fetchAllArticlesAdmin, fetchAllFaculty } from '../lib/admin'
import {
  fetchArticleEngagement,
  setPublished,
  type ArticleEngagement,
} from '../lib/articles'
import type { Article } from '../lib/types'

const btnGhost =
  'rounded-lg border border-line bg-surface px-4 py-2 font-semibold text-ink hover:border-gold-500 disabled:opacity-60'

function formatDate(d: string | null | undefined): string {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
}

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

function excerpt(body: string): string {
  const clean = body
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!clean) return 'No content yet.'
  return clean.length > 180 ? `${clean.slice(0, 180)}…` : clean
}

type StatusFilter = 'all' | 'published' | 'drafts'

/** /dashboard/all-articles — admin only (Option B).
 *  Every article in one list, with Publish / Unpublish buttons.
 *  (Option C puts the same button on the public article page.) */
export default function AllArticles() {
  const { user, profile, loading } = useAuth()
  const [articles, setArticles] = useState<Article[]>([])
  const [authors, setAuthors] = useState<Record<string, string>>({})
  const [engagement, setEngagement] = useState<Map<string, ArticleEngagement>>(new Map())
  const [loaded, setLoaded] = useState(false)
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [authorFilter, setAuthorFilter] = useState('all')

  async function reload() {
    const all = await fetchAllArticlesAdmin()
    setArticles(all)
    // Author names for drafts too: map faculty auth_user_id -> name.
    const faculty = await fetchAllFaculty()
    const names: Record<string, string> = {}
    for (const f of faculty) if (f.auth_user_id) names[f.auth_user_id] = f.name
    setAuthors(names)
    setEngagement(await fetchArticleEngagement(all.map((a) => a.id)))
  }

  useEffect(() => {
    if (!user) return
    reload().then(() => setLoaded(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const categories = [...new Set(articles.map((a) => a.category).filter(Boolean))] as string[]
  const authorIds = [...new Set(articles.map((a) => a.author_id))]
  const counts = {
    total: articles.length,
    published: articles.filter((a) => a.is_published).length,
    drafts: articles.filter((a) => !a.is_published).length,
    authors: authorIds.length,
    reactions: [...engagement.values()].reduce((sum, e) => sum + e.reactions, 0),
    comments: [...engagement.values()].reduce((sum, e) => sum + e.comments, 0),
  }
  const visibleArticles = articles.filter((a) => {
    if (statusFilter === 'published' && !a.is_published) return false
    if (statusFilter === 'drafts' && a.is_published) return false
    if (categoryFilter !== 'all' && (a.category ?? '') !== categoryFilter) return false
    if (authorFilter !== 'all' && a.author_id !== authorFilter) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return [a.title, a.category ?? '', authors[a.author_id] ?? '', excerpt(a.body)]
      .join(' ')
      .toLowerCase()
      .includes(q)
  })

  if (loading || !loaded) return <p className="text-ink">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.role !== 'admin') {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">All articles</h1>
        <p className="text-ink">Only the admin can manage all articles.</p>
      </div>
    )
  }

  async function onToggle(a: Article) {
    const result = await setPublished(a.id, !a.is_published)
    setNotice(
      result.ok
        ? a.is_published
          ? `“${a.title}” is now unpublished.`
          : `“${a.title}” is now published.`
        : result.message ?? 'Could not change the article.',
    )
    await reload()
  }

  function clearFilters() {
    setSearch('')
    setStatusFilter('all')
    setCategoryFilter('all')
    setAuthorFilter('all')
  }

  const hasFilters =
    search !== '' || statusFilter !== 'all' || categoryFilter !== 'all' || authorFilter !== 'all'

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-bold uppercase tracking-wide text-gold-600 dark:text-gold-300">
        Admin · Articles
      </p>
      <h1 className="text-3xl">All articles</h1>
      <p className="mt-2 max-w-xl text-muted">
        Every faculty article, drafts included. Unpublishing hides an article from the public
        immediately.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(
          [
            ['Total', counts.total],
            ['Published', counts.published],
            ['Drafts', counts.drafts],
            ['Authors', counts.authors],
            ['Reactions', counts.reactions],
            ['Comments', counts.comments],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-surface p-3 text-center">
            <p className="text-2xl font-bold text-ink">{value}</p>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
          </div>
        ))}
      </div>

      {notice ? (
        <p className="mt-3 rounded-lg border border-line bg-surface p-3 text-sm text-ink">{notice}</p>
      ) : null}

      <div className="sticky top-0 z-10 mt-4 rounded-2xl border border-line bg-surface/95 p-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, author, category…"
            aria-label="Search articles"
            className="min-w-52 flex-1 rounded-lg border border-line bg-surface px-3 py-2.5 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-gold-500"
          />
          {(
            [
              ['all', `All (${counts.total})`],
              ['published', `Published (${counts.published})`],
              ['drafts', `Drafts (${counts.drafts})`],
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
          {categories.length > 1 ? (
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="rounded-full border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-gold-500"
            >
              <option value="all">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          ) : null}
          {authorIds.length > 1 ? (
            <select
              value={authorFilter}
              onChange={(e) => setAuthorFilter(e.target.value)}
              aria-label="Filter by author"
              className="rounded-full border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-gold-500"
            >
              <option value="all">All authors</option>
              {authorIds.map((id) => (
                <option key={id} value={id}>
                  {authors[id] ?? 'Unknown author'}
                </option>
              ))}
            </select>
          ) : null}
        </div>
        <p className="mt-2 text-sm text-muted">
          Showing {visibleArticles.length} of {counts.total}
          {hasFilters ? (
            <>
              {' · '}
              <button type="button" className="font-semibold underline" onClick={clearFilters}>
                Clear search & filters
              </button>
            </>
          ) : null}
        </p>
      </div>

      {articles.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="text-ink">No articles yet.</p>
          <p className="mt-1 text-sm text-muted">
            Faculty articles will appear here once they write one in My articles.
          </p>
        </div>
      ) : visibleArticles.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="text-ink">No articles match your search or filter.</p>
          <button type="button" className={`${btnGhost} mt-3`} onClick={clearFilters}>
            Clear search & filters
          </button>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {visibleArticles.map((a) => {
            const author = authors[a.author_id] ?? 'Unknown author'
            const eng = engagement.get(a.id) ?? { reactions: 0, comments: 0 }
            return (
              <li key={a.id} className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-start gap-3">
                  {a.cover_image_url ? (
                    <img
                      src={a.cover_image_url}
                      alt=""
                      className="h-14 w-14 shrink-0 rounded-xl object-cover ring-2 ring-gold-500"
                    />
                  ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-maroon-700 font-bold text-white ring-2 ring-gold-500">
                      {initials(author)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">
                      {a.title}{' '}
                      <span
                        className={`ml-1 rounded-full px-2 py-0.5 text-xs font-bold ${
                          a.is_published
                            ? 'bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100'
                            : 'bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-100'
                        }`}
                      >
                        {a.is_published ? '● Published' : '● Draft'}
                      </span>
                      {a.category ? (
                        <span className="ml-1 rounded-full bg-maroon-100 px-2 py-0.5 text-xs font-bold text-maroon-900 dark:bg-maroon-900 dark:text-maroon-100">
                          {a.category}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-sm text-muted">
                      {author} ·{' '}
                      {a.is_published
                        ? `Published ${formatDate(a.published_at)}`
                        : `Updated ${formatDate(a.updated_at)}`}
                    </p>
                    <p className="mt-1 text-sm text-muted">{excerpt(a.body)}</p>
                    <p className="mt-1 text-xs font-semibold text-muted">
                      {eng.reactions} reactions · {eng.comments} comments
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {a.is_published ? (
                    <Link to={`/articles/${a.id}`} className={`${btnGhost} inline-block`}>
                      View article
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void onToggle(a)}
                    className={
                      a.is_published
                        ? btnGhost
                        : 'rounded-lg bg-maroon-700 px-4 py-2 font-semibold text-white hover:opacity-90'
                    }
                  >
                    {a.is_published ? 'Unpublish' : 'Publish'}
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

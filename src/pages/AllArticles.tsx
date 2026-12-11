import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { fetchAllArticlesAdmin } from '../lib/admin'
import { fetchPublishedArticles } from '../lib/articles'
import { setPublished } from '../lib/articles'
import type { Article } from '../lib/types'

function formatDate(d: string | null | undefined): string {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
}

/** /dashboard/all-articles — admin only (Option B).
 *  Every article in one table, with Publish / Unpublish buttons.
 *  (Option C puts the same button on the public article page.) */
export default function AllArticles() {
  const { user, profile, loading } = useAuth()
  const [articles, setArticles] = useState<Article[]>([])
  const [authors, setAuthors] = useState<Record<string, string>>({})
  const [loaded, setLoaded] = useState(false)
  const [notice, setNotice] = useState('')

  async function reload() {
    setArticles(await fetchAllArticlesAdmin())
    const published = await fetchPublishedArticles()
    const names: Record<string, string> = {}
    for (const a of published) if (a.author_name) names[a.author_id] = a.author_name
    setAuthors(names)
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
        <h1 className="text-3xl">All articles</h1>
        <p className="text-black">Only the admin can manage all articles.</p>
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

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl">All articles</h1>
      <p className="text-black">
        Every faculty article, drafts included. Unpublishing hides an article from the public
        immediately.
      </p>
      {notice ? <p className="mt-3 text-sm text-black">{notice}</p> : null}
      {articles.length === 0 ? (
        <p className="mt-4 text-black">No articles yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {articles.map((a) => (
            <li key={a.id} className="rounded-xl border border-gray-300 bg-white/65 p-4">
              <p className="font-semibold text-black">
                {a.title}{' '}
                <span className="font-normal text-black/70">
                  · {authors[a.author_id] ?? 'Unknown author'} ·{' '}
                  {a.is_published ? `Published — ${formatDate(a.published_at)}` : 'Draft'} ·{' '}
                  {a.category ?? 'No category'}
                </span>
              </p>
              <button
                type="button"
                onClick={() => void onToggle(a)}
                className="mt-2 rounded-lg border border-gray-300 bg-white px-3 py-2 font-semibold text-black"
              >
                {a.is_published ? 'Unpublish' : 'Publish'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchPublishedArticles } from '../lib/articles'
import type { Article } from '../lib/types'

function formatDate(d: string | null | undefined): string {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
}

function excerpt(html: string): string {
  const text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  return text.length > 180 ? `${text.slice(0, 180)}…` : text
}

/** Public Articles list — published articles only, with search by
 *  title, author, or category. */
export default function Articles() {
  const [articles, setArticles] = useState<Article[]>([])
  const [query, setQuery] = useState('')
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    fetchPublishedArticles().then((rows) => {
      setArticles(rows)
      setLoaded(true)
    })
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return articles
    return articles.filter((a) =>
      [a.title, a.author_name ?? '', a.author_position ?? '', a.category ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q),
    )
  }, [articles, query])

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl md:text-4xl">Articles</h1>
      <p className="text-black">Articles written by PUP Unisan faculty.</p>

      <label htmlFor="articles-search" className="mt-3 block font-semibold">
        Search articles
      </label>
      <input
        id="articles-search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by title, author, or category…"
        className="w-full max-w-xl rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
      />

      {!loaded ? (
        <p className="mt-4 text-black">Loading…</p>
      ) : filtered.length === 0 ? (
        <p className="mt-4 text-black">
          {articles.length === 0 ? 'No articles published yet.' : 'No articles match your search.'}
        </p>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {filtered.map((a) => (
            <li key={a.id} className="rounded-xl border border-gray-300 bg-white/65 p-4">
              {a.cover_image_url ? (
                <img src={a.cover_image_url} alt="" className="mb-3 max-h-48 w-full rounded-lg object-cover" />
              ) : null}
              <h2 className="text-xl">
                <Link to={`/articles/${a.id}`} className="text-[#6e1124] underline">
                  {a.title}
                </Link>
              </h2>
              <p className="text-sm text-black/70">
                {a.author_name ?? 'PUP Unisan'}
                {a.author_position ? ` — ${a.author_position}` : ''} · {formatDate(a.published_at)}
                {a.category ? ` · ${a.category}` : ''}
              </p>
              <p className="text-black">{excerpt(a.body)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

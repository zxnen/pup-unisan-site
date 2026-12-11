import { useEffect, useMemo, useState } from 'react'
import Comments from '../components/Comments'
import { PageShell } from '../components/Layout'
import Reactions from '../components/Reactions'
import { fetchAnnouncements } from '../lib/content'
import type { Announcement } from '../lib/types'

function formatDate(value?: string | null) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

export default function Announcements() {
  const [items, setItems] = useState<Announcement[]>([])
  const [live, setLive] = useState(false)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [commentsOpen, setCommentsOpen] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchAnnouncements().then(({ data, live }) => {
      if (!cancelled) {
        setItems(data)
        setLive(live)
        setLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((a) => `${a.title} ${a.content}`.toLowerCase().includes(q))
  }, [items, query])

  return (
    <PageShell>
      <h1 className="text-3xl md:text-4xl">Announcements</h1>
      <p className="text-black">
        {live
          ? 'Live announcements from Supabase.'
          : 'Showing sample announcements — connect Supabase (see README) to load the live list.'}
      </p>
      <label htmlFor="announcement-search" className="mt-4 block font-semibold">
        Search announcements
      </label>
      <input
        id="announcement-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search announcements…"
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
      />
      {loading ? (
        <p>Loading announcements…</p>
      ) : filtered.length === 0 ? (
        <p>No announcements match “{query}”.</p>
      ) : (
        <div className="mt-6 space-y-4">
          {filtered.map((a) => (
            <article key={a.id} className="rounded-xl border border-gray-200 bg-white/85 p-4">
              <h2 className="text-xl">{a.title}</h2>
              <p className="text-sm text-black/70">{formatDate(a.published_at ?? a.created_at)}</p>
              <p className="text-black">{a.content}</p>
              <Reactions targetType="announcement" targetId={a.id} />
              <button
                type="button"
                onClick={() => setCommentsOpen((v) => (v === a.id ? null : a.id))}
                className="mt-3 rounded-lg border border-gray-300 bg-white px-3 py-2 font-semibold text-black"
              >
                {commentsOpen === a.id ? 'Hide comments' : 'Show comments'}
              </button>
              {commentsOpen === a.id ? <Comments targetType="announcement" targetId={a.id} /> : null}
            </article>
          ))}
        </div>
      )}
    </PageShell>
  )
}

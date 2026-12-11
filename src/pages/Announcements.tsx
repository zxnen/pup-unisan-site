import { useEffect, useMemo, useState } from 'react'
import Comments from '../components/Comments'
import { PageShell } from '../components/Layout'
import Reactions from '../components/Reactions'
import {
  fetchAnnouncementEngagement,
  fetchAnnouncements,
  type AnnouncementEngagement,
} from '../lib/content'
import type { Announcement } from '../lib/types'
import { useTheme } from '../theme/ThemeContext'

function dateOf(a: Announcement): Date | null {
  const value = a.published_at ?? a.created_at
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

function formatDate(d: Date | null): string {
  if (!d) return ''
  return d.toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function relativeTime(d: Date | null): string {
  if (!d) return ''
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 30) return `${days} days ago`
  const months = Math.floor(days / 30)
  if (months < 12) return months === 1 ? '1 month ago' : `${months} months ago`
  const years = Math.floor(months / 12)
  return years === 1 ? '1 year ago' : `${years} years ago`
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

/** Public Announcements — published announcements only, newest first,
 *  with search, reactions, and expandable comments per announcement.
 *  There is no separate detail page by design. */
export default function Announcements() {
  const settings = useTheme()
  const cover = settings.banner_url || '/banner.jpg'
  const [items, setItems] = useState<Announcement[]>([])
  const [engagement, setEngagement] = useState<Map<string, AnnouncementEngagement>>(new Map())
  const [live, setLive] = useState(false)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [commentsOpen, setCommentsOpen] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchAnnouncements().then(async ({ data, live }) => {
      if (cancelled) return
      setItems(data)
      setLive(live)
      setLoading(false)
      const counts = await fetchAnnouncementEngagement(data.map((a) => a.id))
      if (!cancelled) setEngagement(counts)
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

  const latest = items.length > 0 ? dateOf(items[0]) : null
  const totalReactions = [...engagement.values()].reduce((sum, e) => sum + e.reactions, 0)
  const totalComments = [...engagement.values()].reduce((sum, e) => sum + e.comments, 0)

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
            Announcements
          </h1>
          <p className="mt-2 max-w-2xl text-white/90">
            Official announcements from PUP Unisan — read the latest updates, react, and join
            the discussion in the comments.
          </p>
          {!loading && items.length > 0 ? (
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold ring-1 ring-white/30 backdrop-blur">
                {items.length} {items.length === 1 ? 'announcement' : 'announcements'}
              </span>
              {latest ? (
                <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold ring-1 ring-white/30 backdrop-blur">
                  Latest: {formatDate(latest)}
                </span>
              ) : null}
              {totalReactions > 0 ? (
                <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold ring-1 ring-white/30 backdrop-blur">
                  {totalReactions} {totalReactions === 1 ? 'reaction' : 'reactions'}
                </span>
              ) : null}
              {totalComments > 0 ? (
                <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold ring-1 ring-white/30 backdrop-blur">
                  {totalComments} {totalComments === 1 ? 'comment' : 'comments'}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>

      {!loading && !live ? (
        <p className="mt-4 rounded-xl border border-gold-500/50 bg-gold-500/10 px-4 py-2.5 text-sm text-ink">
          Showing sample announcements — connect Supabase (see README) to load the live list.
        </p>
      ) : null}

      {/* Sticky search */}
      <div className="sticky top-3 z-10 mt-5 rounded-2xl border border-line bg-surface/95 p-3 shadow-sm backdrop-blur sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1">
            <label htmlFor="announcement-search" className="sr-only">
              Search announcements
            </label>
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">
              <Icon d="m21 21-4.3-4.3M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z" className="h-5 w-5" />
            </span>
            <input
              id="announcement-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search announcements…"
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
            {loading ? 'Loading…' : `Showing ${filtered.length} of ${items.length}`}
          </p>
        </div>
      </div>

      {/* Feed */}
      {loading ? (
        <div className="mx-auto mt-6 max-w-3xl space-y-5" aria-label="Loading announcements">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="animate-pulse rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6"
            >
              <div className="h-6 w-2/3 rounded bg-line" />
              <div className="mt-2 h-4 w-1/3 rounded bg-line" />
              <div className="mt-4 h-4 w-full rounded bg-line" />
              <div className="mt-2 h-4 w-5/6 rounded bg-line" />
              <div className="mt-2 h-4 w-2/3 rounded bg-line" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-line bg-surface p-6 text-center shadow-sm">
          <p className="font-serif text-xl text-maroon-700 dark:text-gold-300">
            No announcements yet
          </p>
          <p className="mx-auto mt-2 max-w-md text-muted">
            Official announcements will appear here once they are published. Check back soon.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-line bg-surface p-6 text-center shadow-sm">
          <p className="font-serif text-xl text-maroon-700 dark:text-gold-300">
            No announcements match “{query}”
          </p>
          <p className="mx-auto mt-2 max-w-md text-muted">
            Try a different keyword, or clear the search to see every announcement.
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="mt-4 rounded-xl bg-maroon-700 px-4 py-2 font-semibold text-white shadow-sm transition hover:bg-maroon-600"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className="mx-auto mt-6 max-w-3xl space-y-5">
          {filtered.map((a) => {
            const d = dateOf(a)
            const e = engagement.get(a.id)
            const isLatest = items[0]?.id === a.id
            const open = commentsOpen === a.id
            return (
              <article
                key={a.id}
                className={`overflow-hidden rounded-2xl border bg-surface shadow-sm transition hover:shadow-md ${
                  isLatest ? 'border-gold-500/70 ring-1 ring-gold-500/40' : 'border-line'
                }`}
              >
                <div className="flex gap-4 p-5 sm:gap-5 sm:p-6">
                  {d ? (
                    <div
                      className="hidden h-fit w-16 shrink-0 overflow-hidden rounded-xl border border-line text-center shadow-sm sm:block"
                      aria-hidden="true"
                    >
                      <div className="bg-maroon-700 py-1 text-[11px] font-bold tracking-widest text-white uppercase">
                        {d.toLocaleDateString('en-PH', { month: 'short' })}
                      </div>
                      <div className="bg-paper py-1.5">
                        <span className="block font-serif text-2xl leading-none font-bold text-maroon-700 dark:text-gold-300">
                          {d.getDate()}
                        </span>
                        <span className="mt-0.5 block text-[11px] font-medium text-muted">
                          {d.getFullYear()}
                        </span>
                      </div>
                    </div>
                  ) : null}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {isLatest ? (
                        <span className="rounded-full bg-gold-500 px-2.5 py-0.5 text-xs font-bold tracking-wide text-[#3f0b16] uppercase shadow-sm">
                          📌 Latest
                        </span>
                      ) : null}
                      <p className="flex items-center gap-1.5 text-sm text-muted">
                        <Icon d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
                        {formatDate(d)}
                        {d ? <span aria-hidden="true">·</span> : null}
                        {relativeTime(d)}
                      </p>
                    </div>
                    <h2 className="mt-2 text-2xl leading-snug">{a.title}</h2>
                    <div className="mt-3 space-y-3 leading-relaxed text-ink">
                      {a.content
                        .split(/\n+/)
                        .map((para) => para.trim())
                        .filter(Boolean)
                        .map((para, i) => (
                          <p key={i}>{para}</p>
                        ))}
                    </div>
                  </div>
                </div>

                <div className="border-t border-line bg-paper/60 px-5 pt-1 pb-4 sm:px-6">
                  <Reactions targetType="announcement" targetId={a.id} />
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setCommentsOpen((v) => (v === a.id ? null : a.id))}
                      className="flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-semibold text-ink shadow-sm transition hover:border-gold-500 hover:text-maroon-700 dark:hover:text-gold-300"
                    >
                      <Icon d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
                      {open ? 'Hide comments' : 'Show comments'}
                      {e && e.comments > 0 ? (
                        <span className="rounded-full bg-maroon-700 px-2 py-0.5 text-xs font-bold text-white">
                          {e.comments}
                        </span>
                      ) : null}
                      <span aria-hidden="true" className="text-muted">
                        {open ? '▴' : '▾'}
                      </span>
                    </button>
                    {e && e.reactions > 0 ? (
                      <span className="flex items-center gap-1 text-sm text-muted" title="Reactions">
                        <Icon d="M7 10v12H4a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1h3Zm0 0 4-7c1.5 0 2.5 1 2.5 2.5L13 10h6.5a2 2 0 0 1 2 2.4l-1.2 7A2 2 0 0 1 18.3 21H7" />
                        {e.reactions}
                      </span>
                    ) : null}
                  </div>
                  {open ? <Comments targetType="announcement" targetId={a.id} /> : null}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {query.trim() !== '' && filtered.length > 0 ? (
        <p className="mt-5 text-center text-sm text-muted">
          Filtered view —{' '}
          <button
            type="button"
            onClick={() => setQuery('')}
            className="font-semibold text-maroon-700 underline dark:text-gold-300"
          >
            clear search
          </button>{' '}
          to see all announcements.
        </p>
      ) : null}
    </PageShell>
  )
}

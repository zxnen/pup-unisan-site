import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { deleteAnnouncement, fetchAllAnnouncements, saveAnnouncement } from '../lib/admin'
import type { Announcement } from '../lib/types'

const inputCls =
  'w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-gold-500'
const btnPrimary =
  'rounded-lg bg-maroon-700 px-5 py-3 font-semibold text-white hover:opacity-90 disabled:opacity-60'
const btnGhost =
  'rounded-lg border border-line bg-surface px-4 py-2 font-semibold text-ink hover:border-gold-500 disabled:opacity-60'
const labelCls = 'mt-3 block font-semibold text-ink'

function formatDate(d: string | null | undefined): string {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
}

function excerpt(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > 200 ? `${clean.slice(0, 200)}…` : clean
}

type StatusFilter = 'all' | 'published' | 'unpublished'

/** /dashboard/announcements — admin + Lead Manager + Managers. */
export default function ManageAnnouncements() {
  const { user, profile, loading } = useAuth()
  const [items, setItems] = useState<Announcement[]>([])
  const [loaded, setLoaded] = useState(false)
  const [editing, setEditing] = useState<Announcement | 'new' | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [isPublished, setIsPublished] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<StatusFilter>('all')

  async function reload() {
    setItems(await fetchAllAnnouncements())
  }

  useEffect(() => {
    if (!user) return
    reload().then(() => setLoaded(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const counts = {
    total: items.length,
    published: items.filter((a) => a.is_published).length,
    unpublished: items.filter((a) => !a.is_published).length,
  }
  const latest = items
    .filter((a) => a.is_published && a.published_at)
    .sort((x, y) => (y.published_at ?? '').localeCompare(x.published_at ?? ''))[0]
  const visibleItems = items.filter((a) => {
    if (filter === 'published' && !a.is_published) return false
    if (filter === 'unpublished' && a.is_published) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return [a.title, a.content].join(' ').toLowerCase().includes(q)
  })

  if (loading || !loaded) return <p className="text-ink">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.role !== 'admin' && profile.role !== 'lead_manager' && profile.role !== 'manager') {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">Manage announcements</h1>
        <p className="text-ink">Only staff can manage announcements.</p>
      </div>
    )
  }

  function startNew() {
    setEditing('new')
    setTitle('')
    setContent('')
    setIsPublished(true)
    setError('')
  }

  function startEdit(a: Announcement) {
    setEditing(a)
    setTitle(a.title)
    setContent(a.content)
    setIsPublished(a.is_published)
    setError('')
  }

  async function onSave(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || !content.trim()) {
      setError('Title and content are required.')
      return
    }
    const result = await saveAnnouncement(editing === 'new' ? null : (editing as Announcement).id, {
      title,
      content,
      is_published: isPublished,
    })
    if (!result.ok) {
      setError(result.message ?? 'Could not save the announcement.')
      return
    }
    setNotice(isPublished ? 'Announcement published.' : 'Announcement saved as unpublished.')
    setEditing(null)
    await reload()
  }

  async function onToggle(a: Announcement) {
    const result = await saveAnnouncement(a.id, { title: a.title, content: a.content, is_published: !a.is_published })
    setNotice(result.ok ? (a.is_published ? 'Announcement unpublished.' : 'Announcement published.') : result.message ?? 'Could not change the announcement.')
    await reload()
  }

  async function onDelete(a: Announcement) {
    const ok = window.confirm(`Delete the announcement “${a.title}”?`)
    if (!ok) return
    const result = await deleteAnnouncement(a.id)
    setNotice(result.ok ? 'Announcement deleted.' : result.message ?? 'Could not delete the announcement.')
    await reload()
  }

  function clearFilters() {
    setSearch('')
    setFilter('all')
  }

  if (editing !== null) {
    return (
      <div className="mx-auto max-w-2xl">
        <p className="text-sm font-bold uppercase tracking-wide text-gold-600 dark:text-gold-300">
          Staff · Announcements
        </p>
        <h1 className="text-3xl">{editing === 'new' ? 'Post an announcement' : 'Edit announcement'}</h1>
        {editing !== 'new' ? (
          <p className="mt-1 text-muted">Editing “{(editing as Announcement).title}”</p>
        ) : null}
        <form onSubmit={onSave} className="mt-4 rounded-2xl border border-line bg-surface p-4">
          <label htmlFor="an-title" className={labelCls}>Title *</label>
          <input id="an-title" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          <label htmlFor="an-content" className={labelCls}>Content *</label>
          <textarea id="an-content" value={content} onChange={(e) => setContent(e.target.value)} rows={6} className={inputCls} />
          <p className="mt-1 text-right text-xs text-muted">{content.length} characters</p>
          <label className="mt-3 flex items-center gap-2 text-ink">
            <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="h-4 w-4" />
            Published (shown on the public Announcements page)
          </label>
          {error ? <p className="mt-2 text-red-700 dark:text-red-300">{error}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" className={btnPrimary}>Save announcement</button>
            <button type="button" onClick={() => setEditing(null)} className={`${btnGhost} px-5 py-3`}>Cancel</button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-bold uppercase tracking-wide text-gold-600 dark:text-gold-300">
        Staff · Announcements
      </p>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl">Manage announcements</h1>
          <p className="mt-2 max-w-xl text-muted">
            Announcements shown on the public Announcements page. Unpublished ones stay in the
            dashboard only.
          </p>
        </div>
        <button type="button" onClick={startNew} className={btnPrimary}>
          + Post an announcement
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ['Total', counts.total],
            ['Published', counts.published],
            ['Unpublished', counts.unpublished],
            ['Latest', latest ? formatDate(latest.published_at) : '—'],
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
            placeholder="Search title or content…"
            aria-label="Search announcements"
            className="min-w-52 flex-1 rounded-lg border border-line bg-surface px-3 py-2.5 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-gold-500"
          />
          {(
            [
              ['all', `All (${counts.total})`],
              ['published', `Published (${counts.published})`],
              ['unpublished', `Unpublished (${counts.unpublished})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={`rounded-full px-3 py-2 text-sm font-semibold ${
                filter === key
                  ? 'bg-maroon-700 text-white'
                  : 'border border-line bg-surface text-ink hover:border-gold-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">
          Showing {visibleItems.length} of {counts.total}
          {search || filter !== 'all' ? (
            <>
              {' · '}
              <button type="button" className="font-semibold underline" onClick={clearFilters}>
                Clear search & filters
              </button>
            </>
          ) : null}
        </p>
      </div>

      {items.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="text-ink">No announcements yet.</p>
          <button type="button" onClick={startNew} className={`${btnPrimary} mt-3`}>
            + Post an announcement
          </button>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="text-ink">No announcements match your search or filter.</p>
          <button type="button" className={`${btnGhost} mt-3`} onClick={clearFilters}>
            Clear search & filters
          </button>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {visibleItems.map((a) => (
            <li
              key={a.id}
              className={`rounded-2xl border bg-surface p-4 ${
                latest && a.id === latest.id ? 'border-gold-500' : 'border-line'
              }`}
            >
              <p className="font-semibold text-ink">
                {a.title}{' '}
                <span
                  className={`ml-1 rounded-full px-2 py-0.5 text-xs font-bold ${
                    a.is_published
                      ? 'bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100'
                      : 'bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-100'
                  }`}
                >
                  {a.is_published ? '● Published' : '● Unpublished'}
                </span>
                {latest && a.id === latest.id ? (
                  <span className="ml-1 rounded-full bg-gold-100 px-2 py-0.5 text-xs font-bold text-yellow-900 dark:bg-yellow-900 dark:text-yellow-100">
                    📌 Latest
                  </span>
                ) : null}
              </p>
              <p className="mt-1 text-sm text-muted">
                {a.is_published ? `Published ${formatDate(a.published_at)}` : 'Not published'} · Created{' '}
                {formatDate(a.created_at)}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-ink">{excerpt(a.content)}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => startEdit(a)} className={btnGhost}>Edit</button>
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
                {a.is_published ? (
                  <Link to="/announcements" className={`${btnGhost} inline-block`}>
                    View public page
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={() => void onDelete(a)}
                  className="ml-auto rounded-lg border border-red-300 bg-surface px-4 py-2 font-semibold text-red-800 hover:border-red-500 dark:text-red-300"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

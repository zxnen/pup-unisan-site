import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import {
  REPORTS_TO_HIDE,
  deleteComment,
  fetchAllCommentsForModeration,
  setCommentStatus,
} from '../lib/comments'
import type { Comment } from '../lib/types'

const btnGhost =
  'rounded-lg border border-line bg-surface px-4 py-2 font-semibold text-ink hover:border-gold-500 disabled:opacity-60'

function formatDate(d: string): string {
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

type CommentFilter = 'all' | 'visible' | 'hidden' | 'reported' | 'article' | 'announcement'

/** /dashboard/comments — moderate comments on articles and
 *  announcements. Admin sees everything; an article author sees
 *  comments on their own articles (the public pages also let authors
 *  hide/restore/delete on their own items). Auto-hidden comments
 *  (3+ reports) can be restored here or deleted. */
export default function ModerateComments() {
  const { user, profile, loading } = useAuth()
  const [comments, setComments] = useState<Comment[]>([])
  const [loaded, setLoaded] = useState(false)
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<CommentFilter>('all')

  async function reload() {
    setComments(await fetchAllCommentsForModeration())
  }

  useEffect(() => {
    if (!user) return
    reload().then(() => setLoaded(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const counts = {
    total: comments.length,
    visible: comments.filter((c) => c.status === 'visible').length,
    hidden: comments.filter((c) => c.status === 'hidden').length,
    reported: comments.filter((c) => c.report_count > 0).length,
    articles: comments.filter((c) => c.target_type === 'article').length,
    announcements: comments.filter((c) => c.target_type === 'announcement').length,
  }
  const visibleComments = comments.filter((c) => {
    if (filter === 'visible' && c.status !== 'visible') return false
    if (filter === 'hidden' && c.status !== 'hidden') return false
    if (filter === 'reported' && c.report_count === 0) return false
    if (filter === 'article' && c.target_type !== 'article') return false
    if (filter === 'announcement' && c.target_type !== 'announcement') return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return [c.full_name, c.email, c.body, c.target_type].join(' ').toLowerCase().includes(q)
  })

  if (loading || !loaded) return <p className="text-ink">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.role !== 'admin' && profile.role !== 'faculty') {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">Moderate comments</h1>
        <p className="text-ink">Your account ({profile.role}) cannot moderate comments.</p>
      </div>
    )
  }

  async function onAction(c: Comment, action: 'hide' | 'restore' | 'delete') {
    if (action === 'delete') {
      const ok = window.confirm(`Delete this comment by ${c.full_name}? This cannot be undone.`)
      if (!ok) return
      const result = await deleteComment(c.id)
      if (!result.ok) setNotice(result.message ?? 'Could not delete the comment.')
    } else {
      const result = await setCommentStatus(c.id, action === 'hide' ? 'hidden' : 'visible')
      if (!result.ok) setNotice(result.message ?? 'Could not change the comment.')
    }
    await reload()
  }

  function clearFilters() {
    setSearch('')
    setFilter('all')
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-bold uppercase tracking-wide text-gold-600 dark:text-gold-300">
        Admin · Moderation
      </p>
      <h1 className="text-3xl">Moderate comments</h1>
      <p className="mt-2 max-w-xl text-muted">
        Comments on articles and announcements. A comment is automatically hidden after{' '}
        {REPORTS_TO_HIDE} reports — restore it here if the reports were wrong, or delete it.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(
          [
            ['Total', counts.total],
            ['Visible', counts.visible],
            ['Hidden', counts.hidden],
            ['Reported', counts.reported],
            ['On articles', counts.articles],
            ['On announcements', counts.announcements],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-surface p-3 text-center">
            <p className="text-2xl font-bold text-ink">{value}</p>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
          </div>
        ))}
      </div>

      {notice ? (
        <p className="mt-3 rounded-lg border border-red-300 bg-surface p-3 text-sm text-red-800 dark:text-red-300">
          {notice}
        </p>
      ) : null}

      <div className="sticky top-0 z-10 mt-4 rounded-2xl border border-line bg-surface/95 p-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, comment…"
            aria-label="Search comments"
            className="min-w-52 flex-1 rounded-lg border border-line bg-surface px-3 py-2.5 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-gold-500"
          />
          {(
            [
              ['all', `All (${counts.total})`],
              ['visible', `Visible (${counts.visible})`],
              ['hidden', `Hidden (${counts.hidden})`],
              ['reported', `Reported (${counts.reported})`],
              ['article', `Articles (${counts.articles})`],
              ['announcement', `Announcements (${counts.announcements})`],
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
          Showing {visibleComments.length} of {counts.total}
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

      {comments.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="text-ink">No comments yet.</p>
          <p className="mt-1 text-sm text-muted">
            Comments on articles and announcements will appear here for moderation.
          </p>
        </div>
      ) : visibleComments.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="text-ink">No comments match your search or filter.</p>
          <button type="button" className={`${btnGhost} mt-3`} onClick={clearFilters}>
            Clear search & filters
          </button>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {visibleComments.map((c) => (
            <li
              key={c.id}
              className={`rounded-2xl border bg-surface p-4 ${
                c.report_count >= REPORTS_TO_HIDE ? 'border-red-400' : 'border-line'
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-maroon-700 font-bold text-white ring-2 ring-gold-500">
                  {initials(c.full_name)}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-ink">
                    {c.full_name}{' '}
                    <span
                      className={`ml-1 rounded-full px-2 py-0.5 text-xs font-bold ${
                        c.status === 'visible'
                          ? 'bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100'
                          : 'bg-red-100 text-red-900 dark:bg-red-900 dark:text-red-100'
                      }`}
                    >
                      {c.status === 'visible' ? '● Visible' : '● Hidden'}
                    </span>
                    <span className="ml-1 rounded-full bg-maroon-100 px-2 py-0.5 text-xs font-bold text-maroon-900 dark:bg-maroon-900 dark:text-maroon-100">
                      {c.target_type === 'article' ? 'Article' : 'Announcement'}
                    </span>
                    {c.report_count > 0 ? (
                      <span className="ml-1 rounded-full bg-gold-100 px-2 py-0.5 text-xs font-bold text-yellow-900 dark:bg-yellow-900 dark:text-yellow-100">
                        ⚠ {c.report_count} report{c.report_count === 1 ? '' : 's'}
                      </span>
                    ) : null}
                  </p>
                  <p className="break-all text-sm text-muted">
                    {c.email} · {formatDate(c.created_at)}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-ink">{c.body}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {c.status === 'visible' ? (
                  <button type="button" onClick={() => void onAction(c, 'hide')} className={btnGhost}>
                    Hide
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void onAction(c, 'restore')}
                    className="rounded-lg bg-maroon-700 px-4 py-2 font-semibold text-white hover:opacity-90"
                  >
                    Restore
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void onAction(c, 'delete')}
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

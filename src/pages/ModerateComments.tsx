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

function formatDate(d: string): string {
  return new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
}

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

  async function reload() {
    setComments(await fetchAllCommentsForModeration())
  }

  useEffect(() => {
    if (!user) return
    reload().then(() => setLoaded(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  if (loading || !loaded) return <p className="text-black">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.role !== 'admin' && profile.role !== 'faculty') {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">Moderate comments</h1>
        <p className="text-black">Your account ({profile.role}) cannot moderate comments.</p>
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

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl">Moderate comments</h1>
      <p className="text-black">
        Comments on articles and announcements. A comment is automatically hidden after{' '}
        {REPORTS_TO_HIDE} reports — restore it here if the reports were wrong, or delete it.
      </p>
      {notice ? <p className="mt-3 text-sm text-red-800">{notice}</p> : null}
      {comments.length === 0 ? (
        <p className="mt-4 text-black">No comments yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {comments.map((c) => (
            <li key={c.id} className="rounded-xl border border-gray-300 bg-white/65 p-4">
              <p className="font-semibold text-black">
                {c.full_name}{' '}
                <span className="font-normal text-black/70">
                  · {formatDate(c.created_at)} · {c.target_type}
                </span>
                {c.status === 'hidden' ? (
                  <span className="ml-2 rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">
                    Hidden
                  </span>
                ) : null}
                {c.report_count > 0 ? (
                  <span className="ml-2 text-xs text-black/70">{c.report_count} report(s)</span>
                ) : null}
              </p>
              <p className="text-black">{c.body}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {c.status === 'visible' ? (
                  <button
                    type="button"
                    onClick={() => void onAction(c, 'hide')}
                    className="rounded-lg border border-gray-300 bg-white px-3 py-2 font-semibold text-black"
                  >
                    Hide
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void onAction(c, 'restore')}
                    className="rounded-lg border border-gray-300 bg-white px-3 py-2 font-semibold text-black"
                  >
                    Restore
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void onAction(c, 'delete')}
                  className="rounded-lg border border-red-300 bg-white px-3 py-2 font-semibold text-red-800"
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

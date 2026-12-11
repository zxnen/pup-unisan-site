import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../lib/auth'
import { openCookieConsent } from '../lib/cookies'
import {
  COMMENTS_PER_HOUR,
  COMMENT_MAX,
  REPORTS_TO_HIDE,
  REPORT_REASONS,
  deleteComment,
  fetchAllComments,
  fetchVisibleComments,
  reportComment,
  setCommentStatus,
  submitComment,
  type TargetType,
} from '../lib/comments'
import { getIdentifier } from '../lib/reactions'
import Reactions from './Reactions'
import type { Comment } from '../lib/types'

function formatDate(d: string): string {
  return new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
}

/** Public comments on an article or announcement, with reactions on
 *  each comment and a Report button (reason picker).
 *
 *  No account needed to comment — full name + email first (email is
 *  never shown). Comments show immediately. Limit: 5 per hour per
 *  item per email. At 3 reports a comment auto-hides. Admin and the
 *  article/announcement author (authorId) can hide, restore, or
 *  delete a comment here. */
export default function Comments({
  targetType,
  targetId,
  authorId,
}: {
  targetType: TargetType
  targetId: string
  authorId?: string | null
}) {
  const { user, profile } = useAuth()
  const [comments, setComments] = useState<Comment[]>([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [body, setBody] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [reporting, setReporting] = useState<Comment | null>(null)
  const [reason, setReason] = useState<string>(REPORT_REASONS[0])
  const [reportBusy, setReportBusy] = useState(false)

  const canModerate =
    !!user && (profile?.role === 'admin' || (authorId != null && user.id === authorId))

  async function reload() {
    setComments(
      canModerate
        ? await fetchAllComments(targetType, targetId)
        : await fetchVisibleComments(targetType, targetId),
    )
  }

  useEffect(() => {
    reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetType, targetId, canModerate])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setNotice('')
    if (!name.trim() || !email.trim() || !body.trim()) {
      setError('Please fill in your name, email, and comment.')
      return
    }
    setBusy(true)
    const result = await submitComment(targetType, targetId, name, email, body)
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setBody('')
    setNotice('Your comment is live.')
    await reload()
  }

  async function onReport() {
    if (!reporting) return
    const identifier = getIdentifier(user?.id ?? null)
    if (!identifier) {
      openCookieConsent()
      setNotice('Accept cookies first to report — the cookie window is open below.')
      setReporting(null)
      return
    }
    setReportBusy(true)
    const result = await reportComment(reporting.id, identifier, reason)
    setReportBusy(false)
    if (!result.ok) {
      setNotice(result.message)
    } else {
      setNotice(
        'Thank you — your report was recorded. The comment is automatically hidden after 3 reports.',
      )
    }
    setReporting(null)
    await reload()
  }

  async function onModerate(c: Comment, action: 'hide' | 'restore' | 'delete') {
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
    <section className="mt-8">
      <h2 className="text-2xl">Comments</h2>

      {comments.length === 0 ? (
        <p className="text-black">No comments yet — be the first to share your thoughts.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {comments.map((c) => (
            <li key={c.id} className="rounded-xl border border-gray-300 bg-white/65 p-4">
              <p className="font-semibold text-black">
                {c.full_name}{' '}
                <span className="font-normal text-black/70">· {formatDate(c.created_at)}</span>
                {c.status === 'hidden' ? (
                  <span className="ml-2 rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">
                    Hidden {c.report_count >= REPORTS_TO_HIDE ? `(auto-hidden at ${c.report_count} reports)` : ''}
                  </span>
                ) : c.report_count > 0 ? (
                  <span className="ml-2 text-xs text-black/70">{c.report_count} report(s)</span>
                ) : null}
              </p>
              <p className="text-black">{c.body}</p>
              <Reactions targetType="comment" targetId={c.id} />
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setReporting(c)
                    setReason(REPORT_REASONS[0])
                  }}
                  className="rounded border border-gray-300 bg-white px-2 py-1 text-sm text-black"
                >
                  Report
                </button>
                {canModerate ? (
                  <>
                    {c.status === 'visible' ? (
                      <button
                        type="button"
                        onClick={() => void onModerate(c, 'hide')}
                        className="rounded border border-gray-300 bg-white px-2 py-1 text-sm text-black"
                      >
                        Hide
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void onModerate(c, 'restore')}
                        className="rounded border border-gray-300 bg-white px-2 py-1 text-sm text-black"
                      >
                        Restore
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void onModerate(c, 'delete')}
                      className="rounded border border-red-300 bg-white px-2 py-1 text-sm text-red-800"
                    >
                      Delete
                    </button>
                  </>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={onSubmit} className="mt-4 rounded-xl border border-gray-300 bg-white/65 p-4">
        <h3 className="text-xl">Leave a comment</h3>
        <p className="text-sm text-black/70">
          Your email is only used to identify your comments and enforce the limit — it is never
          shown publicly. Limit: {COMMENTS_PER_HOUR} comments per hour on this post.
        </p>
        <label htmlFor="cmt-name" className="mt-3 block font-semibold">
          Full name *
        </label>
        <input
          id="cmt-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
        />
        <label htmlFor="cmt-email" className="mt-3 block font-semibold">
          Email *
        </label>
        <input
          id="cmt-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
        />
        <label htmlFor="cmt-body" className="mt-3 block font-semibold">
          Comment *
        </label>
        <textarea
          id="cmt-body"
          value={body}
          maxLength={COMMENT_MAX}
          onChange={(e) => setBody(e.target.value)}
          rows={4}
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
        />
        <p className="text-sm text-black/70">
          {body.length} / {COMMENT_MAX} characters
        </p>
        {error ? (
          <p className="mt-2 rounded-lg bg-red-50 p-3 text-red-800" role="alert">
            {error}
          </p>
        ) : null}
        {notice ? <p className="mt-2 text-sm text-black">{notice}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="mt-3 rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white disabled:opacity-60"
        >
          {busy ? 'Posting…' : 'Post comment'}
        </button>
      </form>

      {reporting ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Report comment"
        >
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-2xl">Report this comment</h2>
            <p className="mt-2 text-black">
              “{reporting.body.slice(0, 120)}
              {reporting.body.length > 120 ? '…' : ''}”
            </p>
            <fieldset className="mt-3">
              <legend className="font-semibold">Why are you reporting it?</legend>
              {REPORT_REASONS.map((r) => (
                <label key={r} className="mt-1 block text-black">
                  <input
                    type="radio"
                    name="report-reason"
                    value={r}
                    checked={reason === r}
                    onChange={() => setReason(r)}
                    className="mr-2"
                  />
                  {r}
                </label>
              ))}
            </fieldset>
            <p className="mt-2 text-sm text-black/70">
              One report per person. The comment is automatically hidden after {REPORTS_TO_HIDE}{' '}
              reports.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                disabled={reportBusy}
                onClick={() => void onReport()}
                className="flex-1 rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white disabled:opacity-60"
              >
                {reportBusy ? 'Reporting…' : 'Submit report'}
              </button>
              <button
                type="button"
                onClick={() => setReporting(null)}
                className="flex-1 rounded-lg border border-gray-300 bg-white px-5 py-3 font-semibold text-black"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}

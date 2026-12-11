import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { fetchInquiries, respondToInquiry, setInquiryStatus } from '../lib/admin'
import type { Inquiry, InquiryStatus } from '../lib/types'

const STATUSES: InquiryStatus[] = ['new', 'in_progress', 'replied', 'closed', 'duplicate', 'spam']
const CATEGORIES = ['Admission', 'Enrollment', 'General']

const STATUS_LABEL: Record<InquiryStatus, string> = {
  new: 'New',
  in_progress: 'In progress',
  replied: 'Replied',
  closed: 'Closed',
  duplicate: 'Duplicate',
  spam: 'Spam',
}

const STATUS_BADGE: Record<InquiryStatus, string> = {
  new: 'bg-gold-100 text-yellow-900 dark:bg-yellow-900 dark:text-yellow-100',
  in_progress: 'bg-blue-100 text-blue-900 dark:bg-blue-900 dark:text-blue-100',
  replied: 'bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100',
  closed: 'bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-100',
  duplicate: 'bg-purple-100 text-purple-900 dark:bg-purple-900 dark:text-purple-100',
  spam: 'bg-red-100 text-red-900 dark:bg-red-900 dark:text-red-100',
}

const btnPrimary =
  'rounded-lg bg-maroon-700 px-5 py-3 font-semibold text-white hover:opacity-90 disabled:opacity-60'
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

function isPasswordRequest(i: Inquiry): boolean {
  return (i.subject ?? '').startsWith('Password change request')
}

/** /dashboard/inquiries — admin + Lead Manager + Managers.
 *  Read requests, reply (the reply is emailed to the client via the
 *  respond-inquiry Edge Function + Resend when those are set up, and
 *  saved in the dashboard either way), change status, mark duplicate
 *  or spam. */
export default function ManageInquiries() {
  const { user, profile, loading } = useAuth()
  const [inquiries, setInquiries] = useState<Inquiry[]>([])
  const [loaded, setLoaded] = useState(false)
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [filterCategory, setFilterCategory] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Inquiry | null>(null)
  const [response, setResponse] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function reload() {
    setInquiries(await fetchInquiries())
  }

  useEffect(() => {
    if (!user) return
    reload().then(() => setLoaded(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // Hooks must run before any early return, in the same order every render.
  const filtered = useMemo(
    () =>
      inquiries.filter((i) => {
        if (filterStatus !== 'all' && i.status !== filterStatus) return false
        if (filterCategory !== 'all' && i.category !== filterCategory) return false
        const q = search.trim().toLowerCase()
        if (!q) return true
        return [i.full_name, i.email, i.category, i.subject ?? '', i.message, i.program_of_interest ?? '']
          .join(' ')
          .toLowerCase()
          .includes(q)
      }),
    [inquiries, filterStatus, filterCategory, search],
  )

  const counts = {
    total: inquiries.length,
    new: inquiries.filter((i) => i.status === 'new').length,
    inProgress: inquiries.filter((i) => i.status === 'in_progress').length,
    replied: inquiries.filter((i) => i.status === 'replied').length,
    closed: inquiries.filter((i) => i.status === 'closed').length,
    duplicateSpam: inquiries.filter((i) => i.status === 'duplicate' || i.status === 'spam').length,
    password: inquiries.filter(isPasswordRequest).length,
  }

  if (loading || !loaded) return <p className="text-ink">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.role !== 'admin' && profile.role !== 'lead_manager' && profile.role !== 'manager') {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">Requests</h1>
        <p className="text-ink">Only staff can manage requests.</p>
      </div>
    )
  }

  function open(i: Inquiry) {
    setSelected(i)
    setResponse(i.response ?? '')
    setNotice('')
  }

  async function onStatus(i: Inquiry, status: InquiryStatus) {
    const result = await setInquiryStatus(i.id, status)
    setNotice(result.ok ? `Status is now ${status}.` : result.message ?? 'Could not change the status.')
    await reload()
    setSelected((s) => (s && s.id === i.id ? { ...s, status } : s))
  }

  async function onReply(e: FormEvent) {
    e.preventDefault()
    if (!selected || !response.trim()) {
      setNotice('Please write a response first.')
      return
    }
    setBusy(true)
    const result = await respondToInquiry(selected.id, response.trim())
    setBusy(false)
    if (!result.ok) {
      setNotice(result.message ?? 'Could not send your reply.')
      return
    }
    setNotice(
      result.emailSent
        ? 'Reply saved and emailed to the client.'
        : 'Reply saved — but the email did not send. Check that Resend is set up (see README, Step 9 setup).',
    )
    await reload()
    setSelected((s) => (s ? { ...s, status: 'replied', response: response.trim() } : s))
  }

  function clearFilters() {
    setSearch('')
    setFilterStatus('all')
    setFilterCategory('all')
  }

  if (selected) {
    return (
      <div className="mx-auto max-w-3xl">
        <button type="button" onClick={() => setSelected(null)} className="font-semibold text-maroon-700 underline dark:text-gold-300">
          ← Back to requests
        </button>
        <p className="mt-3 text-sm font-bold uppercase tracking-wide text-gold-600 dark:text-gold-300">
          Staff · Requests
        </p>
        <h1 className="text-3xl">
          {selected.category} request — {selected.full_name}
        </h1>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${STATUS_BADGE[selected.status]}`}>
            {STATUS_LABEL[selected.status]}
          </span>
          <span className="rounded-full bg-maroon-100 px-2 py-0.5 text-xs font-bold text-maroon-900 dark:bg-maroon-900 dark:text-maroon-100">
            {selected.category}
          </span>
          {isPasswordRequest(selected) ? (
            <span className="rounded-full bg-gold-100 px-2 py-0.5 text-xs font-bold text-yellow-900 dark:bg-yellow-900 dark:text-yellow-100">
              🔑 Password change request
            </span>
          ) : null}
          <span>
            {selected.email} · {formatDate(selected.created_at)}
            {selected.program_of_interest ? ` · Program: ${selected.program_of_interest}` : ''}
          </span>
        </p>

        <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
          {selected.subject ? <p className="font-semibold text-ink">Subject: {selected.subject}</p> : null}
          <p className="mt-2 whitespace-pre-wrap text-ink">{selected.message}</p>
          {selected.phone ? <p className="mt-2 text-muted">Phone: {selected.phone}</p> : null}
          {selected.preferred_contact ? (
            <p className="text-muted">Preferred contact: {selected.preferred_contact}</p>
          ) : null}
        </div>

        <form onSubmit={onReply} className="mt-4 rounded-2xl border border-line bg-surface p-4">
          <label htmlFor="inq-response" className="block font-semibold text-ink">
            Your response
          </label>
          <textarea
            id="inq-response"
            value={response}
            onChange={(e) => setResponse(e.target.value)}
            rows={6}
            className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-gold-500"
          />
          {notice ? (
            <p className="mt-2 rounded-lg border border-line bg-surface p-3 text-sm text-ink">{notice}</p>
          ) : null}
          <button type="submit" disabled={busy} className={`${btnPrimary} mt-3`}>
            {busy ? 'Sending…' : 'Send reply'}
          </button>
          <p className="mt-2 text-sm text-muted">
            Sending saves the reply here and emails it to {selected.email} when Resend is set
            up. Without Resend, the reply is saved but no email goes out.
          </p>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-4">
          <label htmlFor="inq-status" className="font-semibold text-ink">
            Change status
          </label>
          <select
            id="inq-status"
            value={selected.status}
            onChange={(e) => void onStatus(selected, e.target.value as InquiryStatus)}
            className="rounded-lg border border-line bg-surface px-2 py-1.5 text-ink focus:outline-none focus:ring-2 focus:ring-gold-500"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-bold uppercase tracking-wide text-gold-600 dark:text-gold-300">
        Staff · Requests
      </p>
      <h1 className="text-3xl">Requests</h1>
      <p className="mt-2 max-w-xl text-muted">
        Admission, Enrollment, and General requests from the public — password-change requests
        from staff accounts land here too. {counts.new} new.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(
          [
            ['Total', counts.total],
            ['New', counts.new],
            ['In progress', counts.inProgress],
            ['Replied', counts.replied],
            ['Closed', counts.closed],
            ['Duplicate / Spam', counts.duplicateSpam],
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
            placeholder="Search name, email, subject, message…"
            aria-label="Search requests"
            className="min-w-52 flex-1 rounded-lg border border-line bg-surface px-3 py-2.5 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-gold-500"
          />
          {(
            [
              ['all', `All (${counts.total})`],
              ['new', `New (${counts.new})`],
              ['in_progress', `In progress (${counts.inProgress})`],
              ['replied', `Replied (${counts.replied})`],
              ['closed', `Closed (${counts.closed})`],
              ['duplicate', 'Duplicate'],
              ['spam', 'Spam'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filterStatus === key}
              onClick={() => setFilterStatus(key)}
              className={`rounded-full px-3 py-2 text-sm font-semibold ${
                filterStatus === key
                  ? 'bg-maroon-700 text-white'
                  : 'border border-line bg-surface text-ink hover:border-gold-500'
              }`}
            >
              {label}
            </button>
          ))}
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            aria-label="Filter by category"
            className="rounded-full border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-gold-500"
          >
            <option value="all">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <p className="mt-2 text-sm text-muted">
          Showing {filtered.length} of {counts.total}
          {search || filterStatus !== 'all' || filterCategory !== 'all' ? (
            <>
              {' · '}
              <button type="button" className="font-semibold underline" onClick={clearFilters}>
                Clear search & filters
              </button>
            </>
          ) : null}
        </p>
      </div>

      {inquiries.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="text-ink">No requests yet.</p>
          <p className="mt-1 text-sm text-muted">
            Public Admission, Enrollment, and General requests will appear here.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="text-ink">No requests match your search or filter.</p>
          <button type="button" className={`${btnGhost} mt-3`} onClick={clearFilters}>
            Clear search & filters
          </button>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {filtered.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                onClick={() => open(i)}
                className={`w-full rounded-2xl border bg-surface p-4 text-left hover:border-gold-500 ${
                  i.status === 'new' ? 'border-gold-500' : 'border-line'
                }`}
              >
                <span className="flex items-start gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-maroon-700 font-bold text-white ring-2 ring-gold-500">
                    {initials(i.full_name)}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-ink">
                      {i.full_name}{' '}
                      <span className="ml-1 rounded-full bg-maroon-100 px-2 py-0.5 text-xs font-bold text-maroon-900 dark:bg-maroon-900 dark:text-maroon-100">
                        {i.category}
                      </span>
                      <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-bold ${STATUS_BADGE[i.status]}`}>
                        {STATUS_LABEL[i.status]}
                      </span>
                      {isPasswordRequest(i) ? (
                        <span className="ml-1 rounded-full bg-gold-100 px-2 py-0.5 text-xs font-bold text-yellow-900 dark:bg-yellow-900 dark:text-yellow-100">
                          🔑 Password change
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-1 block text-ink">
                      {i.subject ?? i.message.slice(0, 120)}
                      {!i.subject && i.message.length > 120 ? '…' : ''}
                    </span>
                    {i.subject ? (
                      <span className="mt-1 block text-sm text-muted">
                        {i.message.slice(0, 140)}
                        {i.message.length > 140 ? '…' : ''}
                      </span>
                    ) : null}
                    <span className="mt-1 block break-all text-sm text-muted">
                      {i.email} · {formatDate(i.created_at)}
                      {i.program_of_interest ? ` · ${i.program_of_interest}` : ''}
                    </span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

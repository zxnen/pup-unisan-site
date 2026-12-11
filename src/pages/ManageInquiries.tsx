import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { fetchInquiries, respondToInquiry, setInquiryStatus } from '../lib/admin'
import type { Inquiry, InquiryStatus } from '../lib/types'

const STATUSES: InquiryStatus[] = ['new', 'in_progress', 'replied', 'closed', 'duplicate', 'spam']

function formatDate(d: string): string {
  return new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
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
  // useMemo was after the loading / role returns, so the first render ran
  // fewer hooks than later renders and React crashed the page.
  const filtered = useMemo(
    () =>
      inquiries.filter(
        (i) =>
          (filterStatus === 'all' || i.status === filterStatus) &&
          (filterCategory === 'all' || i.category === filterCategory),
      ),
    [inquiries, filterStatus, filterCategory],
  )

  if (loading || !loaded) return <p className="text-black">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.role !== 'admin' && profile.role !== 'lead_manager' && profile.role !== 'manager') {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">Requests</h1>
        <p className="text-black">Only staff can manage requests.</p>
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

  if (selected) {
    return (
      <div className="mx-auto max-w-3xl">
        <button type="button" onClick={() => setSelected(null)} className="text-[#6e1124] underline">
          ← Back to requests
        </button>
        <h1 className="mt-2 text-3xl">
          {selected.category} request — {selected.full_name}
        </h1>
        <p className="text-sm text-black/70">
          {selected.email} · {formatDate(selected.created_at)} · Status: {selected.status}
          {selected.program_of_interest ? ` · Program: ${selected.program_of_interest}` : ''}
        </p>
        {selected.subject ? <p className="mt-2 font-semibold text-black">Subject: {selected.subject}</p> : null}
        <p className="mt-2 whitespace-pre-wrap text-black">{selected.message}</p>
        {selected.phone ? <p className="text-black">Phone: {selected.phone}</p> : null}
        {selected.preferred_contact ? <p className="text-black">Preferred contact: {selected.preferred_contact}</p> : null}

        <form onSubmit={onReply} className="mt-4 rounded-xl border border-gray-300 bg-white/65 p-4">
          <label htmlFor="inq-response" className="block font-semibold">
            Your response
          </label>
          <textarea
            id="inq-response"
            value={response}
            onChange={(e) => setResponse(e.target.value)}
            rows={6}
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
          />
          {notice ? <p className="mt-2 text-sm text-black">{notice}</p> : null}
          <button type="submit" disabled={busy} className="mt-3 rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white disabled:opacity-60">
            {busy ? 'Sending…' : 'Send reply'}
          </button>
          <p className="mt-2 text-sm text-black/70">
            Sending saves the reply here and emails it to {selected.email} when Resend is set
            up. Without Resend, the reply is saved but no email goes out.
          </p>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          <label htmlFor="inq-status" className="font-semibold">
            Change status
          </label>
          <select
            id="inq-status"
            value={selected.status}
            onChange={(e) => void onStatus(selected, e.target.value as InquiryStatus)}
            className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-black"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl">Requests</h1>
      <p className="text-black">
        Admission, Enrollment, and General requests from the public. {inquiries.filter((i) => i.status === 'new').length} new.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="rounded-lg border border-gray-300 bg-white px-2 py-2 text-black" aria-label="Filter by status">
          <option value="all">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="rounded-lg border border-gray-300 bg-white px-2 py-2 text-black" aria-label="Filter by category">
          <option value="all">All categories</option>
          <option value="Admission">Admission</option>
          <option value="Enrollment">Enrollment</option>
          <option value="General">General</option>
        </select>
      </div>
      {notice ? <p className="mt-3 text-sm text-black">{notice}</p> : null}
      {filtered.length === 0 ? (
        <p className="mt-4 text-black">No requests match.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {filtered.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                onClick={() => open(i)}
                className="w-full rounded-xl border border-gray-300 bg-white/65 p-4 text-left"
              >
                <p className="font-semibold text-black">
                  {i.full_name} · {i.category}{' '}
                  <span className="font-normal text-black/70">
                    · {i.status} · {formatDate(i.created_at)}
                  </span>
                </p>
                <p className="text-black">{i.subject ?? i.message.slice(0, 120)}{i.message.length > 120 ? '…' : ''}</p>
                <p className="text-sm text-black/70">{i.email}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

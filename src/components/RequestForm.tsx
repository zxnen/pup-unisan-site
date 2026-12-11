import { useCallback, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { submitInquiry, type InquiryCategory } from '../lib/inquiries'
import Honeypot from './Honeypot'
import Turnstile, { TURNSTILE_CONFIGURED } from './Turnstile'

const CATEGORIES: InquiryCategory[] = ['Admission', 'Enrollment', 'General']

const PROGRAMS = [
  'BEED — Bachelor of Elementary Education',
  'BSIT — Bachelor of Science in Information Technology',
  'BPA — Bachelor of Public Administration',
  'BSENT — Bachelor of Science in Entrepreneurship',
  'DIT — Diploma in Information Technology',
  'DOMT — Diploma in Office Management Technology',
  'MEM — Master in Educational Management',
  'MPA — Master in Public Administration',
]

export default function RequestForm({ defaultCategory }: { defaultCategory: InquiryCategory }) {
  const [searchParams] = useSearchParams()
  const programParam = (searchParams.get('program') ?? '').trim().toUpperCase()
  const preselectedProgram =
    PROGRAMS.find((p) => p.toUpperCase().startsWith(`${programParam} `)) ?? ''
  const [category, setCategory] = useState<InquiryCategory>(defaultCategory)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [subject, setSubject] = useState(preselectedProgram ? `Inquiry about ${preselectedProgram}` : '')
  const [message, setMessage] = useState('')
  const [program, setProgram] = useState(preselectedProgram)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState<null | 'live' | 'demo'>(null)
  const [turnstileToken, setTurnstileToken] = useState('')
  const [website, setWebsite] = useState('')
  const onTurnstileToken = useCallback((token: string) => setTurnstileToken(token), [])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    // Honeypot filled = bot. Pretend success, create nothing.
    if (website.trim()) {
      setSent('live')
      return
    }
    if (!fullName.trim() || !email.trim() || !message.trim()) {
      setError('Please fill in your full name, email address, and message.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.')
      return
    }
    if (TURNSTILE_CONFIGURED && !turnstileToken) {
      setError('Please complete the security check below before sending.')
      return
    }
    setBusy(true)
    const result = await submitInquiry(
      {
        full_name: fullName,
        email,
        category,
        subject,
        message,
        program_of_interest: program || undefined,
        website,
      },
      turnstileToken || undefined,
    )
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setSent(result.mode)
  }

  if (sent) {
    return (
      <div className="rounded-xl border border-[#c99a1b] bg-amber-50 p-5" role="status">
        <h2 className="text-xl">Request sent.</h2>
        <p className="text-black">
          Check your email for the status of your request — and check your spam folder if you
          don’t see it.
        </p>
        {sent === 'demo' ? (
          <p className="text-sm text-black/70">
            Demo mode: Supabase is not connected yet, so this request was saved on this device
            only. It will go to the campus inbox once Supabase is set up.
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate className="relative">
      <Honeypot id="request-website" value={website} onChange={setWebsite} />
      <label htmlFor="request-category" className="block font-semibold">
        Request type
      </label>
      <select
        id="request-category"
        value={category}
        onChange={(e) => setCategory(e.target.value as InquiryCategory)}
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
      >
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>

      <label htmlFor="request-name" className="mt-3 block font-semibold">
        Full name
      </label>
      <input
        id="request-name"
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        placeholder="e.g. Juan Dela Cruz"
        autoComplete="name"
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
      />

      <label htmlFor="request-email" className="mt-3 block font-semibold">
        Email address
      </label>
      <input
        id="request-email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        autoComplete="email"
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
      />

      <label htmlFor="request-program" className="mt-3 block font-semibold">
        Program of interest <span className="font-normal">(optional)</span>
      </label>
      <select
        id="request-program"
        value={program}
        onChange={(e) => setProgram(e.target.value)}
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
      >
        <option value="">— None —</option>
        {PROGRAMS.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>

      <label htmlFor="request-subject" className="mt-3 block font-semibold">
        Subject <span className="font-normal">(optional)</span>
      </label>
      <input
        id="request-subject"
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        placeholder="Short subject for your request"
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
      />

      <label htmlFor="request-message" className="mt-3 block font-semibold">
        Message
      </label>
      <textarea
        id="request-message"
        rows={5}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Write your question…"
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
      />

      <p className="text-sm text-black/70">
        No account needed. Same email + same request type within 1 hour is treated as a duplicate.
        Limit: 3 requests per day per email.
      </p>

      <Turnstile onToken={onTurnstileToken} />

      {error ? (
        <p className="rounded-lg bg-red-50 p-3 text-red-800" role="alert">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={busy}
        className="mt-2 rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white disabled:opacity-60"
      >
        {busy ? 'Sending…' : 'Send request'}
      </button>
    </form>
  )
}

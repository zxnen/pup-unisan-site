import { logActivity } from './activity'
import { supabase } from './supabase'

export type InquiryCategory = 'Admission' | 'Enrollment' | 'General'

export type InquiryInput = {
  full_name: string
  email: string
  category: InquiryCategory
  subject?: string
  message: string
  phone?: string
  program_of_interest?: string
  preferred_contact?: string
  /** Honeypot — always empty for humans; Edge Function drops filled values. */
  website?: string
}

export type SubmitResult =
  | { ok: true; mode: 'live' | 'demo' }
  | { ok: false; reason: 'duplicate' | 'rate_limited' | 'error'; message: string }

const DEMO_KEY = 'pup-unisan-demo-inquiries'

function hourBucket(d: Date) {
  return d.toISOString().slice(0, 13) // YYYY-MM-DDTHH
}

function duplicateKey(email: string, category: InquiryCategory, when = new Date()) {
  return `${email.trim().toLowerCase()}|${category}|${hourBucket(when)}`
}

type DemoInquiry = InquiryInput & { created_at: string; duplicate_key: string }

function readDemo(): DemoInquiry[] {
  try {
    return JSON.parse(localStorage.getItem(DEMO_KEY) ?? '[]') as DemoInquiry[]
  } catch {
    return []
  }
}

function writeDemo(list: DemoInquiry[]) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(list))
}

/** Submit a request.
 *  Step 4: when Supabase is configured, try the `submit-inquiry` Edge
 *  Function first — it verifies Turnstile, checks dedup/limits, saves,
 *  and emails the client via Resend. If the function is not deployed
 *  yet, fall back to the direct insert below (no email, no Turnstile).
 *  Demo (local only) when Supabase is not configured at all. */
export async function submitInquiry(
  input: InquiryInput,
  turnstileToken?: string,
): Promise<SubmitResult> {
  const email = input.email.trim().toLowerCase()
  const key = duplicateKey(email, input.category)

  if (supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('submit-inquiry', {
        body: { ...input, email, turnstile_token: turnstileToken ?? '' },
      })
      if (!error && data?.ok) return { ok: true, mode: 'live' }
      if (error) {
        const msg = String((error as { message?: string }).message ?? '')
        const status = (error as { context?: { status?: number } }).context?.status
        // 409 duplicate / 429 rate limit / 400 validation: the function
        // answered — don't fall back and risk a second insert.
        if (status === 409 || status === 429 || status === 400) {
          const reason: 'duplicate' | 'rate_limited' | 'error' =
            status === 409 ? 'duplicate' : status === 429 ? 'rate_limited' : 'error'
          return {
            ok: false,
            reason,
            message:
              (data as { error?: string } | null)?.error ??
              msg ??
              'Could not send your request. Please try again.',
          }
        }
        // Otherwise (e.g. function not deployed yet): fall through to
        // the direct insert below.
      }
    } catch {
      // Edge Function unreachable — fall through to direct insert.
    }
  }

  if (!supabase) {
    const demo = readDemo()
    const today = new Date().toISOString().slice(0, 10)
    if (demo.some((d) => d.duplicate_key === key)) {
      return {
        ok: false,
        reason: 'duplicate',
        message:
          'You already sent a request of this type in the last hour. Please wait a bit before sending another one.',
      }
    }
    if (demo.filter((d) => d.email === email && d.created_at.startsWith(today)).length >= 3) {
      return {
        ok: false,
        reason: 'rate_limited',
        message: 'You have reached the limit of 3 requests per day for this email address.',
      }
    }
    writeDemo([...demo, { ...input, email, created_at: new Date().toISOString(), duplicate_key: key }])
    return { ok: true, mode: 'demo' }
  }

  // Live: duplicate check (same email + category within the hour)
  const { data: dup, error: dupError } = await supabase
    .from('inquiries')
    .select('id')
    .eq('duplicate_key', key)
    .limit(1)
  if (dupError) {
    return { ok: false, reason: 'error', message: 'Could not send your request. Please try again.' }
  }
  if (dup && dup.length > 0) {
    return {
      ok: false,
      reason: 'duplicate',
      message:
        'You already sent a request of this type in the last hour. Please wait a bit before sending another one.',
    }
  }

  // Live: rate limit — max 3 requests per email per day
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const { count, error: countError } = await supabase
    .from('inquiries')
    .select('id', { count: 'exact', head: true })
    .eq('email', email)
    .gte('created_at', today.toISOString())
  if (countError) {
    return { ok: false, reason: 'error', message: 'Could not send your request. Please try again.' }
  }
  if ((count ?? 0) >= 3) {
    return {
      ok: false,
      reason: 'rate_limited',
      message: 'You have reached the limit of 3 requests per day for this email address.',
    }
  }

  const { error } = await supabase.from('inquiries').insert({
    full_name: input.full_name.trim(),
    email,
    category: input.category,
    subject: input.subject?.trim() || null,
    message: input.message.trim(),
    phone: input.phone?.trim() || null,
    program_of_interest: input.program_of_interest?.trim() || null,
    preferred_contact: input.preferred_contact?.trim() || null,
    duplicate_key: key,
  })
  if (error) {
    // Unique-violation on duplicate_key = a duplicate sent at the same time
    if (error.code === '23505') {
      return {
        ok: false,
        reason: 'duplicate',
        message:
          'You already sent a request of this type in the last hour. Please wait a bit before sending another one.',
      }
    }
    return { ok: false, reason: 'error', message: 'Could not send your request. Please try again.' }
  }
  return { ok: true, mode: 'live' }
}

/** Password-change request (My account, Dec 11 2026).
 *
 *  Ian's password rule: nobody changes a password directly here. The
 *  user REQUESTS a change; the admin sees it in Manage requests,
 *  resets the password to the default in Supabase Auth + triggers
 *  onboarding in Manage accounts, and the user sets their own new
 *  password in onboarding.
 *
 *  Mechanism: a direct insert into inquiries (category General) —
 *  RLS already allows authenticated INSERT (002) and staff
 *  admin/lead_manager/manager SELECT (007), so no migration is
 *  needed. Deliberately NOT the submit-inquiry Edge Function: that
 *  path is for anonymous public forms (Turnstile + public dedup /
 *  rate limits) and would email the requester. The duplicate_key is
 *  one-per-user-per-day, so the unique index is the anti-spam
 *  backstop even across devices. */
export type PasswordChangeRequestResult =
  | { ok: true; alreadyRequested: boolean }
  | { ok: false; message: string }

function localDateKey(when = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}`
}

export function passwordChangeDuplicateKey(userId: string, when = new Date()) {
  return `password-change|${userId}|${localDateKey(when)}`
}

/** Best-effort pending check for today's request. Staff roles can
 *  read inquiries, so this finds it for them; faculty cannot SELECT
 *  inquiries under RLS, so for faculty this returns false and the
 *  page falls back to its local "sent today" marker + the unique
 *  duplicate_key on insert. */
export async function hasPasswordChangeRequestToday(userId: string): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase
    .from('inquiries')
    .select('id')
    .eq('duplicate_key', passwordChangeDuplicateKey(userId))
    .in('status', ['new', 'in_progress'])
    .limit(1)
  if (error) return false
  return (data?.length ?? 0) > 0
}

export async function requestPasswordChange(input: {
  userId: string
  name: string
  email: string
  role: string
}): Promise<PasswordChangeRequestResult> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const name = input.name.trim() || input.email
  const { error } = await supabase.from('inquiries').insert({
    full_name: name,
    email: input.email.trim().toLowerCase(),
    category: 'General',
    subject: `Password change request — ${name} (${input.email})`,
    message: [
      `${name} (${input.role}, login email ${input.email}) is requesting a password change from My account.`,
      '',
      'Admin action: reset this account\'s password to the default in Supabase → Authentication, then trigger the reset in Manage accounts so onboarding is forced. The user sets their own new password in onboarding — do not set a personal password for them.',
      'Note: if the login email above is a temporary address, an email reply will not reach the user; mark this request closed after acting on it.',
    ].join('\n'),
    duplicate_key: passwordChangeDuplicateKey(input.userId),
  })
  if (error) {
    // Unique duplicate_key = already requested today (any device).
    if (error.code === '23505') return { ok: true, alreadyRequested: true }
    return { ok: false, message: 'Could not send your request. Please try again.' }
  }
  logActivity('account.password_change_request', 'profile', input.userId, {
    summary: `Requested a password change (${input.email})`,
    email: input.email,
    role: input.role,
  })
  return { ok: true, alreadyRequested: false }
}

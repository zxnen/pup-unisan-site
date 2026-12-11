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

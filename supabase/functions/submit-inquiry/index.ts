// PUP Unisan Website — Step 4: submit-inquiry Edge Function
// One function does Turnstile + Resend, as Ian approved:
//   1. Verify the Cloudflare Turnstile token (secret key, server-side only)
//   2. Check 1-hour duplicate + 3-per-day limit, server-side
//   3. Save the inquiry to public.inquiries
//   4. Email the client a confirmation via Brevo (no-domain workaround,
//      single verified sender) with Resend as fallback — see
//      ../_shared/email.ts
//
// Deploy (after the Supabase project exists):
//   supabase link --project-ref <ref>
//   supabase secrets set BREVO_API_KEY=YOUR_BREVO_KEY BREVO_SENDER_EMAIL=YOUR_VERIFIED_SENDER TURNSTILE_SECRET_KEY=YOUR_TURNSTILE_SECRET
//   supabase functions deploy submit-inquiry
//
// Secrets — never put these in the frontend, in Git, or in Netlify env:
//   BREVO_API_KEY, BREVO_SENDER_EMAIL, RESEND_API_KEY (fallback),
//   TURNSTILE_SECRET_KEY
//   (SUPABASE_SERVICE_ROLE_KEY is auto-provisioned by Supabase — the CLI
//   refuses to set any SUPABASE_* secret, so don't include it.)
// Public values (frontend .env.local):
//   VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_TURNSTILE_SITE_KEY

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'
import { sendEmail } from '../_shared/email.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const CATEGORIES = ['Admission', 'Enrollment', 'General'] as const

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function hourBucket(d: Date) {
  return d.toISOString().slice(0, 13)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  let input: Record<string, unknown>
  try {
    input = await req.json()
  } catch {
    return json({ error: 'Invalid JSON' }, 400)
  }

  // Honeypot: humans never fill the hidden `website` field. Drop bot
  // submissions silently — pretend success, create nothing.
  if (String(input.website ?? input.honeypot ?? '').trim()) return json({ ok: true })

  const fullName = String(input.full_name ?? '').trim()
  const email = String(input.email ?? '').trim().toLowerCase()
  const category = String(input.category ?? '')
  const message = String(input.message ?? '').trim()
  const subject = String(input.subject ?? '').trim() || null
  const program = String(input.program_of_interest ?? '').trim() || null
  const turnstileToken = String(input.turnstile_token ?? '').trim()

  if (!fullName || !email || !message || !CATEGORIES.includes(category as never)) {
    return json({ error: 'Please fill in your full name, email address, message, and request type.' }, 400)
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: 'Please enter a valid email address.' }, 400)
  }

  // 1. Turnstile — skip only when no secret is configured (dev), never
  //    skip when a token is expected. In production the secret must exist.
  const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY')
  if (turnstileSecret) {
    if (!turnstileToken) return json({ error: 'Please complete the security check.' }, 400)
    const verify = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret: turnstileSecret, response: turnstileToken }),
    })
    const result = await verify.json()
    if (!result.success) return json({ error: 'Security check failed. Please try again.' }, 400)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const supabase = createClient(supabaseUrl, serviceKey)

  const duplicateKey = `${email}|${category}|${hourBucket(new Date())}`

  // 2a. Duplicate: same email + category within the hour
  const { data: dup } = await supabase
    .from('inquiries')
    .select('id')
    .eq('duplicate_key', duplicateKey)
    .limit(1)
  if (dup && dup.length > 0) {
    return json(
      { error: 'You already sent a request of this type in the last hour. Please wait a bit before sending another one.' },
      409,
    )
  }

  // 2b. Rate limit: max 3 per email per day
  const startOfDay = new Date()
  startOfDay.setHours(0, 0, 0, 0)
  const { count } = await supabase
    .from('inquiries')
    .select('id', { count: 'exact', head: true })
    .eq('email', email)
    .gte('created_at', startOfDay.toISOString())
  if ((count ?? 0) >= 3) {
    return json({ error: 'You have reached the limit of 3 requests per day for this email address.' }, 429)
  }

  // 3. Save
  const { error: insertError } = await supabase.from('inquiries').insert({
    full_name: fullName,
    email,
    category,
    subject,
    message,
    program_of_interest: program,
    duplicate_key: duplicateKey,
  })
  if (insertError) {
    if (insertError.code === '23505') {
      return json(
        { error: 'You already sent a request of this type in the last hour. Please wait a bit before sending another one.' },
        409,
      )
    }
    console.error('inquiry insert failed', insertError)
    return json({ error: 'Could not send your request. Please try again.', detail: insertError.message, code: insertError.code }, 500)
  }

  // 4. Confirmation email to the client (Brevo first, Resend fallback).
  // The request is saved; only the email can fail here, and that must
  // not fail the submission — staff can still reply from the dashboard.
  await sendEmail({
    to: email,
    subject: `We received your ${category} request — PUP Unisan`,
    html: `
      <p>Hi ${fullName},</p>
      <p>Thank you — we received your <strong>${category}</strong> request to the Polytechnic University of the Philippines – Unisan Campus.</p>
      <p>We will email you the status of your request. Please check your spam folder if you don’t see our reply.</p>
      <p>— PUP Unisan Campus<br><a href="mailto:unisan@pup.edu.ph">unisan@pup.edu.ph</a></p>
    `,
  })

  return json({ ok: true })
})

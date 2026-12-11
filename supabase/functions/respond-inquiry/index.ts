// PUP Unisan Website — Step 9: respond-inquiry Edge Function
// Staff reply to an admission / enrollment / general request:
//   1. Check the caller is logged in and is admin / lead_manager /
//      manager (via their profiles row — the service-role client
//      bypasses RLS, so this check must happen here, in the function)
//   2. Save the response and set status to 'replied'
//   3. Email the response to the client via Brevo (no-domain
//      workaround) with Resend as fallback — see ../_shared/email.ts
//
// Deploy (after the Supabase project exists):
//   supabase link --project-ref <ref>
//   supabase secrets set BREVO_API_KEY=YOUR_BREVO_KEY BREVO_SENDER_EMAIL=YOUR_VERIFIED_SENDER
//   supabase functions deploy respond-inquiry
//
// Secrets — never put these in the frontend, in Git, or in Netlify env:
//   BREVO_API_KEY, BREVO_SENDER_EMAIL, RESEND_API_KEY (fallback)
//   (SUPABASE_SERVICE_ROLE_KEY is auto-provisioned by Supabase — the CLI
//   refuses to set any SUPABASE_* secret, so don't include it.)
//
// Email note: the campus has no domain, and Resend without a verified
// domain only delivers to the account owner's own address — so Brevo
// is primary (free tier, single sender verified by email link, no DNS;
// a Gmail sender is rewritten to an @brevosend.com From, Reply-To
// preserved). Resend remains as fallback. The response is saved in
// the dashboard either way.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'
import { sendEmail } from '../_shared/email.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const supabase = createClient(supabaseUrl, serviceKey)

  // 1. Who is calling? The dashboard sends the user's session token.
  // Header lookup is case-insensitive in the Fetch API, but be liberal
  // about the value: "Bearer <token>", extra spaces, or a bare token.
  const rawAuth = (req.headers.get('authorization') ?? req.headers.get('Authorization') ?? '').trim()
  const token = rawAuth.replace(/^Bearer\s+/i, '').trim()
  if (!token) {
    console.warn('respond-inquiry: no Authorization token on request')
    return json({ error: 'Please log in first.', code: 'no_token' }, 401)
  }
  const { data: userData, error: userError } = await supabase.auth.getUser(token)
  if (userError || !userData.user) {
    console.warn('respond-inquiry: token did not resolve to a user', userError?.message)
    return json(
      { error: 'Your session could not be verified. Please log out and log in again.', code: 'bad_token' },
      401,
    )
  }
  const caller = userData.user
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role, email')
    .eq('id', caller.id)
    .maybeSingle()
  if (profileError) {
    console.error('respond-inquiry: profile lookup failed', {
      user_id: caller.id,
      email: caller.email,
      error: profileError.message,
    })
    return json({ error: 'Could not verify your staff role. Please try again.', code: 'profile_lookup_failed' }, 500)
  }
  const role = (profile as { role?: string } | null)?.role
  // Server-side diagnostic (Supabase → Functions → respond-inquiry →
  // Logs): exactly who called and what role the function found. This
  // is what tells a stale deployment / wrong account apart from RLS.
  console.log('respond-inquiry caller', {
    user_id: caller.id,
    email: caller.email,
    profile_found: Boolean(profile),
    role: role ?? null,
  })
  if (!profile) {
    return json(
      {
        error: `No staff profile exists for ${caller.email ?? 'this account'}. Ask the admin to create your profile row (Manage accounts), then try again.`,
        code: 'no_profile',
      },
      403,
    )
  }
  if (role !== 'admin' && role !== 'lead_manager' && role !== 'manager') {
    return json(
      {
        error: `Only staff can reply to requests. Your account role is "${role}".`,
        code: 'role_not_staff',
        role,
      },
      403,
    )
  }

  let input: Record<string, unknown>
  try {
    input = await req.json()
  } catch {
    return json({ error: 'Invalid JSON' }, 400)
  }
  const inquiryId = String(input.inquiry_id ?? '').trim()
  const response = String(input.response ?? '').trim()
  if (!inquiryId || !response) {
    return json({ error: 'Please write a response first.' }, 400)
  }

  const { data: inquiry, error: fetchError } = await supabase
    .from('inquiries')
    .select('id, full_name, email, category, subject, message')
    .eq('id', inquiryId)
    .maybeSingle()
  if (fetchError || !inquiry) return json({ error: 'Request not found.' }, 404)

  // 2. Save the response, mark replied.
  const { error: updateError } = await supabase
    .from('inquiries')
    .update({ response, status: 'replied' })
    .eq('id', inquiryId)
  if (updateError) {
    console.error('inquiry update failed', updateError)
    return json({ error: 'Could not save your response. Please try again.' }, 500)
  }

  // 3. Email the response to the client (Brevo first, Resend fallback).
  // The response is saved either way; email failure is reported, not fatal.
  const result = await sendEmail({
    to: (inquiry as { email: string }).email,
    subject: `Reply to your ${inquiry.category} request — PUP Unisan`,
    html: `
      <p>Hi ${(inquiry as { full_name: string }).full_name},</p>
      <p>Here is our reply to your <strong>${(inquiry as { category: string }).category}</strong> request to the Polytechnic University of the Philippines – Unisan Campus.</p>
      <blockquote>${response.replace(/</g, '&lt;')}</blockquote>
      <p>If you need anything else, just reply to this email or send a new request on our website.</p>
      <p>— PUP Unisan Campus<br><a href="mailto:unisan@pup.edu.ph">unisan@pup.edu.ph</a></p>
    `,
  })
  return json({ ok: true, email_sent: result.sent, email_provider: result.provider })
})

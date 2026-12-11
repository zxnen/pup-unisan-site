// PUP Unisan Website — Step 9: respond-inquiry Edge Function
// Staff reply to an admission / enrollment / general request:
//   1. Check the caller is logged in and is admin / lead_manager /
//      manager (via their profiles row — the service-role client
//      bypasses RLS, so this check must happen here, in the function)
//   2. Save the response and set status to 'replied'
//   3. Email the response to the client via Resend
//
// Deploy (after the Supabase project exists):
//   supabase link --project-ref <ref>
//   supabase secrets set RESEND_API_KEY=YOUR_RESEND_KEY RESEND_FROM_EMAIL=YOUR_FROM_EMAIL
//   supabase functions deploy respond-inquiry
//
// Secrets — never put these in the frontend, in Git, or in Netlify env:
//   RESEND_API_KEY
//   (SUPABASE_SERVICE_ROLE_KEY is auto-provisioned by Supabase — the CLI
//   refuses to set any SUPABASE_* secret, so don't include it.)
//
// Resend note: the client only receives the email if Resend can send
// to them — that needs a verified sending domain (pup-unisan.edu.ph)
// in the Resend account. Until the domain is verified, Resend only
// delivers to the Resend account owner's own email address. The
// response is still saved in the dashboard either way.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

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
  const authHeader = req.headers.get('Authorization') ?? ''
  const token = authHeader.replace('Bearer ', '').trim()
  if (!token) return json({ error: 'Please log in first.' }, 401)
  const { data: userData, error: userError } = await supabase.auth.getUser(token)
  if (userError || !userData.user) return json({ error: 'Please log in first.' }, 401)
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userData.user.id)
    .maybeSingle()
  const role = (profile as { role?: string } | null)?.role
  if (role !== 'admin' && role !== 'lead_manager' && role !== 'manager') {
    return json({ error: 'Only staff can reply to requests.' }, 403)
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

  // 3. Email the response to the client via Resend.
  const resendKey = Deno.env.get('RESEND_API_KEY')
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL') ?? 'PUP Unisan <noreply@pup-unisan.edu.ph>'
  if (!resendKey) {
    console.warn('RESEND_API_KEY not set — response saved, email skipped')
    return json({ ok: true, email_sent: false })
  }
  let resend
  try {
    resend = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: fromEmail,
        to: [(inquiry as { email: string }).email],
        subject: `Reply to your ${inquiry.category} request — PUP Unisan`,
        html: `
          <p>Hi ${(inquiry as { full_name: string }).full_name},</p>
          <p>Here is our reply to your <strong>${(inquiry as { category: string }).category}</strong> request to the Polytechnic University of the Philippines – Unisan Campus.</p>
          <blockquote>${response.replace(/</g, '&lt;')}</blockquote>
          <p>If you need anything else, just reply to this email or send a new request on our website.</p>
          <p>— PUP Unisan Campus<br><a href="mailto:unisan@pup.edu.ph">unisan@pup.edu.ph</a></p>
        `,
      }),
    })
  } catch (e) {
    // Network failure talking to Resend — the response is already saved.
    console.error('resend threw', e)
    return json({ ok: true, email_sent: false })
  }
  if (!resend.ok) {
    // The response is saved; only the email failed. Staff can see the
    // saved response in the dashboard and resend it another way.
    console.error('resend failed', await resend.text())
    return json({ ok: true, email_sent: false })
  }
  return json({ ok: true, email_sent: true })
})

// PUP Unisan Website — Step 10: submit-comment Edge Function
// Gives public comments the same server-side protection as requests:
//   1. Verify the Cloudflare Turnstile token (secret key, server-side)
//   2. Enforce 5 comments/hour per item per email + duplicate check
//   3. Save the comment (visible immediately, email never shown)
//
// Until this function is deployed, the website falls back to the
// direct insert in src/lib/comments.ts (same limits, client-side) —
// so deploying it only ADDS the Turnstile verification, it cannot
// break commenting. Deploy together with the Step 10 check:
//   supabase functions deploy submit-comment
// Secrets: TURNSTILE_SECRET_KEY (already set for submit-inquiry).
// SUPABASE_SERVICE_ROLE_KEY is auto-provisioned — never set it by hand.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const COMMENT_MAX = 1000
const COMMENTS_PER_HOUR = 5

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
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

  const targetType = String(input.target_type ?? '')
  const targetId = String(input.target_id ?? '').trim()
  const fullName = String(input.full_name ?? '').trim()
  const email = String(input.email ?? '').trim().toLowerCase()
  const body = String(input.body ?? '').trim()
  const turnstileToken = String(input.turnstile_token ?? '').trim()

  if (targetType !== 'article' && targetType !== 'announcement') {
    return json({ error: 'Unknown comment target.' }, 400)
  }
  if (!targetId || !fullName || !email || !body) {
    return json({ error: 'Please fill in your name, email, and comment.' }, 400)
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: 'Please enter a valid email address.' }, 400)
  }
  if (body.length > COMMENT_MAX) {
    return json({ error: `Comments are limited to ${COMMENT_MAX} characters.` }, 400)
  }

  // 1. Turnstile — enforced only when the secret is configured (same
  //    rule as submit-inquiry). In production the secret must exist.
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

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  // 2. Rate limit + duplicate, server-side.
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const { count, error: countError } = await supabase
    .from('comments')
    .select('id', { count: 'exact', head: true })
    .eq('target_type', targetType)
    .eq('target_id', targetId)
    .eq('email', email)
    .gte('created_at', oneHourAgo)
  if (countError) {
    console.error('comment count failed', countError)
    return json({ error: 'Could not post your comment. Please try again.' }, 500)
  }
  if ((count ?? 0) >= COMMENTS_PER_HOUR) {
    return json(
      { error: "You've reached the limit for this post — 5 comments per hour. Try again later." },
      429,
    )
  }
  const { data: dup } = await supabase
    .from('comments')
    .select('id')
    .eq('target_type', targetType)
    .eq('target_id', targetId)
    .eq('email', email)
    .eq('body', body)
    .gte('created_at', oneHourAgo)
    .limit(1)
  if (dup && dup.length > 0) {
    return json({ error: 'This comment was already posted — it looks like a duplicate.' }, 409)
  }

  // 3. Save — visible immediately.
  const { error: insertError } = await supabase.from('comments').insert({
    target_type: targetType,
    target_id: targetId,
    full_name: fullName,
    email,
    body,
    status: 'visible',
  })
  if (insertError) {
    console.error('comment insert failed', insertError)
    return json({ error: 'Could not post your comment. Please try again.' }, 500)
  }
  return json({ ok: true })
})

// Shared email sending for PUP Unisan Edge Functions.
//
// Provider order:
//   1. Brevo (BREVO_API_KEY + BREVO_SENDER_EMAIL) — no-domain workaround.
//      Brevo's free tier verifies a single sender by email link, no DNS
//      needed (300 emails/day). A Gmail sender is rewritten to an
//      @brevosend.com From address by Brevo; Reply-To is preserved, so
//      client replies still reach the campus inbox below.
//   2. Resend (RESEND_API_KEY) — fallback. Needs a verified sending
//      domain to deliver to anyone other than the account owner.
//
// Email failure never throws: callers save first, then send, and a
// failed email must not fail the inquiry/reply save. Provider and
// failure reason are logged server-side; keys are never logged.

export interface EmailMessage {
  to: string
  subject: string
  html: string
}

export interface EmailResult {
  sent: boolean
  provider: 'brevo' | 'resend' | 'none'
}

function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

async function sendViaBrevo(msg: EmailMessage): Promise<boolean> {
  const apiKey = Deno.env.get('BREVO_API_KEY')
  const senderEmail = Deno.env.get('BREVO_SENDER_EMAIL')
  if (!apiKey || !senderEmail) return false
  const senderName = Deno.env.get('EMAIL_FROM_NAME') ?? 'PUP Unisan Campus'
  const replyToEmail = Deno.env.get('EMAIL_REPLY_TO') ?? 'unisan@pup.edu.ph'
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: msg.to }],
        replyTo: { name: senderName, email: replyToEmail },
        subject: msg.subject,
        htmlContent: msg.html,
        textContent: htmlToText(msg.html),
      }),
    })
    if (!res.ok) {
      console.error('email provider=brevo failed', res.status, await res.text())
      return false
    }
    console.log('email provider=brevo sent')
    return true
  } catch (e) {
    console.error('email provider=brevo threw', e)
    return false
  }
}

async function sendViaResend(msg: EmailMessage): Promise<boolean> {
  const apiKey = Deno.env.get('RESEND_API_KEY')
  if (!apiKey) return false
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL') ?? 'PUP Unisan <noreply@pup-unisan.edu.ph>'
  const replyToEmail = Deno.env.get('EMAIL_REPLY_TO') ?? 'unisan@pup.edu.ph'
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: fromEmail,
        to: [msg.to],
        reply_to: replyToEmail,
        subject: msg.subject,
        html: msg.html,
        text: htmlToText(msg.html),
      }),
    })
    if (!res.ok) {
      console.error('email provider=resend failed', res.status, await res.text())
      return false
    }
    console.log('email provider=resend sent')
    return true
  } catch (e) {
    console.error('email provider=resend threw', e)
    return false
  }
}

export async function sendEmail(msg: EmailMessage): Promise<EmailResult> {
  if (await sendViaBrevo(msg)) return { sent: true, provider: 'brevo' }
  if (await sendViaResend(msg)) return { sent: true, provider: 'resend' }
  const configured = Boolean(
    (Deno.env.get('BREVO_API_KEY') && Deno.env.get('BREVO_SENDER_EMAIL')) ||
      Deno.env.get('RESEND_API_KEY'),
  )
  if (!configured) {
    console.warn('no email provider configured (BREVO_API_KEY/BREVO_SENDER_EMAIL or RESEND_API_KEY) — email skipped')
  }
  return { sent: false, provider: 'none' }
}

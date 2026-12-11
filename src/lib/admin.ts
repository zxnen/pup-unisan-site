import { logActivity } from './activity'
import { supabase } from './supabase'
import type { Article, Inquiry, InquiryStatus, StaffProfile } from './types'

/** Admin / manager data access (Step 9). The RLS policies in
 *  007_admin.sql decide who can do what; these helpers just call them.
 *
 *  Account creation stays MANUAL (option A): the dashboard generates
 *  a temp email + temp password (below); the admin creates the Auth
 *  user in Supabase → Authentication, then inserts the profiles row.
 *  The browser can never create Auth users or reset passwords itself
 *  — that needs the service-role key, which must never go in the
 *  frontend. */

export function makeTempEmail(firstName: string, lastName: string): string {
  const slug = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '')
  const code = String(Math.floor(1000 + Math.random() * 9000))
  return `temp.${slug(firstName)}.${slug(lastName)}.${code}@pup-unisan.temp`
}

export function makeTempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  return Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

/** The default password the admin resets a user to (in Supabase →
 *  Authentication). The user must change it in onboarding. Keep this
 *  value out of Git history for real deployments; it is the shared
 *  starting password for this school project. */
export const DEFAULT_PASSWORD = 'PUP-Unisan-2026'

type Result = { ok: boolean; message?: string }

// ---------- Accounts ----------
export async function fetchProfiles(): Promise<StaffProfile[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, role, display_name, must_onboard, created_at')
    .order('created_at', { ascending: true })
  if (error || !data) return []
  return data as StaffProfile[]
}

/** Create the profiles row for an Auth user the admin already made in
 *  Supabase → Authentication (Step 10: no SQL Editor step anymore;
 *  needs the admin insert policy in migration 008). */
export async function createProfile(fields: {
  id: string
  email: string
  role: StaffProfile['role']
  display_name: string
}): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { error } = await supabase.from('profiles').insert({
    id: fields.id.trim(),
    email: fields.email.trim().toLowerCase(),
    role: fields.role,
    display_name: fields.display_name.trim() || null,
    must_onboard: true,
  })
  if (error) return { ok: false, message: error.message }
  logActivity('account.create', 'profile', fields.id.trim(), {
    summary: `Created ${fields.role} account for ${fields.email.trim().toLowerCase()}`,
    email: fields.email.trim().toLowerCase(),
    role: fields.role,
  })
  return { ok: true }
}

/** Self-protection: the signed-in admin can never change their own
 *  role or delete their own profile (would lock themselves out).
 *  Enforced here in the lib, not just hidden in the UI. */
async function isSelf(id: string): Promise<boolean> {
  if (!supabase) return false
  const { data } = await supabase.auth.getUser()
  return data.user?.id === id
}

export async function updateProfileRole(id: string, role: StaffProfile['role']): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  if (await isSelf(id)) {
    return { ok: false, message: 'You cannot change your own role. Ask another admin to do it.' }
  }
  const { data: before } = await supabase
    .from('profiles')
    .select('email, role')
    .eq('id', id)
    .maybeSingle()
  const { error } = await supabase.from('profiles').update({ role }).eq('id', id)
  if (error) return { ok: false, message: error.message }
  const prev = before as { email?: string; role?: string } | null
  logActivity('account.role_change', 'profile', id, {
    summary: `Changed role of ${prev?.email ?? id}: ${prev?.role ?? '?'} → ${role}`,
    email: prev?.email ?? null,
    old_role: prev?.role ?? null,
    new_role: role,
  })
  return { ok: true }
}

/** Reset trigger: force onboarding so the user sets their own new
 *  password on next login. The admin still sets the password itself
 *  back to the default in Supabase → Authentication (see README). */
export async function triggerPasswordReset(id: string): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { error } = await supabase.from('profiles').update({ must_onboard: true }).eq('id', id)
  if (error) return { ok: false, message: error.message }
  logActivity('account.reset_trigger', 'profile', id, {
    summary: 'Triggered a password reset (forced onboarding on next login)',
  })
  return { ok: true }
}

export async function deleteProfile(id: string): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  if (await isSelf(id)) {
    return { ok: false, message: 'You cannot delete your own account. Ask another admin to do it.' }
  }
  const { data: before } = await supabase
    .from('profiles')
    .select('email, role')
    .eq('id', id)
    .maybeSingle()
  const { error } = await supabase.from('profiles').delete().eq('id', id)
  if (error) return { ok: false, message: error.message }
  const prev = before as { email?: string; role?: string } | null
  logActivity('account.delete', 'profile', id, {
    summary: `Deleted profile for ${prev?.email ?? id} (${prev?.role ?? 'unknown role'})`,
    email: prev?.email ?? null,
    role: prev?.role ?? null,
  })
  return { ok: true }
}

// ---------- All rows (admin views, including unpublished/hidden) ----------
export async function fetchAllPrograms(): Promise<import('./types').Program[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('programs')
    .select('id, code, title, description, level, display_order, is_published, published_at')
    .order('display_order', { ascending: true })
  if (error || !data) return []
  return data as import('./types').Program[]
}

export async function fetchAllAnnouncements(): Promise<import('./types').Announcement[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('announcements')
    .select('id, title, content, is_published, published_at, created_at')
    .order('created_at', { ascending: false })
  if (error || !data) return []
  return data as import('./types').Announcement[]
}

export async function fetchAllFaculty(): Promise<import('./types').Faculty[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('faculty')
    .select('id, auth_user_id, name, position, department, email, photo_url, bio, socials, display_order, is_visible')
    .order('name', { ascending: true })
  if (error || !data) return []
  return data as import('./types').Faculty[]
}

// ---------- Programs ----------
export async function saveProgram(
  id: string | null,
  fields: { code: string; title: string; description: string; level: string; display_order: number; is_published: boolean },
): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const row = {
    code: fields.code.trim().toUpperCase(),
    title: fields.title.trim(),
    description: fields.description.trim() || null,
    level: fields.level,
    display_order: fields.display_order,
    is_published: fields.is_published,
  }
  const { data, error } = id
    ? await supabase.from('programs').update(row).eq('id', id).select('id').single()
    : await supabase.from('programs').insert(row).select('id').single()
  if (error) return { ok: false, message: error.message }
  logActivity(id ? 'program.update' : 'program.create', 'program', (data as { id: string }).id, {
    summary: `${id ? 'Updated' : 'Created'} program ${row.code} — ${row.title}${row.is_published ? ' (published)' : ' (unpublished)'}`,
    ...row,
  })
  return { ok: true }
}

export async function deleteProgram(id: string): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { data: before } = await supabase
    .from('programs')
    .select('code, title')
    .eq('id', id)
    .maybeSingle()
  const { error } = await supabase.from('programs').delete().eq('id', id)
  if (error) return { ok: false, message: error.message }
  const prev = before as { code?: string; title?: string } | null
  logActivity('program.delete', 'program', id, {
    summary: `Deleted program ${prev?.code ?? id} — ${prev?.title ?? ''}`.trim(),
    code: prev?.code ?? null,
    title: prev?.title ?? null,
  })
  return { ok: true }
}

// ---------- Announcements ----------
export async function saveAnnouncement(
  id: string | null,
  fields: { title: string; content: string; is_published: boolean },
): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const row = {
    title: fields.title.trim(),
    content: fields.content.trim(),
    is_published: fields.is_published,
    published_at: fields.is_published ? new Date().toISOString() : null,
  }
  let wasPublished: boolean | null = null
  if (id) {
    const { data: before } = await supabase
      .from('announcements')
      .select('is_published')
      .eq('id', id)
      .maybeSingle()
    wasPublished = (before as { is_published?: boolean } | null)?.is_published ?? null
  }
  const { data, error } = id
    ? await supabase.from('announcements').update(row).eq('id', id).select('id').single()
    : await supabase.from('announcements').insert(row).select('id').single()
  if (error) return { ok: false, message: error.message }
  logActivity(
    !id
      ? 'announcement.create'
      : wasPublished === false && row.is_published
        ? 'announcement.publish'
        : wasPublished === true && !row.is_published
          ? 'announcement.unpublish'
          : 'announcement.update',
    'announcement',
    (data as { id: string }).id,
    {
      summary: `${id ? 'Updated' : 'Created'} announcement “${row.title}” (${row.is_published ? 'published' : 'unpublished'})`,
      title: row.title,
      is_published: row.is_published,
    },
  )
  return { ok: true }
}

export async function deleteAnnouncement(id: string): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { data: before } = await supabase
    .from('announcements')
    .select('title')
    .eq('id', id)
    .maybeSingle()
  const { error } = await supabase.from('announcements').delete().eq('id', id)
  if (error) return { ok: false, message: error.message }
  const title = (before as { title?: string } | null)?.title
  logActivity('announcement.delete', 'announcement', id, {
    summary: `Deleted announcement “${title ?? id}”`,
    title: title ?? null,
  })
  return { ok: true }
}

// ---------- Faculty (admin) ----------
export async function setFacultyVisible(id: string, visible: boolean): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { data: before } = await supabase
    .from('faculty')
    .select('name')
    .eq('id', id)
    .maybeSingle()
  const { error } = await supabase.from('faculty').update({ is_visible: visible }).eq('id', id)
  if (error) return { ok: false, message: error.message }
  const name = (before as { name?: string } | null)?.name
  logActivity(visible ? 'faculty.show' : 'faculty.hide', 'faculty', id, {
    summary: `${visible ? 'Showed' : 'Hid'} faculty profile ${name ?? id} on the public page`,
    name: name ?? null,
    is_visible: visible,
  })
  return { ok: true }
}

// ---------- Articles (admin, Option B) ----------
export async function fetchAllArticlesAdmin(): Promise<Article[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('articles')
    .select('id, author_id, title, body, category, cover_image_url, is_published, published_at, created_at, updated_at')
    .order('updated_at', { ascending: false })
  if (error || !data) return []
  return data as Article[]
}

// ---------- Inquiries ----------
export async function fetchInquiries(): Promise<Inquiry[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('inquiries')
    .select('id, full_name, email, category, subject, message, phone, program_of_interest, preferred_contact, status, response, created_at')
    .order('created_at', { ascending: false })
  if (error || !data) return []
  return data as Inquiry[]
}

export async function setInquiryStatus(id: string, status: InquiryStatus): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { data: before } = await supabase
    .from('inquiries')
    .select('full_name, email, category, status')
    .eq('id', id)
    .maybeSingle()
  const { error } = await supabase.from('inquiries').update({ status }).eq('id', id)
  if (error) return { ok: false, message: error.message }
  const prev = before as { full_name?: string; category?: string; status?: string } | null
  logActivity('inquiry.status_change', 'inquiry', id, {
    summary: `Request from ${prev?.full_name ?? id} (${prev?.category ?? ''}): ${prev?.status ?? '?'} → ${status}`,
    old_status: prev?.status ?? null,
    new_status: status,
  })
  return { ok: true }
}

/** Reply to a request. Tries the respond-inquiry Edge Function first
 *  (it saves the reply AND emails the client via Resend). If the
 *  function is not deployed yet, falls back to saving the reply
 *  directly — the email just won't send until Resend is set up. */
export async function respondToInquiry(
  id: string,
  response: string,
): Promise<{ ok: boolean; emailSent: boolean; message?: string }> {
  if (!supabase) return { ok: false, emailSent: false, message: 'Supabase is not connected.' }
  try {
    const { data, error } = await supabase.functions.invoke('respond-inquiry', {
      body: { inquiry_id: id, response },
    })
    if (!error && data && (data as { ok?: boolean }).ok) {
      const emailSent = !!(data as { email_sent?: boolean }).email_sent
      logActivity('inquiry.reply', 'inquiry', id, {
        summary: `Replied to a request (status → replied, email ${emailSent ? 'sent' : 'not sent'})`,
        email_sent: emailSent,
      })
      return { ok: true, emailSent }
    }
    // Function missing / unreachable → direct save (no email).
    if (error && !String(error.message ?? '').includes('not found')) {
      // A real function error (e.g. not staff) — surface it.
      if ((error as { context?: { status?: number } }).context?.status === 403) {
        // Surface the function's exact reason (no profile vs role not
        // staff) instead of a generic message — see Check 5 notes.
        let message = 'Only staff can reply to requests.'
        try {
          const ctx = (error as { context?: Response }).context
          const body = ctx ? await ctx.clone().json() : null
          if (body && typeof body.error === 'string') message = body.error
        } catch {
          // keep the generic message
        }
        return { ok: false, emailSent: false, message }
      }
    }
    const { error: updateError } = await supabase
      .from('inquiries')
      .update({ response, status: 'replied' })
      .eq('id', id)
    if (updateError) return { ok: false, emailSent: false, message: updateError.message }
    logActivity('inquiry.reply', 'inquiry', id, {
      summary: 'Replied to a request (saved directly, no email — Edge Function unavailable)',
      email_sent: false,
    })
    return { ok: true, emailSent: false }
  } catch (e) {
    return { ok: false, emailSent: false, message: e instanceof Error ? e.message : 'Could not send your reply.' }
  }
}

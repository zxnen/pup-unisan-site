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

export async function updateProfileRole(id: string, role: StaffProfile['role']): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { error } = await supabase.from('profiles').update({ role }).eq('id', id)
  return error ? { ok: false, message: error.message } : { ok: true }
}

/** Reset trigger: force onboarding so the user sets their own new
 *  password on next login. The admin still sets the password itself
 *  back to the default in Supabase → Authentication (see README). */
export async function triggerPasswordReset(id: string): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { error } = await supabase.from('profiles').update({ must_onboard: true }).eq('id', id)
  return error ? { ok: false, message: error.message } : { ok: true }
}

export async function deleteProfile(id: string): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { error } = await supabase.from('profiles').delete().eq('id', id)
  return error ? { ok: false, message: error.message } : { ok: true }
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
  const { error } = id
    ? await supabase.from('programs').update(row).eq('id', id)
    : await supabase.from('programs').insert(row)
  return error ? { ok: false, message: error.message } : { ok: true }
}

export async function deleteProgram(id: string): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { error } = await supabase.from('programs').delete().eq('id', id)
  return error ? { ok: false, message: error.message } : { ok: true }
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
  const { error } = id
    ? await supabase.from('announcements').update(row).eq('id', id)
    : await supabase.from('announcements').insert(row)
  return error ? { ok: false, message: error.message } : { ok: true }
}

export async function deleteAnnouncement(id: string): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { error } = await supabase.from('announcements').delete().eq('id', id)
  return error ? { ok: false, message: error.message } : { ok: true }
}

// ---------- Faculty (admin) ----------
export async function setFacultyVisible(id: string, visible: boolean): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { error } = await supabase.from('faculty').update({ is_visible: visible }).eq('id', id)
  return error ? { ok: false, message: error.message } : { ok: true }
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
  const { error } = await supabase.from('inquiries').update({ status }).eq('id', id)
  return error ? { ok: false, message: error.message } : { ok: true }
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
      return { ok: true, emailSent: !!(data as { email_sent?: boolean }).email_sent }
    }
    // Function missing / unreachable → direct save (no email).
    if (error && !String(error.message ?? '').includes('not found')) {
      // A real function error (e.g. not staff) — surface it.
      if ((error as { context?: { status?: number } }).context?.status === 403) {
        return { ok: false, emailSent: false, message: 'Only staff can reply to requests.' }
      }
    }
    const { error: updateError } = await supabase
      .from('inquiries')
      .update({ response, status: 'replied' })
      .eq('id', id)
    return updateError
      ? { ok: false, emailSent: false, message: updateError.message }
      : { ok: true, emailSent: false }
  } catch (e) {
    return { ok: false, emailSent: false, message: e instanceof Error ? e.message : 'Could not send your reply.' }
  }
}

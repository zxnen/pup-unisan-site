import { logActivity } from './activity'
import { supabase } from './supabase'
import type { Faculty } from './types'

export const BIO_MAX = 500

export type Socials = {
  facebook?: string
  instagram?: string
  x?: string
  linkedin?: string
  youtube?: string
  website?: string
}

export type FacultyForm = {
  name: string
  position: string
  department: string
  email: string
  bio: string
  socials: Socials
}

/** The five fields that must all be filled for a profile to go public.
 *  No manual publicity switch — is_visible is computed from these. */
export function missingPublicFields(f: FacultyForm & { photo_url: string | null }): string[] {
  const missing: string[] = []
  if (!f.name.trim()) missing.push('name')
  if (!f.position.trim()) missing.push('position')
  if (!f.department.trim()) missing.push('department')
  if (!f.email.trim()) missing.push('email')
  if (!f.photo_url) missing.push('profile picture')
  return missing
}

export function isPublic(f: FacultyForm & { photo_url: string | null }): boolean {
  return missingPublicFields(f).length === 0
}

export async function fetchOwnFaculty(userId: string): Promise<Faculty | null> {
  if (!supabase) return null
  const { data } = await supabase
    .from('faculty')
    .select('*')
    .eq('auth_user_id', userId)
    .maybeSingle()
  return (data as Faculty | null) ?? null
}

async function uploadPhoto(userId: string, file: File): Promise<string> {
  if (!supabase) throw new Error('Supabase is not connected.')
  const ext = file.name.split('.').pop()?.toLowerCase() ?? 'jpg'
  const path = `${userId}/photo.${ext}`
  const { error } = await supabase.storage.from('faculty-photos').upload(path, file, {
    upsert: true,
    contentType: file.type,
  })
  if (error) throw new Error(error.message)
  const { data } = supabase.storage.from('faculty-photos').getPublicUrl(path)
  // Cache-bust so a replaced photo shows immediately.
  return `${data.publicUrl}?t=${Date.now()}`
}

export type SaveResult = { ok: true; isPublic: boolean } | { ok: false; message: string }

/** Save the faculty member's own profile. Creates the row on first save.
 *  is_visible is computed, never set by the user: true only when name,
 *  department, email, and profile picture are all filled. */
export async function saveOwnFaculty(
  userId: string,
  existing: Faculty | null,
  form: FacultyForm,
  photoFile: File | null,
  currentPhotoUrl: string | null,
): Promise<SaveResult> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  try {
    let photoUrl = currentPhotoUrl
    if (photoFile) photoUrl = await uploadPhoto(userId, photoFile)

    const row = {
      auth_user_id: userId,
      name: form.name.trim(),
      position: form.position.trim(),
      department: form.department.trim(),
      email: form.email.trim(),
      photo_url: photoUrl,
      bio: form.bio.trim() || null,
      socials: Object.fromEntries(
        Object.entries(form.socials).filter(([, v]) => v && v.trim()),
      ),
      is_visible: isPublic({ ...form, photo_url: photoUrl }),
    }

    if (existing) {
      const { error } = await supabase.from('faculty').update(row).eq('id', existing.id)
      if (error) return { ok: false, message: error.message }
    } else {
      const { error } = await supabase.from('faculty').insert(row)
      if (error) return { ok: false, message: error.message }
    }
    logActivity(existing ? 'faculty.profile_update' : 'faculty.profile_create', 'faculty', existing?.id ?? userId, {
      summary: `${existing ? 'Updated' : 'Created'} own faculty profile (${row.name})${row.is_visible ? ' — public' : ' — not yet public'}`,
      name: row.name,
      is_visible: row.is_visible,
    })
    return { ok: true, isPublic: row.is_visible }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Could not save your profile.' }
  }
}

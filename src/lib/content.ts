import { LEGACY_PROGRAM_OPTIONS } from '../data/programs'
import { supabase } from './supabase'
import {
  DEFAULT_SETTINGS,
  type Announcement,
  type Faculty,
  type Program,
  type SiteSettings,
} from './types'

// Live reads from Supabase, with a safe fallback when Supabase is not
// configured yet or a query fails. The fallback never invents people:
// faculty has no fallback rows, only an empty list.

export const FALLBACK_PROGRAMS: Program[] = LEGACY_PROGRAM_OPTIONS.map(
  ([code, label], i) => {
    const title = label.replace(/^[A-Z]+ - /, '')
    const level =
      code === 'MEM' || code === 'MPA'
        ? 'Graduate'
        : code === 'DIT' || code === 'DOMT'
          ? 'Diploma'
          : 'Undergraduate'
    return {
      id: `legacy-${code}`,
      code,
      title,
      level,
      display_order: i + 1,
      is_published: true,
    }
  },
)

export const FALLBACK_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'sample-1',
    title: 'Welcome to the new PUP Unisan website',
    content:
      'This is the new home of the Polytechnic University of the Philippines – Unisan Campus online. Browse our programs, meet our faculty, and send us a request — no account needed.',
    is_published: true,
    published_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  },
  {
    id: 'sample-2',
    title: 'Admissions inquiries are open',
    content:
      'You can now ask about Admission, Enrollment, or anything General through the Admissions and Contact pages. Give your full name and email, and we will email you the status of your request.',
    is_published: true,
    published_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  },
]

export async function fetchPrograms(): Promise<{ data: Program[]; live: boolean }> {
  if (!supabase) return { data: FALLBACK_PROGRAMS, live: false }
  const { data, error } = await supabase
    .from('programs')
    .select('id, code, title, description, display_order, is_published, published_at')
    .eq('is_published', true)
    .order('display_order', { ascending: true })
  if (error || !data) return { data: FALLBACK_PROGRAMS, live: false }
  return { data: data as Program[], live: true }
}

export async function fetchAnnouncements(): Promise<{ data: Announcement[]; live: boolean }> {
  if (!supabase) return { data: FALLBACK_ANNOUNCEMENTS, live: false }
  const { data, error } = await supabase
    .from('announcements')
    .select('id, title, content, is_published, published_at, created_at')
    .eq('is_published', true)
    .order('published_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
  if (error || !data) return { data: FALLBACK_ANNOUNCEMENTS, live: false }
  return { data: data as Announcement[], live: true }
}

export async function fetchFaculty(): Promise<{ data: Faculty[]; live: boolean }> {
  if (!supabase) return { data: [], live: false }
  const { data, error } = await supabase
    .from('faculty')
    .select('id, name, position, department, email, photo_url, bio, socials, display_order, is_visible')
    .eq('is_visible', true)
    .order('display_order', { ascending: true })
    .order('name', { ascending: true })
  if (error || !data) return { data: [], live: false }
  return { data: data as Faculty[], live: true }
}

export async function fetchSettings(): Promise<SiteSettings> {
  if (!supabase) return DEFAULT_SETTINGS
  const { data, error } = await supabase
    .from('site_settings')
    .select('logo_url, banner_url, primary_color, accent_color, heading_font, body_font, site_name, motto')
    .eq('id', 1)
    .maybeSingle()
  if (error || !data) return DEFAULT_SETTINGS
  return { ...DEFAULT_SETTINGS, ...(data as Partial<SiteSettings>) }
}

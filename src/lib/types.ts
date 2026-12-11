// Shared types for the rebuild. Step 1 only needs the public content
// types; auth / articles / comments / reactions / settings grow in later steps.
export type Program = {
  id: string
  code: string
  title: string
  description?: string | null
  level?: string | null
  display_order?: number | null
  is_published: boolean
  published_at?: string | null
}

export type Announcement = {
  id: string
  title: string
  content: string
  is_published: boolean
  published_at?: string | null
  created_at: string
}

export type Faculty = {
  id: string
  auth_user_id?: string | null
  name: string
  position: string
  department: string
  email: string
  photo_url?: string | null
  bio?: string | null
  socials?: Record<string, string>
  display_order?: number | null
  is_visible: boolean
}

export type Article = {
  id: string
  author_id: string
  title: string
  body: string
  category?: string | null
  cover_image_url?: string | null
  is_published: boolean
  published_at?: string | null
  created_at: string
  updated_at: string
  author_name?: string | null
  author_position?: string | null
  author_department?: string | null
  author_photo_url?: string | null
  author_faculty_id?: string | null
}

export type InquiryStatus = 'new' | 'in_progress' | 'replied' | 'closed' | 'duplicate' | 'spam'

export type Inquiry = {
  id: string
  full_name: string
  email: string
  category: 'Admission' | 'Enrollment' | 'General'
  subject?: string | null
  message: string
  phone?: string | null
  program_of_interest?: string | null
  preferred_contact?: string | null
  status: InquiryStatus
  response?: string | null
  created_at: string
}

export type StaffProfile = {
  id: string
  email: string
  role: 'admin' | 'lead_manager' | 'manager' | 'faculty'
  display_name?: string | null
  must_onboard: boolean
  created_at: string
}

export type Comment = {
  id: string
  target_type: 'article' | 'announcement'
  target_id: string
  full_name: string
  email: string
  body: string
  status: 'visible' | 'hidden'
  report_count: number
  created_at: string
}

export type ReactionType = 'like' | 'love' | 'care' | 'haha' | 'wow' | 'sad' | 'angry'

export type ReactionCount = { reaction_type: ReactionType; count: number }

export type SiteSettings = {
  logo_url?: string | null
  banner_url?: string | null
  primary_color: string
  accent_color: string
  heading_font: string
  body_font: string
  site_name: string
  motto: string
}

export const DEFAULT_SETTINGS: SiteSettings = {
  primary_color: '#6e1124',
  accent_color: '#c99a1b',
  heading_font: 'Georgia, "Times New Roman", serif',
  body_font: 'system-ui, sans-serif',
  site_name: 'Polytechnic University of the Philippines',
  motto: 'Tanglaw ng Bayan',
}

export type MediaAsset = {
  id: string
  kind: 'logo' | 'banner'
  url: string
  storage_path: string
  uploaded_by?: string | null
  created_at: string
}

export type ActivityLog = {
  id: string
  actor_id?: string | null
  actor_email?: string | null
  actor_role?: string | null
  action: string
  target_type: string
  target_id?: string | null
  detail: Record<string, unknown>
  created_at: string
}

export type LogBackup = {
  id: string
  created_at: string
  row_count: number
  oldest_at?: string | null
  newest_at?: string | null
  note?: string | null
}

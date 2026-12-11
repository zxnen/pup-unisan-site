import { logActivity } from './activity'
import { supabase } from './supabase'
import type { Comment } from './types'

export const COMMENT_MAX = 1000
export const COMMENTS_PER_HOUR = 5
export const REPORTS_TO_HIDE = 3

export const REPORT_REASONS = [
  'Spam',
  'Harassment or hate speech',
  'False information',
  'Inappropriate content',
  'Other',
] as const

export type TargetType = 'article' | 'announcement'

export async function fetchVisibleComments(
  targetType: TargetType,
  targetId: string,
): Promise<Comment[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('comments')
    .select('id, target_type, target_id, full_name, email, body, status, report_count, created_at')
    .eq('target_type', targetType)
    .eq('target_id', targetId)
    .eq('status', 'visible')
    .order('created_at', { ascending: true })
  if (error || !data) return []
  return data as Comment[]
}

/** All comments on a target, including hidden ones (moderation only). */
export async function fetchAllComments(
  targetType: TargetType,
  targetId: string,
): Promise<Comment[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('comments')
    .select('id, target_type, target_id, full_name, email, body, status, report_count, created_at')
    .eq('target_type', targetType)
    .eq('target_id', targetId)
    .order('created_at', { ascending: false })
  if (error || !data) return []
  return data as Comment[]
}

/** All comments across articles and announcements, newest first
 *  (moderation page — admin and authors only, via the app). */
export async function fetchAllCommentsForModeration(): Promise<Comment[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('comments')
    .select('id, target_type, target_id, full_name, email, body, status, report_count, created_at')
    .order('created_at', { ascending: false })
    .limit(100)
  if (error || !data) return []
  return data as Comment[]
}

export type SubmitCommentResult = { ok: true } | { ok: false; message: string }

export async function submitComment(
  targetType: TargetType,
  targetId: string,
  fullName: string,
  email: string,
  body: string,
  turnstileToken?: string,
  website = '',
): Promise<SubmitCommentResult> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const cleanEmail = email.trim().toLowerCase()
  const cleanBody = body.trim()
  if (cleanBody.length > COMMENT_MAX) {
    return { ok: false, message: `Comments are limited to ${COMMENT_MAX} characters.` }
  }
  // Step 10: try the submit-comment Edge Function first — it verifies
  // Turnstile and enforces the limits server-side. If it is not
  // deployed yet, fall back to the direct insert below (same limits,
  // client-side). A 400/409/429 means the function answered — surface
  // it, never fall back and risk a second insert.
  try {
    const { data, error } = await supabase.functions.invoke('submit-comment', {
      body: {
        target_type: targetType,
        target_id: targetId,
        full_name: fullName.trim(),
        email: cleanEmail,
        body: cleanBody,
        turnstile_token: turnstileToken ?? '',
        website,
      },
    })
    if (!error && (data as { ok?: boolean } | null)?.ok) return { ok: true }
    const status = (error as { context?: { status?: number } } | null)?.context?.status
    if (status === 400 || status === 409 || status === 429) {
      let message = 'Could not post your comment. Please try again.'
      try {
        const ctx = (error as { context?: Response }).context
        const parsed = ctx ? await ctx.clone().json() : null
        if (parsed && typeof parsed.error === 'string') message = parsed.error
      } catch {
        // keep the generic message
      }
      return { ok: false, message }
    }
  } catch {
    // Edge Function unreachable — fall through to direct insert.
  }
  try {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    // Rate limit: 5 per hour per target per email.
    const { count, error: countError } = await supabase
      .from('comments')
      .select('id', { count: 'exact', head: true })
      .eq('target_type', targetType)
      .eq('target_id', targetId)
      .eq('email', cleanEmail)
      .gte('created_at', oneHourAgo)
    if (countError) return { ok: false, message: countError.message }
    if ((count ?? 0) >= COMMENTS_PER_HOUR) {
      return {
        ok: false,
        message: "You've reached the limit for this post — 5 comments per hour. Try again later.",
      }
    }
    // Duplicate: same email + same item + same text within the hour.
    const { data: dup } = await supabase
      .from('comments')
      .select('id')
      .eq('target_type', targetType)
      .eq('target_id', targetId)
      .eq('email', cleanEmail)
      .eq('body', cleanBody)
      .gte('created_at', oneHourAgo)
      .limit(1)
    if (dup && dup.length > 0) {
      return { ok: false, message: 'This comment was already posted — it looks like a duplicate.' }
    }
    const { error } = await supabase.from('comments').insert({
      target_type: targetType,
      target_id: targetId,
      full_name: fullName.trim(),
      email: cleanEmail,
      body: cleanBody,
      status: 'visible',
    })
    return error ? { ok: false, message: error.message } : { ok: true }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Could not post your comment.' }
  }
}

export type ReportResult = { ok: true } | { ok: false; message: string }

export async function reportComment(
  commentId: string,
  identifier: string,
  reason: string,
): Promise<ReportResult> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { error } = await supabase.from('comment_reports').insert({
    comment_id: commentId,
    identifier,
    reason,
  })
  if (error) {
    // Unique violation (23505) = this identifier already reported it.
    if ((error as { code?: string }).code === '23505') {
      return { ok: false, message: 'You already reported this comment.' }
    }
    return { ok: false, message: error.message }
  }
  return { ok: true }
}

export async function setCommentStatus(
  commentId: string,
  status: 'visible' | 'hidden',
): Promise<{ ok: boolean; message?: string }> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { error } = await supabase.from('comments').update({ status }).eq('id', commentId)
  if (error) return { ok: false, message: error.message }
  logActivity(status === 'hidden' ? 'comment.hide' : 'comment.restore', 'comment', commentId, {
    summary: `${status === 'hidden' ? 'Hid' : 'Restored'} a comment`,
    status,
  })
  return { ok: true }
}

export async function deleteComment(commentId: string): Promise<{ ok: boolean; message?: string }> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { error } = await supabase.from('comments').delete().eq('id', commentId)
  if (error) return { ok: false, message: error.message }
  logActivity('comment.delete', 'comment', commentId, { summary: 'Deleted a comment' })
  return { ok: true }
}

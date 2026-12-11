import { supabase } from './supabase'
import { getDeviceId } from './cookies'
import type { ReactionCount, ReactionType } from './types'

export const REACTION_TYPES: { type: ReactionType; label: string; emoji: string }[] = [
  { type: 'like', label: 'Like', emoji: '👍' },
  { type: 'love', label: 'Love', emoji: '❤️' },
  { type: 'care', label: 'Care', emoji: '🥰' },
  { type: 'haha', label: 'Haha', emoji: '😆' },
  { type: 'wow', label: 'Wow', emoji: '😮' },
  { type: 'sad', label: 'Sad', emoji: '😢' },
  { type: 'angry', label: 'Angry', emoji: '😡' },
]

export type TargetType = 'article' | 'comment' | 'announcement'

/** Identifier for this visitor: their account when logged in, otherwise
 *  their device id (only after cookie consent — null means no consent). */
export function getIdentifier(userId: string | null): string | null {
  if (userId) return `user:${userId}`
  const device = getDeviceId()
  return device ? `device:${device}` : null
}

export async function fetchReactionCounts(
  targetType: TargetType,
  targetId: string,
): Promise<{ counts: ReactionCount[]; mine: ReactionType | null }> {
  if (!supabase) return { counts: [], mine: null }
  const { data } = await supabase
    .from('reactions')
    .select('reaction_type, identifier')
    .eq('target_type', targetType)
    .eq('target_id', targetId)
  const rows = (data ?? []) as { reaction_type: ReactionType; identifier: string }[]
  const byType = new Map<ReactionType, number>()
  for (const r of rows) byType.set(r.reaction_type, (byType.get(r.reaction_type) ?? 0) + 1)
  return { counts: [...byType.entries()].map(([reaction_type, count]) => ({ reaction_type, count })), mine: null }
}

export async function fetchMyReaction(
  targetType: TargetType,
  targetId: string,
  identifier: string,
): Promise<ReactionType | null> {
  if (!supabase) return null
  const { data } = await supabase
    .from('reactions')
    .select('reaction_type')
    .eq('target_type', targetType)
    .eq('target_id', targetId)
    .eq('identifier', identifier)
    .maybeSingle()
  return (data as { reaction_type: ReactionType } | null)?.reaction_type ?? null
}

/** Set (or change) my reaction; tapping the same one again removes it. */
export async function toggleReaction(
  targetType: TargetType,
  targetId: string,
  identifier: string,
  type: ReactionType,
  current: ReactionType | null,
): Promise<{ ok: boolean; message?: string }> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  try {
    if (current === type) {
      const { error } = await supabase
        .from('reactions')
        .delete()
        .eq('target_type', targetType)
        .eq('target_id', targetId)
        .eq('identifier', identifier)
      return error ? { ok: false, message: error.message } : { ok: true }
    }
    const { error } = await supabase.from('reactions').upsert(
      { target_type: targetType, target_id: targetId, reaction_type: type, identifier },
      { onConflict: 'target_type,target_id,identifier' },
    )
    return error ? { ok: false, message: error.message } : { ok: true }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Could not save your reaction.' }
  }
}

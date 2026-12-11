import { supabase } from './supabase'

/** Activity log (Step 10b). Fire-and-forget: a logging failure must
 *  never break the action being logged, so every error here is only a
 *  console warning. Rows land in public.activity_logs (migration 008);
 *  RLS allows an authenticated user to insert only their own actor row
 *  and only the admin can read the log back. */

export type ActivityDetail = {
  /** Human-readable one-liner shown in the Log review list. */
  summary?: string
  [key: string]: unknown
}

export function logActivity(
  action: string,
  entity: string,
  entityId?: string | null,
  detail?: ActivityDetail,
): void {
  if (!supabase) return
  const client = supabase
  void (async () => {
    try {
      const { data } = await client.auth.getSession()
      const user = data.session?.user
      if (!user) return // public actions are not logged from the browser
      const { data: profile } = await client
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle()
      const { error } = await client.from('activity_logs').insert({
        actor_id: user.id,
        actor_email: user.email ?? null,
        actor_role: (profile as { role?: string } | null)?.role ?? null,
        action,
        target_type: entity,
        target_id: entityId ?? null,
        detail: detail ?? {},
      })
      if (error) console.warn('activity log insert failed', error.message)
    } catch (e) {
      console.warn('activity log failed', e)
    }
  })()
}

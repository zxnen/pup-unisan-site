import { supabase } from './supabase'
import type { ActivityLog, LogBackup } from './types'

/** Log review data access (Step 10b). The live panel shows the last
 *  30 days only; older rows are moved to activity_logs_archive by
 *  backup_old_activity_logs() (migration 008) — manually from this
 *  page, or nightly if pg_cron is enabled. */

export const LOG_WINDOW_DAYS = 30

export async function fetchRecentLogs(): Promise<ActivityLog[]> {
  if (!supabase) return []
  const since = new Date(Date.now() - LOG_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const { data, error } = await supabase
    .from('activity_logs')
    .select('id, actor_id, actor_email, actor_role, action, target_type, target_id, detail, created_at')
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(1000)
  if (error || !data) return []
  return data as ActivityLog[]
}

export async function fetchLogBackups(): Promise<LogBackup[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('log_backups')
    .select('id, created_at, row_count, oldest_at, newest_at, note')
    .order('created_at', { ascending: false })
    .limit(50)
  if (error || !data) return []
  return data as LogBackup[]
}

export async function backupOldLogs(): Promise<
  { ok: true; archived: number } | { ok: false; message: string }
> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { data, error } = await supabase.rpc('backup_old_activity_logs')
  if (error) return { ok: false, message: error.message }
  const archived = Number((data as { archived?: number } | null)?.archived ?? 0)
  return { ok: true, archived }
}

function csvCell(value: unknown): string {
  const s = value == null ? '' : typeof value === 'string' ? value : JSON.stringify(value)
  return `"${s.replace(/"/g, '""')}"`
}

export function logsToCsv(logs: ActivityLog[]): string {
  const header = 'created_at,actor_email,actor_role,action,target_type,target_id,summary,detail'
  const rows = logs.map((l) =>
    [
      l.created_at,
      l.actor_email ?? '',
      l.actor_role ?? '',
      l.action,
      l.target_type,
      l.target_id ?? '',
      typeof l.detail?.summary === 'string' ? l.detail.summary : '',
      l.detail ?? {},
    ]
      .map(csvCell)
      .join(','),
  )
  return [header, ...rows].join('\n')
}

export function downloadText(filename: string, text: string, type: string): void {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

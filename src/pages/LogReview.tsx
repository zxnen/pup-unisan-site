import { useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import {
  LOG_WINDOW_DAYS,
  backupOldLogs,
  downloadText,
  fetchLogBackups,
  fetchRecentLogs,
  logsToCsv,
} from '../lib/logs'
import type { ActivityLog, LogBackup } from '../lib/types'

const inputClass = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black'

function summaryOf(log: ActivityLog): string {
  return typeof log.detail?.summary === 'string' ? log.detail.summary : log.action
}

/** /dashboard/logs — admin only (Step 10b). Last 30 days, filterable by
 *  date range, actor, and action type, with free-text search, expandable
 *  detail, CSV/JSON export of the filtered view, and the manual
 *  backup-and-archive button plus past-backups list. */
export default function LogReview() {
  const { user, profile, loading } = useAuth()
  const [logs, setLogs] = useState<ActivityLog[]>([])
  const [backups, setBackups] = useState<LogBackup[]>([])
  const [loaded, setLoaded] = useState(false)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [actor, setActor] = useState('all')
  const [action, setAction] = useState('all')
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)

  async function reload() {
    const [recent, past] = await Promise.all([fetchRecentLogs(), fetchLogBackups()])
    setLogs(recent)
    setBackups(past)
  }

  useEffect(() => {
    if (!user) return
    reload().then(() => setLoaded(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const actors = useMemo(
    () => [...new Set(logs.map((l) => l.actor_email).filter(Boolean) as string[])].sort(),
    [logs],
  )
  const actions = useMemo(() => [...new Set(logs.map((l) => l.action))].sort(), [logs])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return logs.filter((l) => {
      const day = l.created_at.slice(0, 10)
      if (from && day < from) return false
      if (to && day > to) return false
      if (actor !== 'all' && l.actor_email !== actor) return false
      if (action !== 'all' && l.action !== action) return false
      if (q) {
        const haystack = [
          l.actor_email ?? '',
          l.actor_role ?? '',
          l.action,
          l.target_type,
          l.target_id ?? '',
          summaryOf(l),
          JSON.stringify(l.detail ?? {}),
        ]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [logs, from, to, actor, action, search])

  if (loading || !loaded) return <p className="text-black">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.role !== 'admin') {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">Log review</h1>
        <p className="text-black">Only the admin can view the activity log.</p>
      </div>
    )
  }

  async function onBackup() {
    const ok = window.confirm(
      `Back up and archive log entries older than ${LOG_WINDOW_DAYS} days? They move to the archive table and a backup record is kept below. Nothing is deleted without being archived first.`,
    )
    if (!ok) return
    setBusy(true)
    const result = await backupOldLogs()
    setBusy(false)
    if (!result.ok) {
      setNotice(result.message)
      return
    }
    setNotice(
      result.archived === 0
        ? 'No entries older than 30 days — nothing to archive. The backup run was recorded below.'
        : `Archived ${result.archived} older ${result.archived === 1 ? 'entry' : 'entries'}.`,
    )
    await reload()
  }

  const stamp = new Date().toISOString().slice(0, 10)

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl">Log review</h1>
      <p className="text-black">
        Who changed what, when — last {LOG_WINDOW_DAYS} days only. Older entries are backed up
        to the archive before they leave this list (nightly if pg_cron is enabled, or with the
        button below).
      </p>
      {notice ? <p className="mt-3 text-sm text-black">{notice}</p> : null}

      <section className="mt-4 rounded-xl border border-gray-300 bg-white/65 p-4">
        <h2 className="text-xl">Filter</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="log-from" className="block font-semibold text-black">
              From date
            </label>
            <input id="log-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="log-to" className="block font-semibold text-black">
              To date
            </label>
            <input id="log-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="log-actor" className="block font-semibold text-black">
              Actor
            </label>
            <select id="log-actor" value={actor} onChange={(e) => setActor(e.target.value)} className={inputClass}>
              <option value="all">Everyone</option>
              {actors.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="log-action" className="block font-semibold text-black">
              Action type
            </label>
            <select id="log-action" value={action} onChange={(e) => setAction(e.target.value)} className={inputClass}>
              <option value="all">All actions</option>
              {actions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>
        <label htmlFor="log-search" className="mt-3 block font-semibold text-black">
          Search
        </label>
        <input
          id="log-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search actor, action, or detail…"
          className={inputClass}
        />
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => downloadText(`activity-logs-${stamp}.csv`, logsToCsv(filtered), 'text/csv')}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 font-semibold text-black"
          >
            Export CSV ({filtered.length})
          </button>
          <button
            type="button"
            onClick={() =>
              downloadText(
                `activity-logs-${stamp}.json`,
                JSON.stringify(filtered, null, 2),
                'application/json',
              )
            }
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 font-semibold text-black"
          >
            Export JSON ({filtered.length})
          </button>
        </div>
      </section>

      <section className="mt-4">
        <h2 className="text-xl">
          Entries ({filtered.length} of {logs.length})
        </h2>
        {filtered.length === 0 ? (
          <p className="mt-2 text-black">
            No log entries match. New admin/manager/faculty actions are recorded here as they
            happen.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {filtered.map((log) => (
              <li key={log.id} className="rounded-xl border border-gray-300 bg-white/65 p-4">
                <p className="font-semibold text-black">{summaryOf(log)}</p>
                <p className="text-sm text-black/70">
                  {new Date(log.created_at).toLocaleString('en-PH')} ·{' '}
                  {log.actor_email ?? 'unknown actor'}
                  {log.actor_role ? ` (${log.actor_role})` : ''} · {log.action} ·{' '}
                  {log.target_type}
                  {log.target_id ? ` · ${log.target_id}` : ''}
                </p>
                <button
                  type="button"
                  onClick={() => setExpanded(expanded === log.id ? null : log.id)}
                  className="mt-2 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-semibold text-black"
                  aria-expanded={expanded === log.id}
                >
                  {expanded === log.id ? 'Hide detail' : 'Show detail'}
                </button>
                {expanded === log.id ? (
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-white p-3 text-sm text-black">
                    {JSON.stringify(log.detail ?? {}, null, 2)}
                  </pre>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6 rounded-xl border border-gray-300 bg-white/65 p-4">
        <h2 className="text-xl">Backups</h2>
        <p className="text-black">
          Entries older than {LOG_WINDOW_DAYS} days move to the archive table; each run is
          recorded here. Backups are kept until you delete them in Supabase.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onBackup()}
          className="mt-3 rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white disabled:opacity-50"
        >
          Back up &amp; archive older than {LOG_WINDOW_DAYS} days
        </button>
        {backups.length === 0 ? (
          <p className="mt-3 text-sm text-black/70">No backups recorded yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {backups.map((b) => (
              <li key={b.id} className="rounded-lg bg-white p-3 text-black">
                <strong>{new Date(b.created_at).toLocaleString('en-PH')}</strong> —{' '}
                {b.row_count} {b.row_count === 1 ? 'entry' : 'entries'} archived
                {b.oldest_at && b.newest_at
                  ? ` (${new Date(b.oldest_at).toLocaleDateString('en-PH')} to ${new Date(b.newest_at).toLocaleDateString('en-PH')})`
                  : ''}
                {b.note ? <span className="text-black/70"> · {b.note}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

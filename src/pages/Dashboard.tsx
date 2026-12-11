import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { GOOGLE_AUTH_ENABLED, useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import type { ActivityLog, Inquiry } from '../lib/types'

/** Dashboard home — redesigned Dec 11, 2026 from a plain link list into
 *  a real dashboard: greeting header, live stat cards, a quick-actions
 *  card grid, and recent inquiries / activity panels. Routes and
 *  role permissions are unchanged from the list version. */

type Section = { to: string; title: string; desc: string; icon: ReactNode }

const iconProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  className: 'h-6 w-6',
  'aria-hidden': true,
} as const

const Icons = {
  profile: (
    <svg {...iconProps}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" /></svg>
  ),
  article: (
    <svg {...iconProps}><path d="M6 2h9l5 5v15H6z" /><path d="M14 2v6h6M9 13h6M9 17h6" /></svg>
  ),
  comments: (
    <svg {...iconProps}><path d="M21 12a8 8 0 0 1-8 8H4l-1 1V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8z" /><path d="M8 11h8M8 15h5" /></svg>
  ),
  inbox: (
    <svg {...iconProps}><path d="M3 13h5l2 3h4l2-3h5" /><path d="M5 5h14l2 8v6H3v-6z" /></svg>
  ),
  megaphone: (
    <svg {...iconProps}><path d="m3 11 14-6v14L3 13z" /><path d="M7 13v6a2 2 0 0 0 4 0v-5" /></svg>
  ),
  account: (
    <svg {...iconProps}><circle cx="12" cy="12" r="3.2" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5 5l2.1 2.1M16.9 16.9 19 19M19 5l-2.1 2.1M7.1 16.9 5 19" /></svg>
  ),
  users: (
    <svg {...iconProps}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-5.5 6.5-5.5s6.5 1.9 6.5 5.5M16 5.2a3.5 3.5 0 0 1 0 6.3M18.5 14.9c2 .8 3 2.4 3 5.1" /></svg>
  ),
  faculty: (
    <svg {...iconProps}><path d="m12 4 10 5-10 5L2 9z" /><path d="M6 11.5V17c0 1.7 2.7 3 6 3s6-1.3 6-3v-5.5M22 9v6" /></svg>
  ),
  programs: (
    <svg {...iconProps}><path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 19a2 2 0 0 0 2 2h13" /></svg>
  ),
  palette: (
    <svg {...iconProps}><circle cx="12" cy="12" r="9.5" /><circle cx="8" cy="9" r="1.3" fill="currentColor" stroke="none" /><circle cx="15.5" cy="8" r="1.3" fill="currentColor" stroke="none" /><circle cx="17" cy="14" r="1.3" fill="currentColor" stroke="none" /><path d="M12 21.5c5 0 9.5-4.3 9.5-9.5" /></svg>
  ),
  logs: (
    <svg {...iconProps}><path d="M4 5h16M4 12h16M4 19h10" /><circle cx="19" cy="19" r="2.4" /></svg>
  ),
  flag: (
    <svg {...iconProps}><path d="M5 21V4" /><path d="M5 4h13l-2.5 4L18 12H5" /></svg>
  ),
}

type Stats = {
  faculty: number | null
  articles: number | null
  announcements: number | null
  programs: number | null
  newInquiries: number | null
  reportedComments: number | null
}

type CountQuery = ReturnType<
  ReturnType<NonNullable<typeof supabase>['from']>['select']
>

async function countRows(
  table: string,
  filter?: (q: CountQuery) => CountQuery,
): Promise<number | null> {
  if (!supabase) return null
  let query: CountQuery = supabase
    .from(table)
    .select('id', { count: 'exact', head: true })
  if (filter) query = filter(query)
  const { count, error } = await query
  return error ? null : (count ?? 0)
}

function timeAgo(iso: string): string {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return days === 1 ? '1d ago' : `${days}d ago`
}

const statusChip: Record<string, string> = {
  new: 'bg-[#c99a1b]/25 text-[#6e1124]',
  in_progress: 'bg-blue-100 text-blue-900',
  replied: 'bg-green-100 text-green-900',
  closed: 'bg-gray-200 text-gray-700',
  duplicate: 'bg-gray-200 text-gray-700',
  spam: 'bg-red-100 text-red-900',
}

export default function Dashboard() {
  const { user, profile, signOut } = useAuth()
  const role = profile?.role ?? 'faculty'
  const isAdmin = role === 'admin'
  const isManager = role === 'lead_manager' || role === 'manager' || isAdmin
  const roleLabel = role.replace('_', ' ')

  const [stats, setStats] = useState<Stats | null>(null)
  const [inquiries, setInquiries] = useState<Inquiry[] | null>(null)
  const [activity, setActivity] = useState<ActivityLog[] | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const [faculty, articles, announcements, programs, newInquiries, reported] =
        await Promise.all([
          countRows('faculty', (q) => q.eq('is_visible', true)),
          countRows('articles', (q) => q.eq('is_published', true)),
          countRows('announcements', (q) => q.eq('is_published', true)),
          countRows('programs', (q) => q.eq('is_published', true)),
          isManager ? countRows('inquiries', (q) => q.eq('status', 'new')) : Promise.resolve(null),
          countRows('comments', (q) => q.gt('report_count', 0).eq('status', 'visible')),
        ])
      if (!cancelled) {
        setStats({
          faculty,
          articles,
          announcements,
          programs,
          newInquiries,
          reportedComments: reported,
        })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [isManager])

  useEffect(() => {
    if (!supabase || !isManager) return
    let cancelled = false
    void supabase
      .from('inquiries')
      .select('id, full_name, email, category, subject, message, status, created_at')
      .order('created_at', { ascending: false })
      .limit(5)
      .then(({ data, error }) => {
        if (!cancelled) setInquiries(error || !data ? [] : (data as Inquiry[]))
      })
    return () => {
      cancelled = true
    }
  }, [isManager])

  useEffect(() => {
    if (!supabase || !isAdmin) return
    let cancelled = false
    void supabase
      .from('activity_logs')
      .select('id, actor_email, actor_role, action, target_type, detail, created_at')
      .order('created_at', { ascending: false })
      .limit(6)
      .then(({ data, error }) => {
        if (!cancelled) setActivity(error || !data ? [] : (data as ActivityLog[]))
      })
    return () => {
      cancelled = true
    }
  }, [isAdmin])

  const sections: Section[] = [
    // My profile / My articles are faculty pages — hidden from admin
    // (Ian, Dec 11). Non-admin roles keep them, unchanged.
    ...(!isAdmin
      ? [
          { to: '/dashboard/profile', title: 'My profile', desc: 'Edit the public profile shown on the Faculty page.', icon: Icons.profile },
          { to: '/dashboard/articles', title: 'My articles', desc: 'Write, edit, publish, and unpublish your articles.', icon: Icons.article },
        ]
      : []),
    { to: '/dashboard/comments', title: 'Moderate comments', desc: 'Hide, restore, or delete comments on articles and announcements.', icon: Icons.comments },
    ...(isManager
      ? [
          { to: '/dashboard/inquiries', title: 'Requests', desc: 'Admission, Enrollment, and General requests from the public.', icon: Icons.inbox },
          { to: '/dashboard/announcements', title: 'Announcements', desc: 'Post and edit announcements.', icon: Icons.megaphone },
        ]
      : []),
    {
      to: '/dashboard/account',
      title: 'My account',
      desc: GOOGLE_AUTH_ENABLED
        ? 'Your account and Google link. Password resets are triggered by the admin.'
        : 'Your account. Password resets are triggered by the admin.',
      icon: Icons.account,
    },
  ]
  const adminSections: Section[] = [
    { to: '/dashboard/accounts', title: 'Manage accounts', desc: 'Create and manage faculty, manager, and admin accounts.', icon: Icons.users },
    { to: '/dashboard/faculty', title: 'Manage faculty', desc: 'Faculty accounts and public faculty list.', icon: Icons.faculty },
    { to: '/dashboard/programs', title: 'Manage programs', desc: 'Add and edit the programs shown on the Programs page.', icon: Icons.programs },
    { to: '/dashboard/all-articles', title: 'All articles', desc: 'Publish or unpublish any faculty article.', icon: Icons.article },
    { to: '/dashboard/settings', title: 'Site appearance', desc: 'Logo, banner, colors, and fonts.', icon: Icons.palette },
    { to: '/dashboard/logs', title: 'Log review', desc: 'Activity on the site, last 30 days.', icon: Icons.logs },
  ]

  const statCards: { label: string; value: number | null; to: string; icon: ReactNode; accent?: boolean }[] = [
    { label: 'Faculty shown publicly', value: stats?.faculty ?? null, to: '/faculty', icon: Icons.faculty },
    { label: 'Published articles', value: stats?.articles ?? null, to: '/articles', icon: Icons.article },
    { label: 'Announcements', value: stats?.announcements ?? null, to: '/announcements', icon: Icons.megaphone },
    { label: 'Programs', value: stats?.programs ?? null, to: '/programs', icon: Icons.programs },
    ...(isManager
      ? [{ label: 'New requests', value: stats?.newInquiries ?? null, to: '/dashboard/inquiries', icon: Icons.inbox, accent: (stats?.newInquiries ?? 0) > 0 }]
      : []),
    {
      label: 'Reported comments',
      value: stats?.reportedComments ?? null,
      to: '/dashboard/comments',
      icon: Icons.flag,
      accent: (stats?.reportedComments ?? 0) > 0,
    },
  ]

  const cardClass =
    'group rounded-2xl border border-gray-300/80 bg-white/70 p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#c99a1b] hover:shadow-md'

  return (
    <div className="mx-auto max-w-6xl">
      {/* Header */}
      <div className="overflow-hidden rounded-2xl bg-gradient-to-r from-[#6e1124] to-[#861a30] p-6 text-white shadow-md sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-widest text-[#ecd078]">Dashboard</p>
        <h1 className="mt-1 text-3xl text-white sm:text-4xl">
          Welcome, {profile?.display_name ?? user?.email ?? ''}
        </h1>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-white/90">
          <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold capitalize">
            {roleLabel}
          </span>
          {user?.email ? <span className="text-sm">{user.email}</span> : null}
        </p>
      </div>

      {/* Stat cards */}
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {statCards.map((card) => (
          <Link key={card.label} to={card.to} className={cardClass}>
            <span className={`inline-flex rounded-xl p-2 ${card.accent ? 'bg-[#c99a1b]/25 text-[#6e1124]' : 'bg-[#6e1124]/10 text-[#6e1124]'}`}>
              {card.icon}
            </span>
            <span className="mt-3 block text-3xl font-bold text-[#6e1124]">
              {stats === null ? (
                <span className="inline-block h-8 w-12 animate-pulse rounded bg-gray-300/70 align-middle" aria-label="Loading" />
              ) : card.value === null ? (
                '—'
              ) : (
                card.value
              )}
            </span>
            <span className="mt-1 block text-sm font-medium text-black">{card.label}</span>
          </Link>
        ))}
      </div>

      {/* Recent panels */}
      {isManager || isAdmin ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {isManager ? (
            <section className="rounded-2xl border border-gray-300/80 bg-white/70 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-xl">Recent requests</h2>
                <Link to="/dashboard/inquiries" className="text-sm font-semibold text-[#6e1124] underline">
                  View all
                </Link>
              </div>
              {inquiries === null ? (
                <div className="mt-4 space-y-3" aria-label="Loading recent requests">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-10 animate-pulse rounded-lg bg-gray-300/60" />
                  ))}
                </div>
              ) : inquiries.length === 0 ? (
                <p className="mt-4 text-black">No requests yet. New Admission, Enrollment, and General requests will appear here.</p>
              ) : (
                <ul className="mt-3 divide-y divide-gray-300/60">
                  {inquiries.map((inq) => (
                    <li key={inq.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-black">{inq.full_name}</p>
                        <p className="truncate text-sm text-black">
                          {inq.category}
                          {inq.subject ? ` · ${inq.subject}` : ''} · {timeAgo(inq.created_at)}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold capitalize ${statusChip[inq.status] ?? 'bg-gray-200 text-gray-700'}`}>
                        {inq.status.replace('_', ' ')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}

          {isAdmin ? (
            <section className="rounded-2xl border border-gray-300/80 bg-white/70 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-xl">Recent activity</h2>
                <Link to="/dashboard/logs" className="text-sm font-semibold text-[#6e1124] underline">
                  Log review
                </Link>
              </div>
              {activity === null ? (
                <div className="mt-4 space-y-3" aria-label="Loading recent activity">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-10 animate-pulse rounded-lg bg-gray-300/60" />
                  ))}
                </div>
              ) : activity.length === 0 ? (
                <p className="mt-4 text-black">No activity logged yet. Admin and staff actions will appear here.</p>
              ) : (
                <ul className="mt-3 divide-y divide-gray-300/60">
                  {activity.map((log) => (
                    <li key={log.id} className="py-3">
                      <p className="font-semibold text-black">
                        {typeof log.detail?.summary === 'string'
                          ? log.detail.summary
                          : `${log.action} · ${log.target_type}`}
                      </p>
                      <p className="text-sm text-black">
                        {log.actor_email ?? 'system'}
                        {log.actor_role ? ` (${log.actor_role.replace('_', ' ')})` : ''} · {timeAgo(log.created_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </div>
      ) : null}

      {/* Quick actions */}
      <h2 className="mt-8 text-xl">Quick actions</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((s) => (
          <Link key={s.to} to={s.to} className={cardClass}>
            <span className="inline-flex rounded-xl bg-[#6e1124]/10 p-2 text-[#6e1124] transition group-hover:bg-[#6e1124] group-hover:text-white">
              {s.icon}
            </span>
            <span className="mt-3 block text-lg font-bold text-[#6e1124]">{s.title}</span>
            <span className="mt-1 block text-black">{s.desc}</span>
          </Link>
        ))}
      </div>

      {isAdmin ? (
        <>
          <h2 className="mt-8 text-xl">Admin</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {adminSections.map((s) => (
              <Link key={s.to} to={s.to} className={cardClass}>
                <span className="inline-flex rounded-xl bg-[#c99a1b]/20 p-2 text-[#6e1124] transition group-hover:bg-[#c99a1b] group-hover:text-white">
                  {s.icon}
                </span>
                <span className="mt-3 block text-lg font-bold text-[#6e1124]">{s.title}</span>
                <span className="mt-1 block text-black">{s.desc}</span>
              </Link>
            ))}
          </div>
        </>
      ) : null}

      <button
        type="button"
        onClick={() => void signOut()}
        className="mt-8 rounded-lg border border-gray-300 bg-white px-5 py-3 font-semibold text-black transition hover:border-[#6e1124] hover:text-[#6e1124]"
      >
        Sign out
      </button>
    </div>
  )
}

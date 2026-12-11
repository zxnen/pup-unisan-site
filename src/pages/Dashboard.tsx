import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'

/** Dashboard home — per the plan, a shell with links to the sections
 *  for your role. Change password lives on /dashboard/account, not here.
 *  Sections arrive step by step: faculty profile (Step 6), articles
 *  (Step 7), comments (Step 8), admin sections (Steps 9–10). Links to
 *  sections not built yet are shown as "coming soon" so the plan is
 *  visible instead of a bare password form. */
export default function Dashboard() {
  const { user, profile, signOut } = useAuth()
  const role = profile?.role ?? 'faculty'
  const isAdmin = role === 'admin'
  const isManager = role === 'lead_manager' || role === 'manager' || isAdmin

  const sections: { to: string; title: string; desc: string; ready: boolean }[] = [
    { to: '/dashboard/profile', title: 'My profile', desc: 'Edit the public profile shown on the Faculty page.', ready: true },
    { to: '/dashboard/articles', title: 'My articles', desc: 'Write, edit, publish, and unpublish your articles.', ready: true },
    { to: '/dashboard/comments', title: 'Moderate comments', desc: 'Hide, restore, or delete comments on articles and announcements.', ready: true },
    { to: '/dashboard/inquiries', title: 'Requests', desc: 'Admission, Enrollment, and General requests from the public.', ready: true },
    { to: '/dashboard/announcements', title: 'Announcements', desc: 'Post and edit announcements.', ready: true },
    { to: '/dashboard/account', title: 'My account', desc: 'Your account and Google link. Password resets are triggered by the admin.', ready: true },
  ]
  const adminSections: { to: string; title: string; desc: string; ready: boolean }[] = [
    { to: '/dashboard/accounts', title: 'Manage accounts', desc: 'Create and manage faculty, manager, and admin accounts.', ready: true },
    { to: '/dashboard/faculty', title: 'Manage faculty', desc: 'Faculty accounts and public faculty list.', ready: true },
    { to: '/dashboard/programs', title: 'Manage programs', desc: 'Add and edit the programs shown on the Programs page.', ready: true },
    { to: '/dashboard/all-articles', title: 'All articles', desc: 'Publish or unpublish any faculty article.', ready: true },
    { to: '/dashboard/settings', title: 'Site appearance', desc: 'Logo, banner, colors, and fonts.', ready: false },
    { to: '/dashboard/logs', title: 'Log review', desc: 'Activity on the site, last 30 days.', ready: false },
  ]

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl">Dashboard</h1>
      <p className="text-black">
        Welcome, <strong>{profile?.display_name ?? user?.email ?? ''}</strong>
        {profile ? (
          <>
            {' '}
            — role: <strong>{profile.role}</strong>
          </>
        ) : null}
      </p>

      <h2 className="mt-6 text-xl">Your sections</h2>
      <ul className="mt-3 space-y-3">
        {sections
          .filter((s) => s.to !== '/dashboard/inquiries' && s.to !== '/dashboard/announcements' ? true : isManager)
          .map((s) => (
            <li key={s.to} className="rounded-xl border border-gray-300 bg-white/65 p-4">
              {s.ready ? (
                <Link to={s.to} className="font-semibold text-[#6e1124] underline">
                  {s.title}
                </Link>
              ) : (
                <span className="font-semibold">{s.title} — coming soon</span>
              )}
              <p className="text-black">{s.desc}</p>
            </li>
          ))}
      </ul>

      {isAdmin ? (
        <>
          <h2 className="mt-6 text-xl">Admin sections</h2>
          <ul className="mt-3 space-y-3">
            {adminSections.map((s) => (
              <li key={s.to} className="rounded-xl border border-gray-300 bg-white/65 p-4">
                {s.ready ? (
                  <Link to={s.to} className="font-semibold text-[#6e1124] underline">
                    {s.title}
                  </Link>
                ) : (
                  <span className="font-semibold">{s.title} — coming soon</span>
                )}
                <p className="text-black">{s.desc}</p>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <button
        type="button"
        onClick={() => void signOut()}
        className="mt-6 rounded-lg border border-gray-300 bg-white px-5 py-3 font-semibold text-black"
      >
        Sign out
      </button>
    </div>
  )
}

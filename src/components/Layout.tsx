import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { fetchOwnFaculty } from '../lib/faculty'
import type { Faculty } from '../lib/types'
import CookieConsent from './CookieConsent'
import { RoutePageMeta } from '../lib/pageMeta'
import AppearancePicker from './AppearancePicker'
import { NAV_LINKS, SITE } from '../content/site'
import { useTheme } from '../theme/ThemeContext'

const ADMIN_LINKS = [
  { to: '/dashboard', label: 'Dashboard', end: true },
  { to: '/dashboard/accounts', label: 'Manage accounts' },
  { to: '/dashboard/faculty', label: 'Manage faculty' },
  { to: '/dashboard/programs', label: 'Manage programs' },
  { to: '/dashboard/all-articles', label: 'All articles' },
  { to: '/dashboard/inquiries', label: 'Requests' },
  { to: '/dashboard/announcements', label: 'Announcements' },
  { to: '/dashboard/comments', label: 'Comments moderation' },
  { to: '/dashboard/settings', label: 'Site appearance' },
  { to: '/dashboard/logs', label: 'Log review' },
  { to: '/dashboard/profile', label: 'My profile' },
  { to: '/dashboard/articles', label: 'My articles' },
  { to: '/dashboard/account', label: 'My account' },
]

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
}

function FacultyAvatar({ faculty, name, size = 'h-7 w-7 text-xs' }: { faculty: Faculty | null; name: string; size?: string }) {
  if (faculty?.photo_url) {
    return <img src={faculty.photo_url} alt="" className={`${size} shrink-0 rounded-full border border-gold-300 object-cover`} />
  }
  return (
    <span
      aria-hidden="true"
      className={`${size} flex shrink-0 items-center justify-center rounded-full border border-gold-300 bg-gold-500 font-bold text-maroon-900`}
    >
      {initials(name) || 'F'}
    </span>
  )
}

/** Facebook-style profile menu for faculty on the public site (Ian,
 *  Dec 11): avatar + name replaces the old "Dashboard (name)" nav item.
 *  The public profile route is /faculty/<faculty.id> — the faculty row
 *  is found via auth_user_id = the signed-in user. Until that profile
 *  is public (or exists at all), Profile goes to Edit profile instead
 *  of a dead public page; must_onboard goes to onboarding. */
function FacultyProfileMenu({ onNavigate, onLogOut }: { onNavigate: () => void; onLogOut: () => void }) {
  const { user, profile } = useAuth()
  const [facultyFor, setFacultyFor] = useState<{ userId: string; faculty: Faculty | null } | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLLIElement>(null)
  const location = useLocation()
  const ownFaculty = facultyFor && user && facultyFor.userId === user.id ? facultyFor.faculty : null

  useEffect(() => {
    let cancelled = false
    if (user && profile?.role === 'faculty') {
      const userId = user.id
      fetchOwnFaculty(userId).then((f) => {
        if (!cancelled) setFacultyFor({ userId, faculty: f })
      })
    }
    return () => {
      cancelled = true
    }
  }, [user, profile?.role])

  const [lastPathname, setLastPathname] = useState(location.pathname)
  if (lastPathname !== location.pathname) {
    setLastPathname(location.pathname)
    setMenuOpen(false)
  }

  useEffect(() => {
    if (!menuOpen) return
    function onPointerDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const name = ownFaculty?.name || profile?.display_name || 'Profile'
  const firstName = name.split(' ').filter(Boolean)[0] || 'Profile'
  const profileTo = profile?.must_onboard
    ? '/onboarding'
    : ownFaculty?.is_visible
      ? `/faculty/${ownFaculty.id}`
      : '/dashboard/profile'

  const itemClass =
    'block rounded px-3 py-2 text-sm text-ink no-underline hover:bg-maroon-700 hover:text-gold-300'
  const close = () => {
    setMenuOpen(false)
    onNavigate()
  }

  return (
    <li ref={menuRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={`Profile menu for ${name}`}
        onClick={() => setMenuOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm font-semibold text-white hover:bg-maroon-900 hover:text-gold-300"
      >
        <FacultyAvatar faculty={ownFaculty} name={name} />
        <span className="max-w-32 truncate">{firstName}</span>
        <span aria-hidden="true" className="text-xs text-gold-300">
          ▾
        </span>
      </button>
      {menuOpen ? (
        <div
          role="menu"
          aria-label="Profile"
          className="z-50 mt-1 w-full min-w-60 rounded-xl border border-line bg-surface p-2 shadow-xl md:absolute md:right-0 md:w-64"
        >
          <Link to={profileTo} onClick={close} className="flex items-center gap-3 rounded-lg px-2 py-2 no-underline hover:bg-maroon-700/10">
            <FacultyAvatar faculty={ownFaculty} name={name} size="h-11 w-11 text-base" />
            <span className="min-w-0">
              <strong className="block truncate text-sm text-ink">{name}</strong>
              <span className="block truncate text-xs text-muted">
                {ownFaculty?.position || 'Faculty'}
                {ownFaculty?.department ? ` · ${ownFaculty.department}` : ''}
              </span>
            </span>
          </Link>
          <hr className="my-2 border-line" />
          <NavLink to={profileTo} onClick={close} className={itemClass}>
            Profile
          </NavLink>
          <NavLink to="/dashboard/articles" onClick={close} className={itemClass}>
            My articles
          </NavLink>
          <NavLink to="/dashboard/profile" onClick={close} className={itemClass}>
            Edit profile
          </NavLink>
          <NavLink to="/dashboard" end onClick={close} className={itemClass}>
            Dashboard
          </NavLink>
          <NavLink to="/dashboard/account" onClick={close} className={itemClass}>
            My account
          </NavLink>
          <hr className="my-2 border-line" />
          <button
            type="button"
            onClick={() => {
              close()
              onLogOut()
            }}
            className={`${itemClass} w-full text-left`}
          >
            Log out
          </button>
        </div>
      ) : null}
    </li>
  )
}

export function Layout() {
  const [open, setOpen] = useState(false)
  const [adminNavOpen, setAdminNavOpen] = useState(false)
  const { user, profile, loading, signOut } = useAuth()
  const settings = useTheme()
  const navigate = useNavigate()
  const location = useLocation()

  async function onLogOut() {
    setOpen(false)
    setAdminNavOpen(false)
    await signOut()
    navigate('/', { replace: true })
  }

  // Admin workspace separation (Ian, Dec 11): on /dashboard* the admin
  // gets a work shell — sidebar + top bar, no public nav/footer/banner.
  // Public pages keep the normal site chrome even for admin; non-admin
  // roles keep the public layout everywhere, unchanged.
  const pageMeta = <RoutePageMeta />
  const isAdminWorkspace =
    profile?.role === 'admin' &&
    (location.pathname === '/dashboard' || location.pathname.startsWith('/dashboard/'))
  // Admin viewing the public site (Ian, Dec 11): no Dashboard/Log out in
  // the public navigation — instead a separate "Return to dashboard"
  // button in a bar on top. Log out lives in the admin workspace.
  // Other roles keep Dashboard + Log out in the nav, unchanged.
  const isAdminViewingSite = Boolean(user) && profile?.role === 'admin' && !isAdminWorkspace

  if (isAdminWorkspace) {
    return (
      <div className="flex min-h-screen flex-col bg-[#f6f4f2] text-ink">
        {pageMeta}
        <a href="#main" className="sr-only focus:not-sr-only focus:bg-gold-300 focus:p-2">
          Skip to main content
        </a>
        <header className="flex flex-wrap items-center justify-between gap-2 border-b-4 border-gold-500 bg-maroon-900 px-4 py-2.5 text-white">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded border border-gold-300 px-2.5 py-1 text-sm text-white lg:hidden"
              aria-expanded={adminNavOpen}
              aria-controls="admin-nav"
              onClick={() => setAdminNavOpen((v) => !v)}
            >
              Menu
            </button>
            <img src={settings.logo_url || '/logo.png'} alt={`${settings.site_name} seal`} className="h-8 w-8 rounded-full bg-white object-contain p-0.5" />
            <span className="flex flex-col leading-tight">
              <strong className="font-serif text-sm">Admin workspace</strong>
              <span className="text-xs text-gold-300">{settings.site_name} · {SITE.campus}</span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-gold-300">
              {profile?.display_name || profile?.email} · admin
            </span>
            <AppearancePicker onDark />
            <Link
              to="/"
              className="rounded bg-gold-500 px-4 py-1.5 font-semibold text-maroon-900 no-underline shadow hover:bg-gold-300"
            >
              View site ↗
            </Link>
            <button
              type="button"
              onClick={() => void onLogOut()}
              className="rounded border border-gold-500 px-3 py-1.5 text-white hover:bg-maroon-700 hover:text-gold-300"
            >
              Log out
            </button>
          </div>
        </header>
        <div className="flex flex-1 items-stretch">
          <aside
            id="admin-nav"
            className={`${adminNavOpen ? 'block' : 'hidden'} w-60 shrink-0 bg-maroon-700 text-white lg:block`}
          >
            <nav aria-label="Admin" className="sticky top-0 p-3">
              <ul className="flex flex-col gap-1">
                {ADMIN_LINKS.map((l) => (
                  <li key={l.to}>
                    <NavLink
                      to={l.to}
                      end={l.end}
                      onClick={() => setAdminNavOpen(false)}
                      className={({ isActive }) =>
                        `block rounded px-3 py-2 text-sm no-underline hover:bg-maroon-900 hover:text-gold-300 ${isActive ? 'bg-maroon-900 font-semibold text-gold-300 shadow-[inset_3px_0_0_var(--gold-500)]' : 'text-white'}`
                      }
                    >
                      {l.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
              <Link
                to="/"
                onClick={() => setAdminNavOpen(false)}
                className="mt-4 block rounded bg-gold-500 px-3 py-2.5 text-center text-sm font-semibold text-maroon-900 no-underline shadow hover:bg-gold-300"
              >
                View site ↗
              </Link>
            </nav>
          </aside>
          <main id="main" className="min-w-0 flex-1">
            <Outlet />
          </main>
        </div>
      </div>
    )
  }
  return (
    <div className="flex min-h-screen flex-col bg-transparent text-ink">
      {pageMeta}
      <a href="#main" className="sr-only focus:not-sr-only focus:bg-gold-300 focus:p-2">
        Skip to main content
      </a>
      {isAdminViewingSite ? (
        <div className="bg-gold-500 text-maroon-900">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-1.5">
            <span className="text-xs font-semibold tracking-wide uppercase">
              Viewing the website as admin
            </span>
            <Link
              to="/dashboard"
              className="rounded-full bg-maroon-900 px-4 py-1.5 text-sm font-semibold text-white no-underline shadow hover:bg-maroon-700 hover:text-gold-300"
            >
              Return to dashboard
            </Link>
          </div>
        </div>
      ) : null}
      <header className="border-b-4 border-gold-500 bg-maroon-700 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link to="/" className="flex items-center gap-3 text-white no-underline hover:text-gold-300">
            <img src={settings.logo_url || '/logo.png'} alt={`${settings.site_name} seal`} className="h-11 w-11 rounded-full bg-white object-contain p-0.5" />
            <span className="flex flex-col text-sm leading-tight">
              <strong className="font-serif text-base">{settings.site_name}</strong>
              <span className="text-gold-300">
                {SITE.campus} · <em>{settings.motto}</em>
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <AppearancePicker onDark />
          <button
            type="button"
            className="rounded border border-gold-300 px-3 py-1.5 text-white md:hidden"
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={() => setOpen((v) => !v)}
          >
            Menu
          </button>
          </div>
          <nav id="site-nav" aria-label="Main" className={open ? 'block w-full' : 'hidden md:block'}>
            <ul className="flex flex-col gap-1 md:flex-row md:flex-wrap">
              {NAV_LINKS.map((l) => (
                <li key={l.to}>
                  <NavLink
                    to={l.to}
                    end={l.to === '/'}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `block rounded px-3 py-2 text-sm text-white no-underline hover:bg-maroon-900 hover:text-gold-300 ${isActive ? 'shadow-[inset_0_-3px_0_var(--gold-500)]' : ''}`
                    }
                  >
                    {l.label}
                  </NavLink>
                </li>
              ))}
              {isAdminViewingSite || (user && loading) ? null : user ? (
                <>
                  {profile?.role === 'faculty' ? (
                    /* Faculty: Log out lives inside the Profile menu
                       (Ian, Dec 11), not in the main nav bar. */
                    <FacultyProfileMenu
                      onNavigate={() => setOpen(false)}
                      onLogOut={() => void onLogOut()}
                    />
                  ) : (
                    <>
                      <li>
                        <NavLink
                          to="/dashboard"
                          onClick={() => setOpen(false)}
                          className="block rounded px-3 py-2 text-sm text-white no-underline hover:bg-maroon-900 hover:text-gold-300"
                        >
                          Dashboard{profile?.display_name ? ` (${profile.display_name})` : ''}
                        </NavLink>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => void onLogOut()}
                          className="block rounded border border-gold-500 px-3 py-2 text-sm text-white hover:bg-maroon-900 hover:text-gold-300"
                        >
                          Log out
                        </button>
                      </li>
                    </>
                  )}
                </>
              ) : (
                <li>
                  <NavLink
                    to="/login"
                    onClick={() => setOpen(false)}
                    className="block rounded border border-gold-500 px-3 py-2 text-sm text-white no-underline hover:bg-maroon-900 hover:text-gold-300"
                  >
                    Log in
                  </NavLink>
                </li>
              )}
            </ul>
          </nav>
        </div>
      </header>

      <main id="main" className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-maroon-700 text-white">
        <div className="mx-auto max-w-6xl px-4 py-6 text-sm">
          <p>© 2026 {settings.site_name} – {SITE.campus}. All rights reserved.</p>
          <p>
            <Link to="/privacy" className="text-white underline">
              Privacy Policy
            </Link>
          </p>
          <p>
            Contact: <a href={`mailto:${SITE.email}`} className="text-white underline">{SITE.email}</a>
          </p>
          <p>Follow us: Facebook</p>
        </div>
      </footer>
      <CookieConsent />
    </div>
  )
}

export function PageShell({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) {
  // Faint white card — just enough to keep text readable, light enough
  // that the photo still shows through. Ian asked for this balance
  // 2026-11-29: photo visible, content readable.
  return (
    <div className={`mx-auto my-6 rounded-xl bg-white/65 px-4 py-8 shadow-sm sm:px-6 ${narrow ? 'max-w-3xl' : 'max-w-6xl'}`}>
      {children}
    </div>
  )
}


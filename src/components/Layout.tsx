import { useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import CookieConsent from './CookieConsent'
import { NAV_LINKS, SITE } from '../content/site'

export function Layout() {
  const [open, setOpen] = useState(false)
  const { user, profile, signOut } = useAuth()
  const navigate = useNavigate()

  async function onLogOut() {
    setOpen(false)
    await signOut()
    navigate('/', { replace: true })
  }
  return (
    <div className="flex min-h-screen flex-col bg-transparent text-ink">
      <a href="#main" className="sr-only focus:not-sr-only focus:bg-gold-300 focus:p-2">
        Skip to main content
      </a>
      <header className="border-b-4 border-gold-500 bg-maroon-700 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link to="/" className="flex items-center gap-3 text-white no-underline hover:text-gold-300">
            <img src="/logo.png" alt="Polytechnic University of the Philippines seal" className="h-11 w-11 rounded-full bg-white object-contain p-0.5" />
            <span className="flex flex-col text-sm leading-tight">
              <strong className="font-serif text-base">{SITE.name}</strong>
              <span className="text-gold-300">
                {SITE.campus} · <em>{SITE.motto}</em>
              </span>
            </span>
          </Link>
          <button
            type="button"
            className="rounded border border-gold-300 px-3 py-1.5 text-white md:hidden"
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={() => setOpen((v) => !v)}
          >
            Menu
          </button>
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
              {user ? (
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
          <p>© 2026 Polytechnic University of the Philippines – Unisan Campus. All rights reserved.</p>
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

export function ComingSoon({ title, step }: { title: string; step: string }) {
  return (
    <PageShell narrow>
      <h1 className="text-3xl md:text-4xl">{title}</h1>
      <p className="text-muted">This page is part of the rebuild — {step}.</p>
      <p className="text-muted">Step 1 covers the scaffold, theme, layout, routing, and Home. This page will be built in a later step, live-tested before moving on.</p>
    </PageShell>
  )
}

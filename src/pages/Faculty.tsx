import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageShell } from '../components/Layout'
import { fetchPublishedArticleCounts } from '../lib/articles'
import { fetchFaculty } from '../lib/content'
import type { Faculty } from '../lib/types'
import { useTheme } from '../theme/ThemeContext'

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
}

function Icon({ d, className = 'h-4 w-4' }: { d: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  )
}

export default function Faculty() {
  const settings = useTheme()
  const cover = settings.banner_url || '/banner.jpg'
  const [faculty, setFaculty] = useState<Faculty[]>([])
  const [articleCounts, setArticleCounts] = useState<Map<string, number>>(new Map())
  const [live, setLive] = useState(false)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [department, setDepartment] = useState('All')

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchFaculty(), fetchPublishedArticleCounts()]).then(
      ([{ data, live }, counts]) => {
        if (!cancelled) {
          setFaculty(data)
          setLive(live)
          setArticleCounts(counts)
          setLoading(false)
        }
      },
    )
    return () => {
      cancelled = true
    }
  }, [])

  const departments = useMemo(
    () => [...new Set(faculty.map((f) => f.department).filter(Boolean))].sort(),
    [faculty],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return faculty.filter((f) => {
      if (department !== 'All' && f.department !== department) return false
      if (!q) return true
      return [f.name, f.position, f.department, f.email]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [faculty, query, department])

  const hasFilters = query.trim() !== '' || department !== 'All'
  const clearFilters = () => {
    setQuery('')
    setDepartment('All')
  }

  return (
    <PageShell>
      {/* Hero band */}
      <section className="relative overflow-hidden rounded-2xl shadow-md">
        <img
          src={cover}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#3f0b16]/95 via-[#6e1124]/85 to-[#6e1124]/55" />
        <div className="relative px-5 py-8 text-white sm:px-8 sm:py-10">
          <p className="text-xs font-bold tracking-[0.2em] text-gold-300 uppercase">
            {settings.site_name} · Unisan Campus
          </p>
          <h1
            className="mt-2 text-3xl sm:text-4xl"
            style={{ color: '#ffffff' }}
          >
            Faculty &amp; Staff Directory
          </h1>
          <p className="mt-2 max-w-2xl text-white/90">
            {live
              ? 'Meet the people of PUP Unisan. Each faculty member maintains their own profile — open a card to view their full profile and articles.'
              : 'The directory is empty until faculty are added in Supabase — no names are invented here. Connect Supabase (see README) to load the live list.'}
          </p>
          {!loading && faculty.length > 0 ? (
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold ring-1 ring-white/30 backdrop-blur">
                {faculty.length} faculty &amp; staff
              </span>
              <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold ring-1 ring-white/30 backdrop-blur">
                {departments.length}{' '}
                {departments.length === 1 ? 'department / office' : 'departments / offices'}
              </span>
            </div>
          ) : null}
        </div>
      </section>

      {/* Search + department filter */}
      <div className="sticky top-3 z-10 mt-5 rounded-2xl border border-line bg-surface/95 p-3 shadow-sm backdrop-blur sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1">
            <label htmlFor="faculty-search" className="sr-only">
              Search faculty by name, position, or department
            </label>
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">
              <Icon d="m21 21-4.3-4.3M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z" className="h-5 w-5" />
            </span>
            <input
              id="faculty-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, position, or department…"
              className="w-full rounded-xl border border-line bg-paper py-2.5 pr-10 pl-10 text-ink placeholder:text-muted focus:border-gold-500 focus:ring-2 focus:ring-gold-500/40 focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-muted transition hover:bg-line/60 hover:text-ink"
              >
                ×
              </button>
            ) : null}
          </div>
          <p aria-live="polite" className="text-sm font-medium whitespace-nowrap text-muted">
            {loading
              ? 'Loading…'
              : `Showing ${filtered.length} of ${faculty.length}`}
          </p>
        </div>
        {departments.length > 1 ? (
          <div
            className="mt-3 flex flex-wrap gap-2"
            role="group"
            aria-label="Filter by department or office"
          >
            {['All', ...departments].map((d) => {
              const active = department === d
              const count =
                d === 'All'
                  ? faculty.length
                  : faculty.filter((f) => f.department === d).length
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDepartment(d)}
                  className={
                    active
                      ? 'rounded-full bg-maroon-700 px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm transition'
                      : 'rounded-full border border-line bg-paper px-3.5 py-1.5 text-sm font-medium text-ink transition hover:border-gold-500 hover:text-maroon-700 dark:hover:text-gold-300'
                  }
                >
                  {d} <span className={active ? 'text-gold-300' : 'text-muted'}>({count})</span>
                </button>
              )
            })}
          </div>
        ) : null}
      </div>

      {/* Results */}
      {loading ? (
        <div
          className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
          aria-label="Loading faculty"
        >
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="animate-pulse overflow-hidden rounded-2xl border border-line bg-surface shadow-sm"
            >
              <div className="h-20 bg-maroon-700/30" />
              <div className="px-5 pb-5">
                <div className="-mt-10 h-20 w-20 rounded-full bg-line" />
                <div className="mt-3 h-5 w-2/3 rounded bg-line" />
                <div className="mt-2 h-4 w-1/2 rounded bg-line" />
                <div className="mt-2 h-4 w-3/4 rounded bg-line" />
              </div>
            </div>
          ))}
        </div>
      ) : faculty.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-line bg-surface p-6 text-center shadow-sm">
          <p className="font-serif text-xl text-maroon-700 dark:text-gold-300">
            No faculty members are listed yet
          </p>
          <p className="mx-auto mt-2 max-w-md text-muted">
            Faculty accounts are created by the admin, and each faculty member fills in
            their own profile, photo, bio, and socials.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-line bg-surface p-6 text-center shadow-sm">
          <p className="font-serif text-xl text-maroon-700 dark:text-gold-300">
            No faculty match your search
          </p>
          <p className="mx-auto mt-2 max-w-md text-muted">
            Try a different name, or clear the search and department filter to see
            everyone.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 rounded-xl bg-maroon-700 px-4 py-2 font-semibold text-white shadow-sm transition hover:bg-maroon-600"
          >
            Clear search &amp; filters
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((f) => {
            const articles = f.auth_user_id
              ? (articleCounts.get(f.auth_user_id) ?? 0)
              : 0
            return (
              <Link
                key={f.id}
                to={`/faculty/${f.id}`}
                aria-label={`View profile of ${f.name}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition duration-200 hover:-translate-y-1 hover:border-gold-500/70 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-gold-500"
              >
                <span className="relative block h-20 shrink-0 overflow-hidden">
                  <img
                    src={cover}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <span className="absolute inset-0 bg-gradient-to-r from-[#3f0b16]/80 via-[#6e1124]/55 to-transparent" />
                </span>
                <span className="flex flex-1 flex-col px-5 pb-5">
                  {f.photo_url ? (
                    <img
                      src={f.photo_url}
                      alt={`Photo of ${f.name}`}
                      className="relative -mt-10 h-20 w-20 shrink-0 rounded-full border-4 border-surface object-cover ring-2 ring-gold-500"
                    />
                  ) : (
                    <span
                      className="relative -mt-10 grid h-20 w-20 shrink-0 place-items-center rounded-full border-4 border-surface bg-maroon-700 font-serif text-2xl font-bold text-white ring-2 ring-gold-500"
                      aria-hidden="true"
                    >
                      {initials(f.name)}
                    </span>
                  )}
                  <h2 className="mt-3 text-xl leading-snug group-hover:underline">
                    {f.name}
                  </h2>
                  <span className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-maroon-700 px-2.5 py-0.5 text-xs font-bold tracking-wide text-white uppercase">
                      {f.position}
                    </span>
                    <span className="text-sm font-medium text-muted">{f.department}</span>
                  </span>
                  <span className="mt-2.5 flex items-center gap-1.5 text-sm break-all text-muted">
                    <Icon d="M4 6h16v12H4z M4 7l8 6 8-6" />
                    {f.email}
                  </span>
                  {f.bio ? (
                    <span className="mt-2 line-clamp-2 text-sm text-muted">{f.bio}</span>
                  ) : null}
                  <span className="flex-1" />
                  <span className="mt-4 flex items-center justify-between border-t border-line pt-3.5">
                    <span className="text-sm font-medium text-muted">
                      {articles > 0
                        ? `${articles} published ${articles === 1 ? 'article' : 'articles'}`
                        : 'No articles yet'}
                    </span>
                    <span className="font-semibold text-maroon-700 transition group-hover:translate-x-0.5 dark:text-gold-300">
                      View profile →
                    </span>
                  </span>
                </span>
              </Link>
            )
          })}
        </div>
      )}

      {hasFilters && filtered.length > 0 ? (
        <p className="mt-5 text-center text-sm text-muted">
          Filtered view —{' '}
          <button
            type="button"
            onClick={clearFilters}
            className="font-semibold text-maroon-700 underline dark:text-gold-300"
          >
            clear search &amp; filters
          </button>{' '}
          to see all {faculty.length} faculty &amp; staff.
        </p>
      ) : null}
    </PageShell>
  )
}

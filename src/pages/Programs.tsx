import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageShell } from '../components/Layout'
import { fetchPrograms } from '../lib/content'
import type { Program } from '../lib/types'
import { useTheme } from '../theme/ThemeContext'

const LEVEL_ORDER = ['Undergraduate', 'Diploma', 'Graduate']

function levelOf(p: Program): string {
  return p.level?.trim() || 'Undergraduate'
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

/** Public Academic Programs list — search plus level filter chips. */
export default function Programs() {
  const settings = useTheme()
  const cover = settings.banner_url || '/banner.jpg'
  const [programs, setPrograms] = useState<Program[]>([])
  const [live, setLive] = useState(false)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [level, setLevel] = useState('All')

  useEffect(() => {
    let cancelled = false
    fetchPrograms().then(({ data, live }) => {
      if (!cancelled) {
        setPrograms(data)
        setLive(live)
        setLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  const levels = useMemo(() => {
    const present = [...new Set(programs.map(levelOf))]
    return present.sort((a, b) => {
      const ia = LEVEL_ORDER.indexOf(a)
      const ib = LEVEL_ORDER.indexOf(b)
      return (ia === -1 ? LEVEL_ORDER.length : ia) - (ib === -1 ? LEVEL_ORDER.length : ib) || a.localeCompare(b)
    })
  }, [programs])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return programs.filter((p) => {
      if (level !== 'All' && levelOf(p) !== level) return false
      if (!q) return true
      return [p.code, p.title, levelOf(p), p.description ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [programs, query, level])

  const hasFilters = query.trim() !== '' || level !== 'All'
  const clearFilters = () => {
    setQuery('')
    setLevel('All')
  }

  return (
    <PageShell>
      {/* Hero band */}
      <section className="relative overflow-hidden rounded-2xl shadow-md">
        <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#3f0b16]/95 via-[#6e1124]/85 to-[#6e1124]/55" />
        <div className="relative px-5 py-8 text-white sm:px-8 sm:py-10">
          <p className="text-xs font-bold tracking-[0.2em] text-gold-300 uppercase">
            {settings.site_name} · Unisan Campus
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl" style={{ color: '#ffffff' }}>
            Academic Programs
          </h1>
          <p className="mt-2 max-w-2xl text-white/90">
            {live
              ? 'Explore the academic programs offered at PUP Unisan Campus — open a program to read its description and ask about admission.'
              : 'Showing the 8 programs from the old site — connect Supabase (see README) to load the live list.'}
          </p>
          {!loading && programs.length > 0 ? (
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold ring-1 ring-white/30 backdrop-blur">
                {programs.length} {programs.length === 1 ? 'program' : 'programs'}
              </span>
              <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold ring-1 ring-white/30 backdrop-blur">
                {levels.length} {levels.length === 1 ? 'level' : 'levels'}
              </span>
              {levels.map((l) => (
                <span
                  key={l}
                  className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold ring-1 ring-white/30 backdrop-blur"
                >
                  {programs.filter((p) => levelOf(p) === l).length} {l}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {/* Search + level filter */}
      <div className="sticky top-3 z-10 mt-5 rounded-2xl border border-line bg-surface/95 p-3 shadow-sm backdrop-blur sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1">
            <label htmlFor="program-search" className="sr-only">
              Search programs by code, title, or level
            </label>
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">
              <Icon d="m21 21-4.3-4.3M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z" className="h-5 w-5" />
            </span>
            <input
              id="program-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search programs… e.g. BSIT"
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
            {loading ? 'Loading…' : `Showing ${filtered.length} of ${programs.length}`}
          </p>
        </div>
        {levels.length > 1 ? (
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by level">
            {['All', ...levels].map((l) => {
              const active = level === l
              const count =
                l === 'All' ? programs.length : programs.filter((p) => levelOf(p) === l).length
              return (
                <button
                  key={l}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setLevel(l)}
                  className={
                    active
                      ? 'rounded-full bg-maroon-700 px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm transition'
                      : 'rounded-full border border-line bg-paper px-3.5 py-1.5 text-sm font-medium text-ink transition hover:border-gold-500 hover:text-maroon-700 dark:hover:text-gold-300'
                  }
                >
                  {l} <span className={active ? 'text-gold-300' : 'text-muted'}>({count})</span>
                </button>
              )
            })}
          </div>
        ) : null}
      </div>

      {/* Results */}
      {loading ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading programs">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="animate-pulse overflow-hidden rounded-2xl border border-line bg-surface shadow-sm"
            >
              <div className="h-20 bg-maroon-700/30" />
              <div className="px-5 pb-5">
                <div className="mt-4 h-6 w-1/3 rounded bg-line" />
                <div className="mt-3 h-5 w-2/3 rounded bg-line" />
                <div className="mt-2 h-4 w-full rounded bg-line" />
                <div className="mt-2 h-4 w-3/4 rounded bg-line" />
              </div>
            </div>
          ))}
        </div>
      ) : programs.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-line bg-surface p-6 text-center shadow-sm">
          <p className="font-serif text-xl text-maroon-700 dark:text-gold-300">
            No programs are listed yet
          </p>
          <p className="mx-auto mt-2 max-w-md text-muted">
            Academic programs will appear here once they are published.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-line bg-surface p-6 text-center shadow-sm">
          <p className="font-serif text-xl text-maroon-700 dark:text-gold-300">
            No programs match your search
          </p>
          <p className="mx-auto mt-2 max-w-md text-muted">
            Try a different code or title, or clear the search and level filter to see
            every program.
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
          {filtered.map((p) => (
            <Link
              key={p.id}
              to={`/programs/${encodeURIComponent(p.code)}`}
              aria-label={`View program ${p.code} — ${p.title}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition duration-200 hover:-translate-y-1 hover:border-gold-500/70 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-gold-500"
            >
              <span className="relative block h-20 shrink-0 overflow-hidden">
                <img
                  src={cover}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <span className="absolute inset-0 bg-gradient-to-r from-[#3f0b16]/85 via-[#6e1124]/60 to-transparent" />
                <span className="absolute bottom-3 left-5 font-serif text-2xl font-bold tracking-wide text-white">
                  {p.code}
                </span>
                <span className="absolute top-3 right-3 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white ring-1 ring-white/30 backdrop-blur">
                  {levelOf(p)}
                </span>
              </span>
              <span className="flex flex-1 flex-col px-5 pt-4 pb-5">
                <h2 className="text-xl leading-snug group-hover:underline">{p.title}</h2>
                {p.description ? (
                  <span className="mt-2 line-clamp-3 text-sm text-muted">{p.description}</span>
                ) : null}
                <span className="flex-1" />
                <span className="mt-4 flex items-center justify-between border-t border-line pt-3.5">
                  <span className="text-sm font-medium text-muted">{levelOf(p)}</span>
                  <span className="font-semibold text-maroon-700 transition group-hover:translate-x-0.5 dark:text-gold-300">
                    View program →
                  </span>
                </span>
              </span>
            </Link>
          ))}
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
          to see all {programs.length} programs.
        </p>
      ) : null}
    </PageShell>
  )
}

import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageShell } from '../components/Layout'
import { usePageTitle } from '../lib/pageMeta'
import { fetchProgram, fetchPrograms } from '../lib/content'
import type { Program } from '../lib/types'
import { useTheme } from '../theme/ThemeContext'

function levelOf(p: Program): string {
  return p.level?.trim() || 'Undergraduate'
}

export default function ProgramDetail() {
  const settings = useTheme()
  const cover = settings.banner_url || '/banner.jpg'
  const { id } = useParams()
  const [program, setProgram] = useState<Program | null>(null)
  const [others, setOthers] = useState<Program[]>([])
  const [loadedId, setLoadedId] = useState<string | null>(null)
  const loading = loadedId !== (id ?? '')
  usePageTitle(
    program ? `${program.code} — ${program.title}` : null,
    program
      ? `${program.code} (${program.title}) at PUP Unisan Campus — program description, details, and how to inquire or apply.`
      : undefined,
  )

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchProgram(id ?? ''), fetchPrograms()]).then(([p, all]) => {
      if (cancelled) return
      setProgram(p)
      setOthers(
        all.data
          .filter((x) => x.code !== p?.code)
          .sort((a, b) => {
            const sameA = a.level === p?.level ? 0 : 1
            const sameB = b.level === p?.level ? 0 : 1
            return sameA - sameB
          }),
      )
      setLoadedId(id ?? '')
    })
    return () => {
      cancelled = true
    }
  }, [id])

  if (loading) {
    return (
      <PageShell>
        <div className="animate-pulse" aria-label="Loading program">
          <div className="h-44 rounded-2xl bg-maroon-700/30" />
          <div className="mt-6 grid gap-6 lg:grid-cols-[2fr_1fr]">
            <div className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
              <div className="h-6 w-1/3 rounded bg-line" />
              <div className="mt-4 h-4 w-full rounded bg-line" />
              <div className="mt-2 h-4 w-full rounded bg-line" />
              <div className="mt-2 h-4 w-2/3 rounded bg-line" />
            </div>
            <div className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
              <div className="h-6 w-1/2 rounded bg-line" />
              <div className="mt-4 h-4 w-full rounded bg-line" />
              <div className="mt-2 h-4 w-3/4 rounded bg-line" />
            </div>
          </div>
        </div>
      </PageShell>
    )
  }

  if (!program) {
    return (
      <PageShell>
        <div className="rounded-2xl border border-line bg-surface p-6 text-center shadow-sm sm:p-10">
          <p className="font-serif text-2xl text-maroon-700 dark:text-gold-300">
            Program not found
          </p>
          <p className="mx-auto mt-2 max-w-md text-muted">
            This program may have been unpublished or the link is incorrect.
          </p>
          <Link
            to="/programs"
            className="mt-5 inline-block rounded-xl bg-maroon-700 px-4 py-2 font-semibold text-white shadow-sm transition hover:bg-maroon-600"
          >
            ← Back to Academic Programs
          </Link>
        </div>
      </PageShell>
    )
  }

  const paragraphs = (program.description ?? '')
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean)
  const askLink = `/contact?program=${encodeURIComponent(program.code)}`
  const applyLink = `/admission?program=${encodeURIComponent(program.code)}`

  const details: Array<[string, string]> = [
    ['Program code', program.code],
    ['Full title', program.title],
    ['Level', levelOf(program)],
    ['Campus', 'PUP Unisan Campus'],
  ]
  if (program.published_at) {
    details.push([
      'Published',
      new Date(program.published_at).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    ])
  }

  return (
    <PageShell>
      <Link
        to="/programs"
        className="font-semibold text-maroon-700 hover:underline dark:text-gold-300"
      >
        ← Back to Academic Programs
      </Link>

      {/* Hero */}
      <header className="relative mt-4 overflow-hidden rounded-2xl shadow-md">
        <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#3f0b16]/95 via-[#6e1124]/85 to-[#6e1124]/55" />
        <div className="relative px-5 py-8 text-white sm:px-8 sm:py-10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-gold-500 px-3 py-1 text-sm font-bold text-[#3d0a15]">
              {program.code}
            </span>
            <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold ring-1 ring-white/30 backdrop-blur">
              {levelOf(program)}
            </span>
          </div>
          <h1 className="mt-3 text-3xl sm:text-4xl" style={{ color: '#ffffff' }}>
            {program.title}
          </h1>
          <p className="mt-2 text-white/90">
            Polytechnic University of the Philippines — Unisan Campus
          </p>
        </div>
      </header>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
          <h2 className="text-2xl">About this program</h2>
          {paragraphs.length > 0 ? (
            paragraphs.map((para, i) => (
              <p key={i} className="mt-3 leading-relaxed text-ink">
                {para}
              </p>
            ))
          ) : (
            <p className="mt-3 leading-relaxed text-muted">
              The full description of {program.code} — {program.title} is still being
              prepared for this page. In the meantime, send us a request below and we
              will gladly tell you more about this program, its requirements, and
              enrollment.
            </p>
          )}
        </section>

        <div className="grid gap-6">
          <aside className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
            <h2 className="text-xl">Program details</h2>
            <dl className="mt-4 space-y-4">
              {details.map(([label, value]) => (
                <div key={label} className="border-b border-line pb-3 last:border-0 last:pb-0">
                  <dt className="text-xs font-bold tracking-wide text-muted uppercase">
                    {label}
                  </dt>
                  <dd className="mt-0.5 font-medium text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </aside>

          <aside className="relative overflow-hidden rounded-2xl shadow-md">
            <div className="absolute inset-0 bg-gradient-to-br from-[#6e1124] to-[#3d0a15]" />
            <div className="relative p-6 text-white">
              <h2 className="text-xl" style={{ color: '#ffffff' }}>
                Interested in {program.code}?
              </h2>
              <p className="mt-2 text-sm text-white/90">
                Send an admission request, or ask us anything about this program —
                we will email you the status of your request.
              </p>
              <div className="mt-5 grid gap-3">
                <Link
                  to={applyLink}
                  className="rounded-xl bg-gold-500 px-5 py-3 text-center font-semibold text-[#3d0a15] shadow-sm transition hover:bg-gold-400"
                >
                  Apply / Admission
                </Link>
                <Link
                  to={askLink}
                  className="rounded-xl border border-white/50 px-5 py-3 text-center font-semibold text-white transition hover:bg-white/10"
                >
                  Ask about this program
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {others.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-2xl">Other academic programs</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((p) => (
              <Link
                key={p.id}
                to={`/programs/${encodeURIComponent(p.code)}`}
                aria-label={`View program ${p.code} — ${p.title}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition duration-200 hover:-translate-y-1 hover:border-gold-500/70 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-gold-500"
              >
                <span className="relative block h-16 shrink-0 overflow-hidden">
                  <img
                    src={cover}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <span className="absolute inset-0 bg-gradient-to-r from-[#3f0b16]/85 via-[#6e1124]/60 to-transparent" />
                  <span className="absolute bottom-2.5 left-5 font-serif text-xl font-bold tracking-wide text-white">
                    {p.code}
                  </span>
                  <span className="absolute top-2.5 right-3 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white ring-1 ring-white/30 backdrop-blur">
                    {levelOf(p)}
                  </span>
                </span>
                <span className="flex flex-1 flex-col px-5 pt-4 pb-5">
                  <h3 className="text-lg leading-snug group-hover:underline">{p.title}</h3>
                  {p.description ? (
                    <span className="mt-1.5 line-clamp-2 text-sm text-muted">
                      {p.description}
                    </span>
                  ) : null}
                  <span className="flex-1" />
                  <span className="mt-4 flex items-center justify-between border-t border-line pt-3">
                    <span className="text-sm font-medium text-muted">{levelOf(p)}</span>
                    <span className="font-semibold text-maroon-700 transition group-hover:translate-x-0.5 dark:text-gold-300">
                      View program →
                    </span>
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </PageShell>
  )
}

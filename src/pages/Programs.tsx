import { useEffect, useMemo, useState } from 'react'
import { PageShell } from '../components/Layout'
import { fetchPrograms } from '../lib/content'
import type { Program } from '../lib/types'

export default function Programs() {
  const [programs, setPrograms] = useState<Program[]>([])
  const [live, setLive] = useState(false)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return programs
    return programs.filter((p) => `${p.code} ${p.title}`.toLowerCase().includes(q))
  }, [programs, query])

  return (
    <PageShell>
      <h1 className="text-3xl md:text-4xl">Academic Programs</h1>
      <p className="text-black">
        {live
          ? 'Live list from Supabase.'
          : 'Showing the 8 programs from the old site — connect Supabase (see README) to load the live list.'}
      </p>
      <label htmlFor="program-search" className="mt-4 block font-semibold">
        Search programs
      </label>
      <input
        id="program-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search programs… e.g. BSIT"
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
      />
      {loading ? (
        <p>Loading programs…</p>
      ) : filtered.length === 0 ? (
        <p>No programs match “{query}”.</p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <article key={p.id} className="rounded-xl border border-gray-200 bg-white/85 p-4">
              <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-[#6e1124]">
                {p.code}
              </span>
              <h2 className="mt-2 text-xl">{p.title}</h2>
              {p.description ? <p className="text-black">{p.description}</p> : null}
              <p className="text-sm text-black/70">{p.level ?? 'Undergraduate'}</p>
            </article>
          ))}
        </div>
      )}
    </PageShell>
  )
}

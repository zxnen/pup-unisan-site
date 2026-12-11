import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { deleteProgram, fetchAllPrograms, saveProgram } from '../lib/admin'
import type { Program } from '../lib/types'

const LEVELS = ['Undergraduate', 'Diploma', 'Graduate']

const inputCls =
  'w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-gold-500'
const btnPrimary =
  'rounded-lg bg-maroon-700 px-5 py-3 font-semibold text-white hover:opacity-90 disabled:opacity-60'
const btnGhost =
  'rounded-lg border border-line bg-surface px-4 py-2 font-semibold text-ink hover:border-gold-500 disabled:opacity-60'
const labelCls = 'mt-3 block font-semibold text-ink'

type ProgramFilter = 'all' | 'published' | 'hidden' | (typeof LEVELS)[number]

function excerpt(text: string | null | undefined): string {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim()
  if (!clean) return 'No description yet.'
  return clean.length > 180 ? `${clean.slice(0, 180)}…` : clean
}

/** /dashboard/programs — admin only. */
export default function ManagePrograms() {
  const { user, profile, loading } = useAuth()
  const [programs, setPrograms] = useState<Program[]>([])
  const [loaded, setLoaded] = useState(false)
  const [editing, setEditing] = useState<Program | 'new' | null>(null)
  const [code, setCode] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [level, setLevel] = useState('Undergraduate')
  const [order, setOrder] = useState(0)
  const [isPublished, setIsPublished] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<ProgramFilter>('all')

  async function reload() {
    setPrograms(await fetchAllPrograms())
  }

  useEffect(() => {
    if (!user) return
    reload().then(() => setLoaded(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const counts = {
    total: programs.length,
    published: programs.filter((p) => p.is_published).length,
    hidden: programs.filter((p) => !p.is_published).length,
    undergraduate: programs.filter((p) => p.level === 'Undergraduate').length,
    diploma: programs.filter((p) => p.level === 'Diploma').length,
    graduate: programs.filter((p) => p.level === 'Graduate').length,
  }
  const visiblePrograms = programs.filter((p) => {
    if (filter === 'published' && !p.is_published) return false
    if (filter === 'hidden' && p.is_published) return false
    if (LEVELS.includes(filter) && p.level !== filter) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return [p.code, p.title, p.level ?? '', p.description ?? '']
      .join(' ')
      .toLowerCase()
      .includes(q)
  })

  if (loading || !loaded) return <p className="text-ink">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.role !== 'admin') {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">Manage programs</h1>
        <p className="text-ink">Only the admin can manage programs.</p>
      </div>
    )
  }

  function startNew() {
    setEditing('new')
    setCode('')
    setTitle('')
    setDescription('')
    setLevel('Undergraduate')
    setOrder(programs.length + 1)
    setIsPublished(true)
    setError('')
  }

  function startEdit(p: Program) {
    setEditing(p)
    setCode(p.code)
    setTitle(p.title)
    setDescription(p.description ?? '')
    setLevel(p.level ?? 'Undergraduate')
    setOrder(p.display_order ?? 0)
    setIsPublished(p.is_published)
    setError('')
  }

  async function onSave(e: FormEvent) {
    e.preventDefault()
    if (!code.trim() || !title.trim()) {
      setError('Code and title are required.')
      return
    }
    const result = await saveProgram(editing === 'new' ? null : (editing as Program).id, {
      code,
      title,
      description,
      level,
      display_order: order,
      is_published: isPublished,
    })
    if (!result.ok) {
      setError(result.message ?? 'Could not save the program.')
      return
    }
    setNotice('Program saved.')
    setEditing(null)
    await reload()
  }

  async function onDelete(p: Program) {
    const ok = window.confirm(`Delete the program ${p.code} — ${p.title}?`)
    if (!ok) return
    const result = await deleteProgram(p.id)
    setNotice(result.ok ? 'Program deleted.' : result.message ?? 'Could not delete the program.')
    await reload()
  }

  function clearFilters() {
    setSearch('')
    setFilter('all')
  }

  if (editing !== null) {
    return (
      <div className="mx-auto max-w-2xl">
        <p className="text-sm font-bold uppercase tracking-wide text-gold-600 dark:text-gold-300">
          Admin · Programs
        </p>
        <h1 className="text-3xl">{editing === 'new' ? 'Add a program' : 'Edit program'}</h1>
        {editing !== 'new' ? (
          <p className="mt-1 text-muted">
            Editing {(editing as Program).code} — {(editing as Program).title}
          </p>
        ) : null}
        <form onSubmit={onSave} className="mt-4 rounded-2xl border border-line bg-surface p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pg-code" className={labelCls}>Code *</label>
              <input id="pg-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. BSIT" className={inputCls} />
            </div>
            <div>
              <label htmlFor="pg-level" className={labelCls}>Level</label>
              <select id="pg-level" value={level} onChange={(e) => setLevel(e.target.value)} className={inputCls}>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
          </div>
          <label htmlFor="pg-title" className={labelCls}>Title *</label>
          <input id="pg-title" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          <label htmlFor="pg-desc" className={labelCls}>Description</label>
          <textarea id="pg-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={8} placeholder="Full program description shown on the program page. Separate paragraphs with a blank line." className={inputCls} />
          <p className="mt-1 text-right text-xs text-muted">{description.length} characters</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pg-order" className={labelCls}>Display order</label>
              <input id="pg-order" type="number" value={order} onChange={(e) => setOrder(Number(e.target.value))} className={inputCls} />
            </div>
            <label className="mt-3 flex items-center gap-2 self-end pb-2 text-ink">
              <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="h-4 w-4" />
              Published (shown on the public Programs page)
            </label>
          </div>
          {error ? <p className="mt-2 text-red-700 dark:text-red-300">{error}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" className={btnPrimary}>Save program</button>
            <button type="button" onClick={() => setEditing(null)} className={`${btnGhost} px-5 py-3`}>Cancel</button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm font-bold uppercase tracking-wide text-gold-600 dark:text-gold-300">
        Admin · Programs
      </p>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl">Manage programs</h1>
          <p className="mt-2 max-w-xl text-muted">
            Programs shown on the public Academic Programs page. Published programs are visible
            to visitors; hidden ones stay in the dashboard only.
          </p>
        </div>
        <button type="button" onClick={startNew} className={btnPrimary}>
          + Add a program
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(
          [
            ['Total', counts.total],
            ['Published', counts.published],
            ['Hidden', counts.hidden],
            ['Undergraduate', counts.undergraduate],
            ['Diploma', counts.diploma],
            ['Graduate', counts.graduate],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-surface p-3 text-center">
            <p className="text-2xl font-bold text-ink">{value}</p>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
          </div>
        ))}
      </div>

      {notice ? (
        <p className="mt-3 rounded-lg border border-line bg-surface p-3 text-sm text-ink">{notice}</p>
      ) : null}

      <div className="sticky top-0 z-10 mt-4 rounded-2xl border border-line bg-surface/95 p-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search code, title, description…"
            aria-label="Search programs"
            className="min-w-52 flex-1 rounded-lg border border-line bg-surface px-3 py-2.5 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-gold-500"
          />
          {(
            [
              ['all', `All (${counts.total})`],
              ['published', `Published (${counts.published})`],
              ['hidden', `Hidden (${counts.hidden})`],
              ['Undergraduate', `Undergraduate (${counts.undergraduate})`],
              ['Diploma', `Diploma (${counts.diploma})`],
              ['Graduate', `Graduate (${counts.graduate})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={`rounded-full px-3 py-2 text-sm font-semibold ${
                filter === key
                  ? 'bg-maroon-700 text-white'
                  : 'border border-line bg-surface text-ink hover:border-gold-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">
          Showing {visiblePrograms.length} of {counts.total}
          {search || filter !== 'all' ? (
            <>
              {' · '}
              <button type="button" className="font-semibold underline" onClick={clearFilters}>
                Clear search & filters
              </button>
            </>
          ) : null}
        </p>
      </div>

      {programs.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="text-ink">No programs yet.</p>
          <button type="button" onClick={startNew} className={`${btnPrimary} mt-3`}>
            + Add a program
          </button>
        </div>
      ) : visiblePrograms.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-6 text-center">
          <p className="text-ink">No programs match your search or filter.</p>
          <button type="button" className={`${btnGhost} mt-3`} onClick={clearFilters}>
            Clear search & filters
          </button>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {visiblePrograms.map((p) => (
            <li key={p.id} className="rounded-2xl border border-line bg-surface p-4">
              <div className="flex items-start gap-3">
                <span className="shrink-0 rounded-xl bg-maroon-700 px-3 py-2 font-bold text-white ring-2 ring-gold-500">
                  {p.code}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-ink">
                    {p.title}{' '}
                    <span
                      className={`ml-1 rounded-full px-2 py-0.5 text-xs font-bold ${
                        p.is_published
                          ? 'bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100'
                          : 'bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-100'
                      }`}
                    >
                      {p.is_published ? '● Published' : '● Hidden'}
                    </span>
                    {p.level ? (
                      <span className="ml-1 rounded-full bg-maroon-100 px-2 py-0.5 text-xs font-bold text-maroon-900 dark:bg-maroon-900 dark:text-maroon-100">
                        {p.level}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-sm text-muted">{excerpt(p.description)}</p>
                  <p className="mt-1 text-xs text-muted">Display order: {p.display_order ?? 0}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => startEdit(p)} className={btnGhost}>Edit</button>
                {p.is_published ? (
                  <Link to={`/programs/${p.code}`} className={`${btnGhost} inline-block`}>
                    View public page
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={() => void onDelete(p)}
                  className="ml-auto rounded-lg border border-red-300 bg-surface px-4 py-2 font-semibold text-red-800 hover:border-red-500 dark:text-red-300"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

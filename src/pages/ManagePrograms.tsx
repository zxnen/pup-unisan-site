import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { deleteProgram, fetchAllPrograms, saveProgram } from '../lib/admin'
import type { Program } from '../lib/types'

const LEVELS = ['Undergraduate', 'Diploma', 'Graduate']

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

  async function reload() {
    setPrograms(await fetchAllPrograms())
  }

  useEffect(() => {
    if (!user) return
    reload().then(() => setLoaded(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  if (loading || !loaded) return <p className="text-black">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.role !== 'admin') {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">Manage programs</h1>
        <p className="text-black">Only the admin can manage programs.</p>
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

  if (editing !== null) {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">{editing === 'new' ? 'Add a program' : 'Edit program'}</h1>
        <form onSubmit={onSave}>
          <label htmlFor="pg-code" className="mt-3 block font-semibold">Code *</label>
          <input id="pg-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. BSIT" className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black" />
          <label htmlFor="pg-title" className="mt-3 block font-semibold">Title *</label>
          <input id="pg-title" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black" />
          <label htmlFor="pg-desc" className="mt-3 block font-semibold">Description</label>
          <textarea id="pg-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={8} placeholder="Full program description shown on the program page. Separate paragraphs with a blank line." className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black" />
          <label htmlFor="pg-level" className="mt-3 block font-semibold">Level</label>
          <select id="pg-level" value={level} onChange={(e) => setLevel(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black">
            {LEVELS.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
          <label htmlFor="pg-order" className="mt-3 block font-semibold">Display order</label>
          <input id="pg-order" type="number" value={order} onChange={(e) => setOrder(Number(e.target.value))} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black" />
          <label className="mt-3 block text-black">
            <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="mr-2" />
            Published (shown on the public Programs page)
          </label>
          {error ? <p className="mt-2 text-red-800">{error}</p> : null}
          <div className="mt-4 flex gap-2">
            <button type="submit" className="rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white">Save program</button>
            <button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-gray-300 bg-white px-5 py-3 font-semibold text-black">Cancel</button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl">Manage programs</h1>
      {notice ? <p className="mt-3 text-sm text-black">{notice}</p> : null}
      <button type="button" onClick={startNew} className="mt-3 rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white">
        Add a program
      </button>
      <ul className="mt-4 space-y-3">
        {programs.map((p) => (
          <li key={p.id} className="rounded-xl border border-gray-300 bg-white/65 p-4">
            <p className="font-semibold text-black">
              {p.code} — {p.title}{' '}
              <span className="font-normal text-black/70">
                · {p.level} · {p.is_published ? 'Published' : 'Hidden'}
              </span>
            </p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => startEdit(p)} className="rounded-lg border border-gray-300 bg-white px-3 py-2 font-semibold text-black">Edit</button>
              <button type="button" onClick={() => void onDelete(p)} className="rounded-lg border border-red-300 bg-white px-3 py-2 font-semibold text-red-800">Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { deleteAnnouncement, fetchAllAnnouncements, saveAnnouncement } from '../lib/admin'
import type { Announcement } from '../lib/types'

function formatDate(d: string | null | undefined): string {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
}

/** /dashboard/announcements — admin + Lead Manager + Managers. */
export default function ManageAnnouncements() {
  const { user, profile, loading } = useAuth()
  const [items, setItems] = useState<Announcement[]>([])
  const [loaded, setLoaded] = useState(false)
  const [editing, setEditing] = useState<Announcement | 'new' | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [isPublished, setIsPublished] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function reload() {
    setItems(await fetchAllAnnouncements())
  }

  useEffect(() => {
    if (!user) return
    reload().then(() => setLoaded(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  if (loading || !loaded) return <p className="text-black">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.role !== 'admin' && profile.role !== 'lead_manager' && profile.role !== 'manager') {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">Manage announcements</h1>
        <p className="text-black">Only staff can manage announcements.</p>
      </div>
    )
  }

  function startNew() {
    setEditing('new')
    setTitle('')
    setContent('')
    setIsPublished(true)
    setError('')
  }

  function startEdit(a: Announcement) {
    setEditing(a)
    setTitle(a.title)
    setContent(a.content)
    setIsPublished(a.is_published)
    setError('')
  }

  async function onSave(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || !content.trim()) {
      setError('Title and content are required.')
      return
    }
    const result = await saveAnnouncement(editing === 'new' ? null : (editing as Announcement).id, {
      title,
      content,
      is_published: isPublished,
    })
    if (!result.ok) {
      setError(result.message ?? 'Could not save the announcement.')
      return
    }
    setNotice(isPublished ? 'Announcement published.' : 'Announcement saved as unpublished.')
    setEditing(null)
    await reload()
  }

  async function onToggle(a: Announcement) {
    const result = await saveAnnouncement(a.id, { title: a.title, content: a.content, is_published: !a.is_published })
    setNotice(result.ok ? (a.is_published ? 'Announcement unpublished.' : 'Announcement published.') : result.message ?? 'Could not change the announcement.')
    await reload()
  }

  async function onDelete(a: Announcement) {
    const ok = window.confirm(`Delete the announcement “${a.title}”?`)
    if (!ok) return
    const result = await deleteAnnouncement(a.id)
    setNotice(result.ok ? 'Announcement deleted.' : result.message ?? 'Could not delete the announcement.')
    await reload()
  }

  if (editing !== null) {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">{editing === 'new' ? 'Post an announcement' : 'Edit announcement'}</h1>
        <form onSubmit={onSave}>
          <label htmlFor="an-title" className="mt-3 block font-semibold">Title *</label>
          <input id="an-title" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black" />
          <label htmlFor="an-content" className="mt-3 block font-semibold">Content *</label>
          <textarea id="an-content" value={content} onChange={(e) => setContent(e.target.value)} rows={6} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black" />
          <label className="mt-3 block text-black">
            <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="mr-2" />
            Published (shown on the public Announcements page)
          </label>
          {error ? <p className="mt-2 text-red-800">{error}</p> : null}
          <div className="mt-4 flex gap-2">
            <button type="submit" className="rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white">Save announcement</button>
            <button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-gray-300 bg-white px-5 py-3 font-semibold text-black">Cancel</button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl">Manage announcements</h1>
      {notice ? <p className="mt-3 text-sm text-black">{notice}</p> : null}
      <button type="button" onClick={startNew} className="mt-3 rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white">
        Post an announcement
      </button>
      <ul className="mt-4 space-y-3">
        {items.map((a) => (
          <li key={a.id} className="rounded-xl border border-gray-300 bg-white/65 p-4">
            <p className="font-semibold text-black">
              {a.title}{' '}
              <span className="font-normal text-black/70">
                · {a.is_published ? `Published — ${formatDate(a.published_at)}` : 'Unpublished'} · {formatDate(a.created_at)}
              </span>
            </p>
            <p className="text-black">{a.content}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={() => startEdit(a)} className="rounded-lg border border-gray-300 bg-white px-3 py-2 font-semibold text-black">Edit</button>
              <button type="button" onClick={() => void onToggle(a)} className="rounded-lg border border-gray-300 bg-white px-3 py-2 font-semibold text-black">
                {a.is_published ? 'Unpublish' : 'Publish'}
              </button>
              <button type="button" onClick={() => void onDelete(a)} className="rounded-lg border border-red-300 bg-white px-3 py-2 font-semibold text-red-800">Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

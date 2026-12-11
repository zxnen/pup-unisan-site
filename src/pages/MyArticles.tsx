import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import RichTextEditor from '../components/RichTextEditor'
import SuccessModal from '../components/SuccessModal'
import { useAuth } from '../lib/auth'
import {
  BODY_MAX,
  bodyTextLength,
  deleteArticle,
  fetchOwnArticles,
  saveArticle,
  setPublished,
  type ArticleForm,
} from '../lib/articles'
import type { Article } from '../lib/types'

/** Random confirmation code for delete (accidental-deletion protection).
 *  A new code is generated every time the delete window opens; the
 *  Delete button stays disabled until the user types it exactly. */
function makeDeleteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

function formatDate(d: string | null | undefined): string {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
}

/** /dashboard/articles — faculty write, edit, publish, unpublish, and
 *  delete their OWN articles. Published articles go live immediately —
 *  no admin approval. */
export default function MyArticles() {
  const { user, profile, loading } = useAuth()
  const [articles, setArticles] = useState<Article[]>([])
  const [loaded, setLoaded] = useState(false)
  const [editing, setEditing] = useState<Article | 'new' | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('')
  const [body, setBody] = useState('')
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Article | null>(null)
  const [deleteCode, setDeleteCode] = useState('')
  const [deleteInput, setDeleteInput] = useState('')
  const [deleteBusy, setDeleteBusy] = useState(false)

  async function reload() {
    if (!user) return
    setArticles(await fetchOwnArticles(user.id))
  }

  useEffect(() => {
    if (!user) return
    reload().then(() => setLoaded(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  if (loading || !loaded) return <p className="text-black">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.role !== 'faculty') {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">My articles</h1>
        <p className="text-black">
          This page is for faculty. Your account ({profile.role}) has no articles of its own.
        </p>
      </div>
    )
  }

  function startNew() {
    setEditing('new')
    setTitle('')
    setCategory('')
    setBody('')
    setCoverFile(null)
    setCoverPreview(null)
    setError('')
  }

  function startEdit(a: Article) {
    setEditing(a)
    setTitle(a.title)
    setCategory(a.category ?? '')
    setBody(a.body)
    setCoverFile(null)
    setCoverPreview(a.cover_image_url ?? null)
    setError('')
  }

  function onCoverChange(file: File | null) {
    setCoverFile(file)
    if (file) {
      const reader = new FileReader()
      reader.onload = () => setCoverPreview(String(reader.result))
      reader.readAsDataURL(file)
    } else {
      setCoverPreview(null)
    }
  }

  async function onSave(e: FormEvent, publish: boolean) {
    e.preventDefault()
    setError('')
    if (!title.trim()) {
      setError('Give the article a title.')
      return
    }
    if (bodyTextLength(body) > BODY_MAX) {
      setError(`The article body is over ${BODY_MAX} characters. Shorten it before saving.`)
      return
    }
    if (!user || editing === null) return
    setBusy(true)
    const form: ArticleForm = { title, body, category }
    const result = await saveArticle(
      user.id,
      editing === 'new' ? null : editing.id,
      form,
      coverFile,
      editing === 'new' ? null : editing.cover_image_url ?? null,
      publish,
      editing === 'new' ? null : editing.published_at ?? null,
    )
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setSaved(publish ? 'Article published' : 'Draft saved')
    setEditing(null)
    await reload()
  }

  async function onTogglePublish(a: Article) {
    const result = await setPublished(a.id, !a.is_published)
    if (!result.ok) {
      setError(result.message ?? 'Could not change the article status.')
      return
    }
    setSaved(a.is_published ? 'Article unpublished' : 'Article published')
    await reload()
  }

  function openDelete(a: Article) {
    setDeleting(a)
    setDeleteCode(makeDeleteCode())
    setDeleteInput('')
  }

  async function onDelete() {
    if (!deleting || deleteInput !== deleteCode) return
    setDeleteBusy(true)
    const result = await deleteArticle(deleting.id)
    setDeleteBusy(false)
    if (!result.ok) {
      setError(result.message ?? 'Could not delete the article.')
      return
    }
    setDeleting(null)
    setSaved('Article deleted')
    await reload()
  }

  if (editing !== null) {
    return (
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl">{editing === 'new' ? 'Write a new article' : 'Edit article'}</h1>
        <form onSubmit={(e) => void onSave(e, true)}>
          <label htmlFor="art-title" className="mt-3 block font-semibold">
            Title *
          </label>
          <input
            id="art-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
          />

          <label htmlFor="art-category" className="mt-3 block font-semibold">
            Category <span className="font-normal">(optional)</span>
          </label>
          <input
            id="art-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g. Announcement, Research, Campus Life"
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
          />

          <label htmlFor="art-cover" className="mt-3 block font-semibold">
            Cover image <span className="font-normal">(optional)</span>
          </label>
          {coverPreview ? (
            <img src={coverPreview} alt="Article cover preview" className="mb-2 max-h-48 rounded-lg object-cover" />
          ) : null}
          <input
            id="art-cover"
            type="file"
            accept="image/*"
            onChange={(e) => onCoverChange(e.target.files?.[0] ?? null)}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
          />

          <label className="mt-3 block font-semibold">Body *</label>
          <RichTextEditor value={body} onChange={setBody} />

          {error ? (
            <p className="mt-3 rounded-lg bg-red-50 p-3 text-red-800" role="alert">
              {error}
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white disabled:opacity-60"
            >
              {busy ? 'Saving…' : editing !== 'new' && editing.is_published ? 'Save changes' : 'Publish'}
            </button>
            {editing === 'new' || !editing.is_published ? (
              <button
                type="button"
                disabled={busy}
                onClick={(e) => void onSave(e as unknown as FormEvent, false)}
                className="rounded-lg border border-gray-300 bg-white px-5 py-3 font-semibold text-black disabled:opacity-60"
              >
                Save as draft
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-lg border border-gray-300 bg-white px-5 py-3 font-semibold text-black"
            >
              Cancel
            </button>
          </div>
          <p className="text-sm text-black/70">
            Publishing makes the article live on the public Articles page immediately — no admin
            approval.
          </p>
        </form>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl">My articles</h1>
      <p className="text-black">
        Write, publish, and unpublish your own articles. Published articles go live immediately.
      </p>
      <button
        type="button"
        onClick={startNew}
        className="mt-3 rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white"
      >
        Write a new article
      </button>

      {error ? (
        <p className="mt-3 rounded-lg bg-red-50 p-3 text-red-800" role="alert">
          {error}
        </p>
      ) : null}

      {articles.length === 0 ? (
        <p className="mt-4 text-black">You have no articles yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {articles.map((a) => (
            <li key={a.id} className="rounded-xl border border-gray-300 bg-white/65 p-4">
              <h2 className="text-xl">{a.title}</h2>
              <p className="text-sm text-black/70">
                {a.is_published ? `Published — ${formatDate(a.published_at)}` : 'Draft'} ·{' '}
                {a.category ?? 'No category'} · Updated {formatDate(a.updated_at)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => startEdit(a)}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-2 font-semibold text-black"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void onTogglePublish(a)}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-2 font-semibold text-black"
                >
                  {a.is_published ? 'Unpublish' : 'Publish'}
                </button>
                <button
                  type="button"
                  onClick={() => openDelete(a)}
                  className="rounded-lg border border-red-300 bg-white px-3 py-2 font-semibold text-red-800"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {saved ? (
        <SuccessModal title={saved} message="Your articles list is up to date." buttonText="Done" onClose={() => setSaved(null)} />
      ) : null}

      {deleting ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Delete article"
        >
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-2xl">Delete this article?</h2>
            <p className="mt-2 text-black">
              “{deleting.title}” will be permanently deleted. This cannot be undone.
            </p>
            <p className="mt-3 text-black">
              To confirm, type this code exactly:{' '}
              <strong className="select-all text-lg tracking-widest">{deleteCode}</strong>
            </p>
            <input
              value={deleteInput}
              onChange={(e) => setDeleteInput(e.target.value)}
              placeholder="Type the code here"
              autoComplete="off"
              className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
            />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                disabled={deleteBusy || deleteInput !== deleteCode}
                onClick={() => void onDelete()}
                className="flex-1 rounded-lg bg-red-800 px-5 py-3 font-semibold text-white disabled:opacity-40"
              >
                {deleteBusy ? 'Deleting…' : 'Delete article'}
              </button>
              <button
                type="button"
                onClick={() => setDeleting(null)}
                className="flex-1 rounded-lg border border-gray-300 bg-white px-5 py-3 font-semibold text-black"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

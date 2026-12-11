import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import RichTextEditor from '../components/RichTextEditor'
import SuccessModal from '../components/SuccessModal'
import { useAuth } from '../lib/auth'
import {
  BODY_MAX,
  bodyTextLength,
  deleteArticle,
  fetchArticleEngagement,
  fetchOwnArticles,
  saveArticle,
  setPublished,
  type ArticleEngagement,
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

function excerpt(html: string): string {
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > 180 ? `${text.slice(0, 180)}…` : text
}

const inputClass =
  'w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-ink shadow-sm ' +
  'placeholder:text-muted/60 focus:border-gold-500 focus:outline-none ' +
  'focus:ring-2 focus:ring-gold-500/50 disabled:cursor-not-allowed disabled:opacity-60'
const labelClass = 'block text-sm font-semibold text-ink'
const cardClass = 'rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6'
const primaryBtn =
  'rounded-lg bg-maroon-700 px-5 py-3 font-semibold text-white shadow-sm transition ' +
  'hover:bg-maroon-600 focus:outline-none focus:ring-2 focus:ring-gold-500/60 disabled:opacity-60'
const secondaryBtn =
  'rounded-lg border border-line bg-surface px-4 py-2 font-semibold text-ink shadow-sm transition ' +
  'hover:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/60 disabled:opacity-60'

type StatusFilter = 'all' | 'published' | 'drafts'

function StatusBadge({ published }: { published: boolean }) {
  return published ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
      ● Published
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
      ● Draft
    </span>
  )
}

/** /dashboard/articles — faculty write, edit, publish, unpublish, and
 *  delete their OWN articles. Published articles go live immediately —
 *  no admin approval. */
export default function MyArticles() {
  const { user, profile, loading } = useAuth()
  const [articles, setArticles] = useState<Article[]>([])
  const [engagement, setEngagement] = useState<Map<string, ArticleEngagement>>(new Map())
  const [loaded, setLoaded] = useState(false)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [editing, setEditing] = useState<Article | 'new' | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('')
  const [body, setBody] = useState('')
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [initial, setInitial] = useState({ title: '', category: '', body: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Article | null>(null)
  const [deleteCode, setDeleteCode] = useState('')
  const [deleteInput, setDeleteInput] = useState('')
  const [deleteBusy, setDeleteBusy] = useState(false)

  async function reload() {
    if (!user) return
    const rows = await fetchOwnArticles(user.id)
    setArticles(rows)
    setEngagement(await fetchArticleEngagement(rows.map((a) => a.id)))
  }

  useEffect(() => {
    if (!user) return
    reload().then(() => setLoaded(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const publishedCount = articles.filter((a) => a.is_published).length
  const draftCount = articles.length - publishedCount
  const totalReactions = [...engagement.values()].reduce((n, e) => n + e.reactions, 0)
  const totalComments = [...engagement.values()].reduce((n, e) => n + e.comments, 0)

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return articles.filter((a) => {
      if (filter === 'published' && !a.is_published) return false
      if (filter === 'drafts' && a.is_published) return false
      if (!q) return true
      return (
        a.title.toLowerCase().includes(q) ||
        (a.category ?? '').toLowerCase().includes(q) ||
        excerpt(a.body).toLowerCase().includes(q)
      )
    })
  }, [articles, search, filter])

  const dirty =
    editing !== null &&
    (title !== initial.title || category !== initial.category || body !== initial.body || coverFile !== null)

  if (loading || !loaded) return <p className="py-10 text-center text-muted">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  // Admin has no faculty profile/articles (Ian, Dec 11) — back to dashboard.
  if (profile?.role === 'admin') return <Navigate to="/dashboard" replace />
  if (profile && profile.role !== 'faculty') {
    return (
      <div className="mx-auto max-w-2xl">
        <p className="text-sm font-semibold tracking-widest text-maroon-700 uppercase dark:text-gold-300">
          Faculty only
        </p>
        <h1 className="mt-1 text-3xl">My articles</h1>
        <div className={`${cardClass} mt-6`}>
          <p className="text-muted">
            This page is for faculty. Your account ({profile.role}) has no articles of its own.
          </p>
        </div>
      </div>
    )
  }

  function startNew() {
    setEditing('new')
    setTitle('')
    setCategory('')
    setBody('')
    setInitial({ title: '', category: '', body: '' })
    setCoverFile(null)
    setCoverPreview(null)
    setError('')
  }

  function startEdit(a: Article) {
    setEditing(a)
    setTitle(a.title)
    setCategory(a.category ?? '')
    setBody(a.body)
    setInitial({ title: a.title, category: a.category ?? '', body: a.body })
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
    const isPublished = editing !== 'new' && editing.is_published
    return (
      <div className="mx-auto max-w-4xl pb-24">
        <button
          type="button"
          onClick={() => setEditing(null)}
          className="text-sm font-semibold text-maroon-700 hover:underline dark:text-gold-300"
        >
          ← Back to my articles
        </button>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl">{editing === 'new' ? 'Write a new article' : 'Edit article'}</h1>
          {editing !== 'new' ? <StatusBadge published={isPublished} /> : null}
          {dirty ? (
            <span className="text-sm font-medium text-amber-700 dark:text-amber-300">
              ● Unsaved changes
            </span>
          ) : null}
        </div>
        <p className="mt-2 text-muted">
          Publishing makes the article live on the public Articles page immediately — no admin
          approval.
        </p>

        <form onSubmit={(e) => void onSave(e, true)} className="mt-6 space-y-5">
          <section className={cardClass}>
            <label htmlFor="art-title" className={labelClass}>
              Title <span className="text-maroon-700 dark:text-gold-300">*</span>
            </label>
            <input
              id="art-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Give your article a clear title"
              disabled={busy}
              className={`${inputClass} mt-1.5 text-lg font-semibold`}
            />

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="art-category" className={labelClass}>
                  Category <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="art-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="e.g. Announcement, Research, Campus Life"
                  disabled={busy}
                  className={`${inputClass} mt-1.5`}
                />
              </div>
              <div>
                <label htmlFor="art-cover" className={labelClass}>
                  Cover image <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="art-cover"
                  type="file"
                  accept="image/*"
                  disabled={busy}
                  onChange={(e) => onCoverChange(e.target.files?.[0] ?? null)}
                  className={`${inputClass} mt-1.5 file:mr-3 file:rounded-lg file:border-0 file:bg-maroon-700 file:px-3 file:py-1.5 file:font-semibold file:text-white`}
                />
              </div>
            </div>

            {coverPreview ? (
              <figure className="mt-5 overflow-hidden rounded-2xl border border-line">
                <img
                  src={coverPreview}
                  alt="Article cover preview"
                  className="max-h-64 w-full object-cover"
                />
                <figcaption className="bg-paper/60 px-4 py-2 text-sm text-muted dark:bg-black/20">
                  Cover preview{coverFile ? ' — uploads when you save' : ''}
                </figcaption>
              </figure>
            ) : null}
          </section>

          <section className={cardClass}>
            <label className={labelClass}>
              Body <span className="text-maroon-700 dark:text-gold-300">*</span>
            </label>
            <div className="mt-2">
              <RichTextEditor value={body} onChange={setBody} />
            </div>
          </section>

          {error ? (
            <p
              className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
              role="alert"
            >
              {error}
            </p>
          ) : null}

          <div className="sticky bottom-4 z-20 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface/95 p-4 shadow-lg backdrop-blur">
            <p className="mr-auto text-sm text-muted" role="status">
              {busy
                ? 'Saving…'
                : dirty
                  ? '● Unsaved changes'
                  : isPublished
                    ? 'Published — edits go live when you save.'
                    : 'Draft — only you can see this.'}
            </p>
            <button
              type="button"
              onClick={() => setEditing(null)}
              disabled={busy}
              className={secondaryBtn}
            >
              Cancel
            </button>
            {editing === 'new' || !editing.is_published ? (
              <button
                type="button"
                disabled={busy}
                onClick={(e) => void onSave(e as unknown as FormEvent, false)}
                className={`${secondaryBtn} px-5 py-3`}
              >
                Save as draft
              </button>
            ) : null}
            <button type="submit" disabled={busy} className={primaryBtn}>
              {busy ? 'Saving…' : isPublished ? 'Save changes' : 'Publish'}
            </button>
          </div>
        </form>
      </div>
    )
  }

  const stats: { label: string; value: number }[] = [
    { label: 'Published', value: publishedCount },
    { label: 'Drafts', value: draftCount },
    { label: 'Reactions', value: totalReactions },
    { label: 'Comments', value: totalComments },
  ]

  const filterTabs: { key: StatusFilter; label: string }[] = [
    { key: 'all', label: `All (${articles.length})` },
    { key: 'published', label: `Published (${publishedCount})` },
    { key: 'drafts', label: `Drafts (${draftCount})` },
  ]

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-widest text-maroon-700 uppercase dark:text-gold-300">
            Faculty writing
          </p>
          <h1 className="mt-1 text-3xl">My articles</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Write, publish, and unpublish your own articles. Published articles go live
            immediately.
          </p>
        </div>
        <button type="button" onClick={startNew} className={primaryBtn}>
          ✎ New article
        </button>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
            <p className="font-serif text-3xl font-bold text-maroon-700 dark:text-gold-300">
              {s.value}
            </p>
            <p className="mt-1 text-sm font-medium text-muted">{s.label}</p>
          </div>
        ))}
      </div>

      {error ? (
        <p
          className="mt-5 rounded-xl border border-red-300 bg-red-50 p-4 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      {articles.length > 0 ? (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="flex rounded-xl border border-line bg-surface p-1 shadow-sm" role="tablist" aria-label="Filter by status">
            {filterTabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={filter === t.key}
                onClick={() => setFilter(t.key)}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-gold-500/60 ${
                  filter === t.key
                    ? 'bg-maroon-700 text-white'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, category, or text…"
            aria-label="Search my articles"
            className={`${inputClass} min-w-52 flex-1 sm:max-w-xs`}
          />
        </div>
      ) : null}

      {articles.length === 0 ? (
        <div className={`${cardClass} mt-6 py-14 text-center`}>
          <p className="text-5xl" aria-hidden="true">
            ✎
          </p>
          <h2 className="mt-4 text-2xl">No articles yet</h2>
          <p className="mx-auto mt-2 max-w-md text-muted">
            Share an announcement, a research update, or a story from your class. Your first
            article can start as a draft — publish it whenever you are ready.
          </p>
          <button type="button" onClick={startNew} className={`${primaryBtn} mt-6`}>
            Write your first article
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className={`${cardClass} mt-6 py-10 text-center`}>
          <p className="text-muted">No articles match your search or filter.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('')
              setFilter('all')
            }}
            className={`${secondaryBtn} mt-4`}
          >
            Clear search and filter
          </button>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {visible.map((a) => {
            const eng = engagement.get(a.id) ?? { reactions: 0, comments: 0 }
            return (
              <li
                key={a.id}
                className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition hover:border-gold-500/70"
              >
                <div className="flex flex-col sm:flex-row">
                  {a.cover_image_url ? (
                    <img
                      src={a.cover_image_url}
                      alt=""
                      className="h-40 w-full shrink-0 object-cover sm:h-auto sm:w-52"
                    />
                  ) : (
                    <div
                      className="grid h-24 w-full shrink-0 place-items-center bg-maroon-700 font-serif text-4xl font-bold text-gold-300 sm:h-auto sm:w-52"
                      aria-hidden="true"
                    >
                      {a.title.trim().charAt(0).toUpperCase() || '✎'}
                    </div>
                  )}
                  <div className="min-w-0 flex-1 p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge published={a.is_published} />
                      {a.category ? (
                        <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-muted">
                          {a.category}
                        </span>
                      ) : null}
                      <span className="text-sm text-muted">
                        {a.is_published
                          ? `Published ${formatDate(a.published_at)}`
                          : `Updated ${formatDate(a.updated_at)}`}
                      </span>
                    </div>
                    <h2 className="mt-2 truncate text-xl">{a.title}</h2>
                    <p className="mt-1 line-clamp-2 text-muted">{excerpt(a.body) || 'No body text yet.'}</p>
                    <p className="mt-2 text-sm text-muted">
                      {eng.reactions} reaction{eng.reactions === 1 ? '' : 's'} · {eng.comments}{' '}
                      comment{eng.comments === 1 ? '' : 's'}
                      {a.is_published ? ` · Updated ${formatDate(a.updated_at)}` : ''}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" onClick={() => startEdit(a)} className={secondaryBtn}>
                        Edit
                      </button>
                      {a.is_published ? (
                        <Link
                          to={`/articles/${a.id}`}
                          className={`${secondaryBtn} no-underline`}
                        >
                          View
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => void onTogglePublish(a)}
                        className={
                          a.is_published
                            ? secondaryBtn
                            : 'rounded-lg bg-maroon-700 px-4 py-2 font-semibold text-white shadow-sm transition hover:bg-maroon-600 focus:outline-none focus:ring-2 focus:ring-gold-500/60'
                        }
                      >
                        {a.is_published ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openDelete(a)}
                        className="ml-auto rounded-lg border border-red-300 bg-surface px-4 py-2 font-semibold text-red-800 transition hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-400/60 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/40"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            )
          })}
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
          <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-xl">
            <h2 className="text-2xl">Delete this article?</h2>
            <p className="mt-2 text-muted">
              “{deleting.title}” will be permanently deleted. This cannot be undone.
            </p>
            <p className="mt-3 text-ink">
              To confirm, type this code exactly:{' '}
              <strong className="rounded-lg bg-paper px-2 py-1 text-lg tracking-widest select-all dark:bg-black/30">
                {deleteCode}
              </strong>
            </p>
            <input
              value={deleteInput}
              onChange={(e) => setDeleteInput(e.target.value)}
              placeholder="Type the code here"
              autoComplete="off"
              className={`${inputClass} mt-3`}
            />
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                disabled={deleteBusy || deleteInput !== deleteCode}
                onClick={() => void onDelete()}
                className="flex-1 rounded-lg bg-red-800 px-5 py-3 font-semibold text-white transition hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-400/60 disabled:opacity-40"
              >
                {deleteBusy ? 'Deleting…' : 'Delete article'}
              </button>
              <button
                type="button"
                onClick={() => setDeleting(null)}
                className={`${secondaryBtn} flex-1 px-5 py-3`}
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

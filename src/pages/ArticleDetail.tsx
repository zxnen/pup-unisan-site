import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Comments from '../components/Comments'
import Reactions from '../components/Reactions'
import { useAuth } from '../lib/auth'
import { fetchPublishedArticle, setPublished } from '../lib/articles'
import type { Article } from '../lib/types'

function formatDate(d: string | null | undefined): string {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
}

/** Public single article — published only. The body is HTML from the
 *  rich-text editor, written by the faculty author (not public input).
 *  Comments and reactions arrive in Step 8. */
export default function ArticleDetail() {
  const { id } = useParams<{ id: string }>()
  const { profile } = useAuth()
  const [article, setArticle] = useState<Article | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [adminNotice, setAdminNotice] = useState('')

  useEffect(() => {
    if (!id) return
    fetchPublishedArticle(id).then((row) => {
      setArticle(row)
      setLoaded(true)
    })
  }, [id])

  if (!loaded) return <p className="p-6 text-black">Loading…</p>
  if (!article) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-3xl">Article not found</h1>
        <p className="text-black">
          This article may have been unpublished. <Link to="/articles">Back to Articles</Link>
        </p>
      </div>
    )
  }

  return (
    <article className="mx-auto max-w-3xl px-4 py-8">
      {article.cover_image_url ? (
        <img src={article.cover_image_url} alt="" className="mb-4 max-h-80 w-full rounded-xl object-cover" />
      ) : null}
      <h1 className="text-3xl md:text-4xl">{article.title}</h1>
      <p className="text-black/70">
        {article.author_name ?? 'PUP Unisan'}
        {article.author_position ? ` — ${article.author_position}` : ''} ·{' '}
        {formatDate(article.published_at)}
        {article.category ? ` · ${article.category}` : ''}
      </p>
      {/* Body is HTML produced by the faculty author's rich-text editor. */}
      <div
        className="mt-4 text-black [&_a]:text-[#6e1124] [&_a]:underline [&_h2]:text-2xl [&_h2]:mt-6 [&_h3]:text-xl [&_h3]:mt-4 [&_li]:ml-5 [&_p]:my-3 [&_ul]:list-disc [&_ol]:list-decimal"
        dangerouslySetInnerHTML={{ __html: article.body }}
      />
      {profile?.role === 'admin' ? (
        <div className="mt-4 rounded-xl border border-gray-300 bg-white/65 p-4">
          <p className="font-semibold text-black">Admin tools</p>
          <button
            type="button"
            onClick={async () => {
              const result = await setPublished(article.id, false)
              setAdminNotice(
                result.ok
                  ? 'This article is now unpublished — it is hidden from the public.'
                  : result.message ?? 'Could not unpublish the article.',
              )
            }}
            className="mt-2 rounded-lg border border-red-300 bg-white px-3 py-2 font-semibold text-red-800"
          >
            Unpublish this article
          </button>
          {adminNotice ? <p className="mt-2 text-sm text-black">{adminNotice}</p> : null}
        </div>
      ) : null}
      <Reactions targetType="article" targetId={article.id} />
      <Comments targetType="article" targetId={article.id} authorId={article.author_id} />
      <p className="mt-8">
        <Link to="/articles">← Back to Articles</Link>
      </p>
    </article>
  )
}

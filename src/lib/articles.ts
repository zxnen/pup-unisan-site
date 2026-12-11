import { logActivity } from './activity'
import { supabase } from './supabase'
import type { Article } from './types'

export const BODY_MAX = 10000

export type ArticleForm = {
  title: string
  body: string
  category: string
}

// Articles link to auth.users (author_id), not directly to the faculty
// table, so there is no PostgREST join to the faculty row. Author names
// are attached with a second query on faculty.auth_user_id instead.
async function attachAuthors(rows: Article[]): Promise<Article[]> {
  if (!supabase || rows.length === 0) return rows
  const ids = [...new Set(rows.map((r) => r.author_id))]
  const { data } = await supabase
    .from('faculty')
    .select('id, auth_user_id, name, position, department, photo_url')
    .in('auth_user_id', ids)
  const byId = new Map(
    (
      (data ?? []) as {
        id: string
        auth_user_id: string
        name: string
        position: string
        department: string
        photo_url: string | null
      }[]
    ).map((f) => [f.auth_user_id, f]),
  )
  return rows.map((r) => ({
    ...r,
    author_name: byId.get(r.author_id)?.name ?? null,
    author_position: byId.get(r.author_id)?.position ?? null,
    author_department: byId.get(r.author_id)?.department ?? null,
    author_photo_url: byId.get(r.author_id)?.photo_url ?? null,
    author_faculty_id: byId.get(r.author_id)?.id ?? null,
  }))
}

const SELECT =
  'id, author_id, title, body, category, cover_image_url, is_published, published_at, created_at, updated_at'

export async function fetchPublishedArticles(): Promise<Article[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('articles')
    .select(SELECT)
    .eq('is_published', true)
    .order('published_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
  if (error || !data) return []
  return attachAuthors(data as Article[])
}

export async function fetchPublishedArticle(id: string): Promise<Article | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('articles')
    .select(SELECT)
    .eq('id', id)
    .eq('is_published', true)
    .maybeSingle()
  if (error || !data) return null
  return (await attachAuthors([data as Article]))[0] ?? null
}

/** Published articles by one author (faculty profile feed). */
export async function fetchPublishedArticlesByAuthor(authorId: string): Promise<Article[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('articles')
    .select(SELECT)
    .eq('author_id', authorId)
    .eq('is_published', true)
    .order('published_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
  if (error || !data) return []
  return data as Article[]
}

/** Published-article count per author (auth user id), one bulk query.
 *  Used by the public Faculty directory cards. Missing data = empty map. */
export async function fetchPublishedArticleCounts(): Promise<Map<string, number>> {
  const out = new Map<string, number>()
  if (!supabase) return out
  const { data, error } = await supabase
    .from('articles')
    .select('author_id')
    .eq('is_published', true)
  if (error || !data) return out
  for (const r of data as { author_id: string }[]) {
    out.set(r.author_id, (out.get(r.author_id) ?? 0) + 1)
  }
  return out
}

export type ArticleEngagement = { reactions: number; comments: number }

/** Reaction + visible-comment counts for a set of articles, in two
 *  bulk queries. Missing/blocked data counts as zero. */
export async function fetchArticleEngagement(
  articleIds: string[],
): Promise<Map<string, ArticleEngagement>> {
  const out = new Map<string, ArticleEngagement>()
  if (!supabase || articleIds.length === 0) return out
  for (const id of articleIds) out.set(id, { reactions: 0, comments: 0 })
  const [{ data: reactionRows }, { data: commentRows }] = await Promise.all([
    supabase
      .from('reactions')
      .select('target_id')
      .eq('target_type', 'article')
      .in('target_id', articleIds),
    supabase
      .from('comments')
      .select('target_id')
      .eq('target_type', 'article')
      .eq('status', 'visible')
      .in('target_id', articleIds),
  ])
  for (const r of (reactionRows ?? []) as { target_id: string }[]) {
    const entry = out.get(r.target_id)
    if (entry) entry.reactions += 1
  }
  for (const c of (commentRows ?? []) as { target_id: string }[]) {
    const entry = out.get(c.target_id)
    if (entry) entry.comments += 1
  }
  return out
}

export async function fetchOwnArticles(userId: string): Promise<Article[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('articles')
    .select('id, author_id, title, body, category, cover_image_url, is_published, published_at, created_at, updated_at')
    .eq('author_id', userId)
    .order('updated_at', { ascending: false })
  if (error || !data) return []
  return data as Article[]
}

export async function uploadCover(userId: string, file: File): Promise<string> {
  if (!supabase) throw new Error('Supabase is not connected.')
  const ext = file.name.split('.').pop()?.toLowerCase() ?? 'jpg'
  const path = `${userId}/${Date.now()}.${ext}`
  const { error } = await supabase.storage.from('article-covers').upload(path, file, {
    contentType: file.type,
  })
  if (error) throw new Error(error.message)
  const { data } = supabase.storage.from('article-covers').getPublicUrl(path)
  return data.publicUrl
}

export type SaveArticleResult = { ok: true; id: string } | { ok: false; message: string }

export async function saveArticle(
  userId: string,
  existingId: string | null,
  form: ArticleForm,
  coverFile: File | null,
  currentCoverUrl: string | null,
  publish: boolean,
  existingPublishedAt: string | null = null,
): Promise<SaveArticleResult> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  try {
    let coverUrl = currentCoverUrl
    if (coverFile) coverUrl = await uploadCover(userId, coverFile)
    const row = {
      author_id: userId,
      title: form.title.trim(),
      body: form.body,
      category: form.category.trim() || null,
      cover_image_url: coverUrl,
      is_published: publish,
      // Keep the original published date when editing an article that
      // is already published; set it only on the first publish.
      published_at: publish ? existingPublishedAt ?? new Date().toISOString() : null,
    }
    if (existingId) {
      const { error } = await supabase.from('articles').update(row).eq('id', existingId)
      if (error) return { ok: false, message: error.message }
      logActivity(publish ? 'article.publish' : 'article.update', 'article', existingId, {
        summary: `${publish ? 'Published' : 'Updated'} article “${row.title}”`,
        title: row.title,
        is_published: publish,
      })
      return { ok: true, id: existingId }
    }
    const { data, error } = await supabase.from('articles').insert(row).select('id').single()
    if (error || !data) return { ok: false, message: error?.message ?? 'Could not save the article.' }
    logActivity(publish ? 'article.publish' : 'article.create', 'article', (data as { id: string }).id, {
      summary: `${publish ? 'Published' : 'Created draft'} article “${row.title}”`,
      title: row.title,
      is_published: publish,
    })
    return { ok: true, id: (data as { id: string }).id }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Could not save the article.' }
  }
}

export async function setPublished(id: string, publish: boolean): Promise<{ ok: boolean; message?: string }> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { error } = await supabase
    .from('articles')
    .update({ is_published: publish, published_at: publish ? new Date().toISOString() : null })
    .eq('id', id)
  if (error) return { ok: false, message: error.message }
  const { data: row } = await supabase.from('articles').select('title').eq('id', id).maybeSingle()
  const title = (row as { title?: string } | null)?.title
  logActivity(publish ? 'article.publish' : 'article.unpublish', 'article', id, {
    summary: `${publish ? 'Published' : 'Unpublished'} article “${title ?? id}”`,
    title: title ?? null,
    is_published: publish,
  })
  return { ok: true }
}

export async function deleteArticle(id: string): Promise<{ ok: boolean; message?: string }> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { data: before } = await supabase.from('articles').select('title').eq('id', id).maybeSingle()
  const { error } = await supabase.from('articles').delete().eq('id', id)
  if (error) return { ok: false, message: error.message }
  const title = (before as { title?: string } | null)?.title
  logActivity('article.delete', 'article', id, {
    summary: `Deleted article “${title ?? id}”`,
    title: title ?? null,
  })
  return { ok: true }
}

/** Plain-text length of the rich-text HTML body (tags don't count). */
export function bodyTextLength(html: string): number {
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().length
}

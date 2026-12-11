import { logActivity } from './activity'
import { supabase } from './supabase'
import type { MediaAsset, SiteSettings } from './types'

/** Site appearance data access (Step 10a). Settings live in the single
 *  site_settings row (id = 1); uploaded logos/banners live in the
 *  public `site-media` Storage bucket and are listed in media_assets
 *  so old versions stay available to switch back to. Nothing here
 *  auto-deletes an old asset — deletion is manual, from the library. */

type Result = { ok: boolean; message?: string }

export const HEADING_FONTS = [
  'Georgia, "Times New Roman", serif',
  '"Times New Roman", Times, serif',
  'Garamond, Georgia, serif',
  'Palatino, "Palatino Linotype", Georgia, serif',
  'system-ui, sans-serif',
  'Arial, Helvetica, sans-serif',
  'Verdana, Geneva, sans-serif',
] as const

export const BODY_FONTS = [
  'system-ui, sans-serif',
  'Arial, Helvetica, sans-serif',
  'Verdana, Geneva, sans-serif',
  'Tahoma, Geneva, sans-serif',
  'Georgia, "Times New Roman", serif',
  '"Times New Roman", Times, serif',
] as const

export async function saveSiteSettings(
  settings: SiteSettings,
  action: 'settings.save' | 'settings.reset' | 'settings.media_switch' = 'settings.save',
  summary = 'Site appearance saved',
): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const row = {
    id: 1,
    logo_url: settings.logo_url ?? null,
    banner_url: settings.banner_url ?? null,
    primary_color: settings.primary_color,
    accent_color: settings.accent_color,
    heading_font: settings.heading_font,
    body_font: settings.body_font,
    site_name: settings.site_name.trim(),
    motto: settings.motto.trim(),
    updated_at: new Date().toISOString(),
  }
  const { error } = await supabase.from('site_settings').upsert(row, { onConflict: 'id' })
  if (error) return { ok: false, message: error.message }
  logActivity(action, 'site_settings', '1', { summary, settings: row })
  return { ok: true }
}

export async function fetchMediaAssets(): Promise<MediaAsset[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('media_assets')
    .select('id, kind, url, storage_path, uploaded_by, created_at')
    .order('created_at', { ascending: false })
  if (error || !data) return []
  return data as MediaAsset[]
}

export async function uploadSiteMedia(
  kind: 'logo' | 'banner',
  file: File,
  userId: string,
): Promise<{ ok: true; asset: MediaAsset } | { ok: false; message: string }> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  if (!file.type.startsWith('image/')) {
    return { ok: false, message: 'Please choose an image file.' }
  }
  const ext = (file.name.split('.').pop() ?? 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png'
  const safeName = file.name
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  const path = `${kind}/${Date.now()}-${safeName || kind}.${ext}`
  const { error: uploadError } = await supabase.storage
    .from('site-media')
    .upload(path, file, { contentType: file.type, upsert: false })
  if (uploadError) return { ok: false, message: uploadError.message }
  const { data: urlData } = supabase.storage.from('site-media').getPublicUrl(path)
  const { data, error } = await supabase
    .from('media_assets')
    .insert({ kind, url: urlData.publicUrl, storage_path: path, uploaded_by: userId })
    .select('id, kind, url, storage_path, uploaded_by, created_at')
    .single()
  if (error || !data) {
    // Keep storage and the library in sync: remove the orphan upload.
    await supabase.storage.from('site-media').remove([path])
    return { ok: false, message: error?.message ?? 'Could not record the upload.' }
  }
  const asset = data as MediaAsset
  logActivity('settings.media_upload', 'media_asset', asset.id, {
    summary: `Uploaded a new ${kind} (${file.name})`,
    kind,
    storage_path: path,
    url: asset.url,
  })
  return { ok: true, asset }
}

/** Manual delete only — never called automatically on upload/switch. */
export async function deleteSiteMedia(asset: MediaAsset): Promise<Result> {
  if (!supabase) return { ok: false, message: 'Supabase is not connected.' }
  const { error: storageError } = await supabase.storage
    .from('site-media')
    .remove([asset.storage_path])
  if (storageError) return { ok: false, message: storageError.message }
  const { error } = await supabase.from('media_assets').delete().eq('id', asset.id)
  if (error) return { ok: false, message: error.message }
  logActivity('settings.media_delete', 'media_asset', asset.id, {
    summary: `Deleted an old ${asset.kind} from the media library`,
    kind: asset.kind,
    storage_path: asset.storage_path,
    url: asset.url,
  })
  return { ok: true }
}

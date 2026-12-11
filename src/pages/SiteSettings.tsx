import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import {
  BODY_FONTS,
  HEADING_FONTS,
  deleteSiteMedia,
  fetchMediaAssets,
  saveSiteSettings,
  uploadSiteMedia,
} from '../lib/settings'
import { DEFAULT_SETTINGS, type MediaAsset, type SiteSettings } from '../lib/types'
import { useThemeControls } from '../theme/ThemeContext'

const inputClass = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black'
const labelClass = 'mt-4 block font-semibold text-black'

function isHexColor(v: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(v.trim())
}

/** /dashboard/settings — admin only (Step 10a, theme editor basics).
 *  Edits preview live across the whole page (header included) via
 *  ThemeContext; leaving without saving reverts. Uploaded logos and
 *  banners stay in the media library — switch back in one click, or
 *  delete an old one manually. Nothing is auto-deleted. */
export default function SiteSettingsPage() {
  const { user, profile, loading } = useAuth()
  const { savedSettings, refreshSettings, setPreview } = useThemeControls()
  const [form, setForm] = useState<SiteSettings | null>(null)
  const [assets, setAssets] = useState<MediaAsset[]>([])
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const logoInput = useRef<HTMLInputElement>(null)
  const bannerInput = useRef<HTMLInputElement>(null)

  // Start from the saved settings once they load.
  useEffect(() => {
    setForm((prev) => prev ?? { ...savedSettings })
  }, [savedSettings])

  useEffect(() => {
    void fetchMediaAssets().then(setAssets)
  }, [])

  // Live preview while editing; revert on unmount (leaving unsaved).
  useEffect(() => {
    if (form) setPreview(form)
  }, [form, setPreview])
  useEffect(() => () => setPreview(null), [setPreview])

  if (loading || !form) return <p className="text-black">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.role !== 'admin') {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">Site appearance</h1>
        <p className="text-black">Only the admin can change the site appearance.</p>
      </div>
    )
  }

  const dirty = JSON.stringify(form) !== JSON.stringify(savedSettings)

  function set<K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev))
  }

  async function persist(
    next: SiteSettings,
    action: 'settings.save' | 'settings.reset' | 'settings.media_switch',
    summary: string,
    okMessage: string,
  ) {
    setBusy(true)
    const result = await saveSiteSettings(next, action, summary)
    setBusy(false)
    if (!result.ok) {
      setNotice(result.message ?? 'Could not save the site appearance.')
      return
    }
    await refreshSettings()
    setForm({ ...next })
    setNotice(okMessage)
  }

  async function onSave() {
    if (!form) return
    if (!isHexColor(form.primary_color) || !isHexColor(form.accent_color)) {
      setNotice('Colors must be hex values like #6e1124.')
      return
    }
    if (!form.site_name.trim() || !form.motto.trim()) {
      setNotice('Site name and motto cannot be empty.')
      return
    }
    await persist(form, 'settings.save', 'Site appearance saved', 'Site appearance saved. Public pages now use it.')
  }

  async function onReset() {
    const ok = window.confirm(
      'Reset to the default maroon/gold theme? Uploaded logos and banners stay in the media library.',
    )
    if (!ok) return
    await persist(
      { ...DEFAULT_SETTINGS, logo_url: null, banner_url: null },
      'settings.reset',
      'Site appearance reset to default (maroon/gold)',
      'Back to the default maroon/gold theme.',
    )
  }

  async function onUpload(kind: 'logo' | 'banner', e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !user || !form) return
    setBusy(true)
    const result = await uploadSiteMedia(kind, file, user.id)
    setBusy(false)
    if (!result.ok) {
      setNotice(result.message)
      return
    }
    setAssets((prev) => [result.asset, ...prev])
    // Apply the new image right away (still part of the form until Save
    // for colors/fonts; the switch itself is saved immediately).
    const next = { ...form, [kind === 'logo' ? 'logo_url' : 'banner_url']: result.asset.url }
    await persist(
      next,
      'settings.media_switch',
      `Switched the site ${kind} to a newly uploaded image`,
      `New ${kind} uploaded and applied. The old one stays in the library below.`,
    )
  }

  async function onSwitch(kind: 'logo' | 'banner', url: string | null) {
    if (!form) return
    const next = { ...form, [kind === 'logo' ? 'logo_url' : 'banner_url']: url }
    await persist(
      next,
      'settings.media_switch',
      url ? `Switched the site ${kind} to a library image` : `Cleared the site ${kind} back to the built-in default`,
      url ? `Site ${kind} switched.` : `Site ${kind} is back to the built-in default.`,
    )
  }

  async function onDeleteAsset(asset: MediaAsset) {
    const inUse = asset.url === form?.logo_url || asset.url === form?.banner_url
    const ok = window.confirm(
      inUse
        ? `This ${asset.kind} is currently in use. Delete it from the library anyway? The site will fall back to the built-in default.`
        : `Delete this old ${asset.kind} from the media library? This cannot be undone.`,
    )
    if (!ok) return
    setBusy(true)
    const result = await deleteSiteMedia(asset)
    setBusy(false)
    if (!result.ok) {
      setNotice(result.message ?? 'Could not delete that image.')
      return
    }
    setAssets((prev) => prev.filter((a) => a.id !== asset.id))
    if (inUse && form) {
      await onSwitch(asset.kind, null)
    } else {
      setNotice(`Old ${asset.kind} deleted from the library.`)
    }
  }

  function fontField(
    label: string,
    key: 'heading_font' | 'body_font',
    presets: readonly string[],
  ) {
    const value = form?.[key] ?? ''
    return (
      <>
        <label htmlFor={key} className={labelClass}>
          {label}
        </label>
        <select
          id={key}
          value={presets.includes(value) ? value : '__custom'}
          onChange={(e) => {
            if (e.target.value !== '__custom') set(key, e.target.value)
          }}
          className={inputClass}
        >
          {presets.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
          <option value="__custom">Custom (type below)</option>
        </select>
        <input
          aria-label={`${label} (custom)`}
          value={value}
          onChange={(e) => set(key, e.target.value)}
          className={`${inputClass} mt-2`}
          style={{ fontFamily: value }}
        />
        <p className="mt-1 text-black" style={{ fontFamily: value }}>
          Preview: Polytechnic University of the Philippines – Unisan Campus
        </p>
      </>
    )
  }

  function colorField(label: string, key: 'primary_color' | 'accent_color') {
    const value = form?.[key] ?? '#000000'
    return (
      <div>
        <label htmlFor={key} className={labelClass}>
          {label}
        </label>
        <div className="flex items-center gap-3">
          <input
            id={key}
            type="color"
            value={isHexColor(value) ? value : '#000000'}
            onChange={(e) => set(key, e.target.value)}
            className="h-11 w-16 cursor-pointer rounded border border-gray-300 bg-white"
          />
          <input
            aria-label={`${label} hex value`}
            value={value}
            onChange={(e) => set(key, e.target.value)}
            className={`${inputClass} max-w-36`}
            placeholder="#6e1124"
          />
        </div>
      </div>
    )
  }

  function mediaLibrary(kind: 'logo' | 'banner') {
    const list = assets.filter((a) => a.kind === kind)
    const current = kind === 'logo' ? form?.logo_url : form?.banner_url
    return (
      <div className="mt-3">
        <p className="font-semibold text-black">
          {kind === 'logo' ? 'Logo' : 'Banner'} library
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          <figure className="w-28">
            <img
              src={kind === 'logo' ? '/logo.png' : '/banner.jpg'}
              alt={`Built-in default ${kind}`}
              className="h-20 w-28 rounded-lg border border-gray-300 bg-white object-cover"
            />
            <figcaption className="mt-1 text-sm text-black">Built-in default</figcaption>
            <button
              type="button"
              disabled={busy || !current}
              onClick={() => void onSwitch(kind, null)}
              className="mt-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-semibold text-black disabled:opacity-50"
            >
              {!current ? 'In use' : 'Use this'}
            </button>
          </figure>
          {list.map((asset) => (
            <figure key={asset.id} className="w-28">
              <img
                src={asset.url}
                alt={`Uploaded ${kind} from ${new Date(asset.created_at).toLocaleDateString('en-PH')}`}
                className="h-20 w-28 rounded-lg border border-gray-300 bg-white object-cover"
              />
              <figcaption className="mt-1 text-sm text-black">
                {new Date(asset.created_at).toLocaleDateString('en-PH')}
              </figcaption>
              <div className="mt-1 flex flex-wrap gap-1">
                <button
                  type="button"
                  disabled={busy || current === asset.url}
                  onClick={() => void onSwitch(kind, asset.url)}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-semibold text-black disabled:opacity-50"
                >
                  {current === asset.url ? 'In use' : 'Use this'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onDeleteAsset(asset)}
                  className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm font-semibold text-red-800 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </figure>
          ))}
        </div>
        {list.length === 0 ? (
          <p className="mt-2 text-sm text-black/70">
            No uploaded {kind}s yet. Uploads stay here so you can switch back anytime.
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl">Site appearance</h1>
      <p className="text-black">
        Logo, banner, colors, fonts, site name, and motto. Changes preview live on this page
        (watch the header) — nothing is saved until you tap Save, and leaving without saving
        reverts the preview.
      </p>
      {notice ? <p className="mt-3 text-sm text-black">{notice}</p> : null}

      {/* Live preview card */}
      <section aria-label="Preview" className="mt-4 overflow-hidden rounded-xl border border-gray-300">
        <div
          className="bg-cover bg-center px-4 py-6 text-white"
          style={{
            backgroundImage: `linear-gradient(rgba(63,11,22,0.78), rgba(63,11,22,0.78)), url("${form.banner_url || '/banner.jpg'}")`,
          }}
        >
          <div className="flex items-center gap-3">
            <img
              src={form.logo_url || '/logo.png'}
              alt={`${form.site_name} seal preview`}
              className="h-12 w-12 rounded-full bg-white object-contain p-0.5"
            />
            <div>
              <p className="text-lg font-bold" style={{ fontFamily: form.heading_font }}>
                {form.site_name}
              </p>
              <p className="italic" style={{ fontFamily: form.body_font }}>
                “{form.motto}”
              </p>
            </div>
          </div>
        </div>
        <div className="flex gap-2 bg-white/65 px-4 py-3">
          <span
            className="rounded-lg px-4 py-2 font-semibold text-white"
            style={{ backgroundColor: form.primary_color, fontFamily: form.body_font }}
          >
            Primary
          </span>
          <span
            className="rounded-lg px-4 py-2 font-semibold text-black"
            style={{ backgroundColor: form.accent_color, color: '#1a1207', fontFamily: form.body_font }}
          >
            Accent
          </span>
        </div>
      </section>

      <section className="mt-4 rounded-xl border border-gray-300 bg-white/65 p-4">
        <h2 className="text-xl">Colors, fonts, and text</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {colorField('Primary color', 'primary_color')}
          {colorField('Accent color', 'accent_color')}
        </div>
        {fontField('Heading font', 'heading_font', HEADING_FONTS)}
        {fontField('Body font', 'body_font', BODY_FONTS)}
        <label htmlFor="site_name" className={labelClass}>
          Site name
        </label>
        <input
          id="site_name"
          value={form.site_name}
          onChange={(e) => set('site_name', e.target.value)}
          className={inputClass}
        />
        <label htmlFor="motto" className={labelClass}>
          Motto
        </label>
        <input
          id="motto"
          value={form.motto}
          onChange={(e) => set('motto', e.target.value)}
          className={inputClass}
        />
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || !dirty}
            onClick={() => void onSave()}
            className="rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white disabled:opacity-50"
          >
            Save appearance
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onReset()}
            className="rounded-lg border border-gray-300 bg-white px-5 py-3 font-semibold text-black disabled:opacity-50"
          >
            Reset to default (maroon/gold)
          </button>
        </div>
        {dirty ? <p className="mt-2 text-sm text-black/70">Unsaved changes — preview only.</p> : null}
      </section>

      <section className="mt-4 rounded-xl border border-gray-300 bg-white/65 p-4">
        <h2 className="text-xl">Logo and banner</h2>
        <p className="text-black">
          Uploading applies the new image immediately and keeps every old version in the library
          below — switch back in one click. Old images are never deleted automatically.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => logoInput.current?.click()}
            className="rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white disabled:opacity-50"
          >
            Upload new logo
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => bannerInput.current?.click()}
            className="rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white disabled:opacity-50"
          >
            Upload new banner
          </button>
          <input
            ref={logoInput}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Upload new logo"
            onChange={(e) => void onUpload('logo', e)}
          />
          <input
            ref={bannerInput}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Upload new banner"
            onChange={(e) => void onUpload('banner', e)}
          />
        </div>
        {mediaLibrary('logo')}
        {mediaLibrary('banner')}
      </section>
    </div>
  )
}

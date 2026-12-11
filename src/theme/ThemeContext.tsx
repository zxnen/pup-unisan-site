import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { fetchSettings } from '../lib/content'
import { useAppearance } from '../lib/appearance'
import { DEFAULT_SETTINGS, type SiteSettings } from '../lib/types'

// Loads site_settings from Supabase when configured, otherwise uses the
// maroon/gold defaults. Step 10: the admin theme editor can preview
// unsaved settings live (setPreview) — clearing the preview (or leaving
// the page, which unmounts and clears it) reverts to the saved theme.
type ThemeControls = {
  settings: SiteSettings
  savedSettings: SiteSettings
  refreshSettings: () => Promise<void>
  setPreview: (next: SiteSettings | null) => void
}

const ThemeContext = createContext<ThemeControls>({
  settings: DEFAULT_SETTINGS,
  savedSettings: DEFAULT_SETTINGS,
  refreshSettings: async () => {},
  setPreview: () => {},
})

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { resolved: appearance } = useAppearance()
  const [savedSettings, setSavedSettings] = useState<SiteSettings>(DEFAULT_SETTINGS)
  const [preview, setPreviewState] = useState<SiteSettings | null>(null)
  const settings = preview ?? savedSettings

  const refreshSettings = useCallback(async () => {
    setSavedSettings(await fetchSettings())
  }, [])

  const setPreview = useCallback((next: SiteSettings | null) => {
    setPreviewState(next)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchSettings().then((s) => {
      if (!cancelled) setSavedSettings(s)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--maroon-700', settings.primary_color)
    root.style.setProperty('--gold-500', settings.accent_color)
    root.style.setProperty('--serif', settings.heading_font)
    root.style.setProperty('--sans', settings.body_font)
    // Whole-site background photo follows the banner setting; built-in
    // banner is the fallback when none has been uploaded/chosen. The
    // overlay matches the visitor's appearance: light paper in light
    // mode, deep charcoal-maroon in dark mode (same values as index.css).
    const banner = settings.banner_url || '/banner.jpg'
    const overlay =
      appearance === 'dark' ? 'rgba(18, 12, 14, 0.86)' : 'rgba(246, 244, 242, 0.60)'
    document.body.style.backgroundImage =
      `linear-gradient(${overlay}, ${overlay}), url("${banner}")`
  }, [settings, appearance])

  const value = useMemo<ThemeControls>(
    () => ({ settings, savedSettings, refreshSettings, setPreview }),
    [settings, savedSettings, refreshSettings, setPreview],
  )
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

/** Effective settings (live preview wins while the admin is editing). */
export function useTheme(): SiteSettings {
  return useContext(ThemeContext).settings
}

export function useThemeControls(): ThemeControls {
  return useContext(ThemeContext)
}

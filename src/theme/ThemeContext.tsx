import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { fetchSettings } from '../lib/content'
import { DEFAULT_SETTINGS, type SiteSettings } from '../lib/types'

// Step 2: loads site_settings from Supabase when configured, otherwise
// uses the maroon/gold defaults. Admin changes them in step 10.
const ThemeContext = createContext<SiteSettings>(DEFAULT_SETTINGS)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS)

  useEffect(() => {
    let cancelled = false
    fetchSettings().then((s) => {
      if (!cancelled) setSettings(s)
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
  }, [settings])

  const value = useMemo(() => settings, [settings])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  return useContext(ThemeContext)
}

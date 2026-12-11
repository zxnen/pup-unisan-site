import { useSyncExternalStore, type ReactNode } from 'react'

/** User appearance preference (Ian, Dec 11): Light / Dark / System.
 *  'system' follows the device's prefers-color-scheme and updates live
 *  when the device switches. Persisted in localStorage; index.html has
 *  a matching inline script so the right mode paints before React loads
 *  (no flash). This is the visitor's own choice — separate from the
 *  admin Site appearance theme (colors/fonts), which applies in both.
 *
 *  Implemented as a module-level external store, NOT React context.
 *  Bug Dec 11: Ian's dev server had been running since before this
 *  feature existed; Vite HMR hot-swapped Layout (with the new picker)
 *  into the already-mounted tree without remounting App, so the picker
 *  rendered outside AppearanceProvider and silently got the context
 *  default { mode: 'system', setMode: () => {} } — clicks did nothing,
 *  stuck on System. A module store has no provider to miss: every
 *  picker reads/writes the same state, setMode applies the .dark class
 *  synchronously, and duplicate/stale providers cannot split it. */
export type AppearanceMode = 'light' | 'dark' | 'system'
export type ResolvedAppearance = 'light' | 'dark'

export const APPEARANCE_STORAGE_KEY = 'pup-theme'

type AppearanceControls = {
  mode: AppearanceMode
  resolved: ResolvedAppearance
  setMode: (mode: AppearanceMode) => void
}

function storedMode(): AppearanceMode {
  try {
    const value = window.localStorage.getItem(APPEARANCE_STORAGE_KEY)
    if (value === 'light' || value === 'dark' || value === 'system') return value
  } catch {
    // localStorage unavailable (private mode etc.) — fall back to system.
  }
  return 'system'
}

function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

let mode: AppearanceMode = storedMode()
let systemDark: boolean = systemPrefersDark()
const listeners = new Set<() => void>()

function resolved(): ResolvedAppearance {
  return mode === 'system' ? (systemDark ? 'dark' : 'light') : mode
}

function applyToDocument() {
  const root = document.documentElement
  const next = resolved()
  root.classList.toggle('dark', next === 'dark')
  root.style.colorScheme = next
}

function emit() {
  applyToDocument()
  listeners.forEach((listener) => listener())
}

function setMode(next: AppearanceMode) {
  mode = next
  try {
    window.localStorage.setItem(APPEARANCE_STORAGE_KEY, next)
  } catch {
    // Preference just won't persist; the mode still applies now.
  }
  // Synchronous: .dark is on <html> before this click handler returns.
  emit()
}

// Follow device changes live while in 'system' mode. Registered once at
// module load; a manual Light/Dark choice is never overridden because
// resolved() only consults systemDark when mode === 'system'.
window
  .matchMedia('(prefers-color-scheme: dark)')
  .addEventListener('change', (event) => {
    systemDark = event.matches
    if (mode === 'system') emit()
  })

// Keep <html> in sync from the start (index.html already painted it;
// this covers HMR, where the inline script does not re-run).
applyToDocument()

// Cached snapshot: useSyncExternalStore requires a stable reference
// between emits, so rebuild only when mode/resolved actually change.
let snapshot: AppearanceControls = { mode, resolved: resolved(), setMode }

function getSnapshot(): AppearanceControls {
  const nextResolved = resolved()
  if (snapshot.mode !== mode || snapshot.resolved !== nextResolved) {
    snapshot = { mode, resolved: nextResolved, setMode }
  }
  return snapshot
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useAppearance(): AppearanceControls {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/** Kept for App.tsx structure; the store above needs no provider, so
 *  this is a pass-through. Pickers work even if HMR mounts them
 *  outside it. */
export function AppearanceProvider({ children }: { children: ReactNode }) {
  return <>{children}</>
}

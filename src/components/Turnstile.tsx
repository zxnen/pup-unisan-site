import { useEffect, useRef, useState } from 'react'
import { useAppearance } from '../lib/appearance'

// Cloudflare Turnstile widget. Renders only when a site key is configured
// (VITE_TURNSTILE_SITE_KEY). Until then the form works without it, in
// demo / direct mode — see RequestForm and inquiries.ts.
declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string
          theme?: 'light' | 'dark'
          callback: (token: string) => void
          'expired-callback': () => void
        },
      ) => string
      reset: (widgetId?: string) => void
      remove?: (widgetId?: string) => void
    }
    onTurnstileLoad?: () => void
  }
}

const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined

export const TURNSTILE_CONFIGURED = Boolean(siteKey && siteKey !== 'YOUR_TURNSTILE_SITE_KEY')

export default function Turnstile({
  onToken,
  resetKey = 0,
}: {
  onToken: (token: string) => void
  /** Bump after a failed submit: Turnstile tokens are single-use, so the
   *  widget must issue a fresh one before the next attempt. */
  resetKey?: number
}) {
  // Follow the Light/Dark/System appearance so the widget doesn't render
  // as a white box on a dark page (or vice versa). Re-renders on switch;
  // the fresh widget issues a fresh token via the callback.
  const { resolved } = useAppearance()
  const ref = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!TURNSTILE_CONFIGURED || !siteKey) return
    if (window.turnstile) {
      setLoaded(true)
      return
    }
    window.onTurnstileLoad = () => setLoaded(true)
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileLoad'
    script.async = true
    script.defer = true
    document.head.appendChild(script)
    return () => {
      window.onTurnstileLoad = undefined
    }
  }, [])

  useEffect(() => {
    if (!loaded || !window.turnstile || !ref.current || !siteKey) return
    ref.current.innerHTML = ''
    const widgetId = window.turnstile.render(ref.current, {
      sitekey: siteKey,
      theme: resolved,
      callback: onToken,
      'expired-callback': () => onToken(''),
    })
    widgetIdRef.current = widgetId
    return () => {
      if (window.turnstile?.remove) window.turnstile.remove(widgetId)
      else window.turnstile?.reset(widgetId)
      widgetIdRef.current = null
    }
  }, [loaded, onToken, resolved])

  useEffect(() => {
    if (resetKey > 0 && widgetIdRef.current) {
      window.turnstile?.reset(widgetIdRef.current)
      onToken('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey])

  if (!TURNSTILE_CONFIGURED) return null
  return <div ref={ref} className="my-3" aria-label="Security check" />
}

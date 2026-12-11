import { useEffect, useRef, useState } from 'react'

// Cloudflare Turnstile widget. Renders only when a site key is configured
// (VITE_TURNSTILE_SITE_KEY). Until then the form works without it, in
// demo / direct mode — see RequestForm and inquiries.ts.
declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: { sitekey: string; callback: (token: string) => void; 'expired-callback': () => void },
      ) => string
      reset: (widgetId?: string) => void
    }
    onTurnstileLoad?: () => void
  }
}

const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined

export const TURNSTILE_CONFIGURED = Boolean(siteKey && siteKey !== 'YOUR_TURNSTILE_SITE_KEY')

export default function Turnstile({ onToken }: { onToken: (token: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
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
    const widgetId = window.turnstile.render(ref.current, {
      sitekey: siteKey,
      callback: onToken,
      'expired-callback': () => onToken(''),
    })
    return () => {
      window.turnstile?.reset(widgetId)
    }
  }, [loaded, onToken])

  if (!TURNSTILE_CONFIGURED) return null
  return <div ref={ref} className="my-3" aria-label="Security check" />
}

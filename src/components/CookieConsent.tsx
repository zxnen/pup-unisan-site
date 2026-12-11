import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { OPEN_CONSENT_EVENT, getConsent, setConsent } from '../lib/cookies'

/** Cookie consent banner. Shows on first visit; re-opens when a visitor
 *  tries to react or report without having accepted cookies (the
 *  Reactions/Comments components dispatch OPEN_CONSENT_EVENT). */
export default function CookieConsent() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (getConsent() === null) setOpen(true)
    const onOpen = () => setOpen(true)
    window.addEventListener(OPEN_CONSENT_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, onOpen)
  }, [])

  if (!open) return null

  function choose(value: 'accepted' | 'declined') {
    setConsent(value)
    setOpen(false)
  }

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 border-t border-gray-300 bg-white p-4 shadow-xl"
      role="dialog"
      aria-label="Cookie consent"
    >
      <div className="mx-auto max-w-3xl">
        <h2 className="text-lg font-semibold text-black">We use cookies</h2>
        <p className="text-black">
          This website collects cookies: essential ones for signing in and keeping the site
          secure, your theme preference, and a device cookie that remembers your reactions
          and reports so one person can only react or report once. See our{' '}
          <Link to="/privacy" className="text-[#6e1124] underline">
            Privacy Policy
          </Link>
          .
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => choose('accepted')}
            className="rounded-lg bg-[#6e1124] px-5 py-2.5 font-semibold text-white"
          >
            Accept cookies
          </button>
          <button
            type="button"
            onClick={() => choose('declined')}
            className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 font-semibold text-black"
          >
            Decline
          </button>
        </div>
        <p className="mt-2 text-sm text-black/70">
          If you decline, you can still read everything and comment with your name and email —
          but reactions and reports need the device cookie, so the banner will appear again
          if you try one.
        </p>
      </div>
    </div>
  )
}

/** Cookie consent + the public device id used for reactions/reports.
 *
 *  The site collects cookies (essential: Supabase session, security,
 *  theme preference; plus the device id that identifies a public
 *  visitor's reaction/report). The consent banner appears on first
 *  visit. If a visitor has not accepted cookies, tapping a reaction
 *  (or Report) re-opens the banner instead of recording anything.
 *
 *  Honest limit, as agreed: a visitor who clears cookies gets a new
 *  device id and can react again — the same limit public reactions
 *  have without accounts anywhere. */

const CONSENT_KEY = 'pup-unisan-cookie-consent'
const DEVICE_KEY = 'pup-unisan-device-id'
export const OPEN_CONSENT_EVENT = 'pup-open-cookie-consent'

export type Consent = 'accepted' | 'declined' | null

export function getConsent(): Consent {
  try {
    const v = localStorage.getItem(CONSENT_KEY)
    return v === 'accepted' || v === 'declined' ? v : null
  } catch {
    return null
  }
}

export function setConsent(value: 'accepted' | 'declined'): void {
  try {
    localStorage.setItem(CONSENT_KEY, value)
  } catch {
    // Storage unavailable — consent simply is not remembered.
  }
}

/** Ask the banner to show again (e.g. a reaction was tapped without consent). */
export function openCookieConsent(): void {
  window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))
}

/** Stable per-browser device id, created only after cookie consent. */
export function getDeviceId(): string | null {
  if (getConsent() !== 'accepted') return null
  try {
    let id = localStorage.getItem(DEVICE_KEY)
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem(DEVICE_KEY, id)
    }
    return id
  } catch {
    return null
  }
}

import { PageShell } from '../components/Layout'
import RequestForm from '../components/RequestForm'
import { SITE } from '../content/site'

// Verified 2026-12-11: official PUP contact page (pup.edu.ph/unisan/contactinfo)
// lists postal address "Kalilaya Ibaba, Unisan, Quezon"; map listing for the
// campus is "Brgy. Kalilayan Ibaba, Unisan, Quezon" (13.845738, 121.969005).
const MAP_QUERY =
  'Polytechnic University of the Philippines Unisan, Brgy. Kalilayan Ibaba, Unisan, Quezon'
const MAP_EMBED_URL = `https://maps.google.com/maps?q=${encodeURIComponent(MAP_QUERY)}&z=16&output=embed`
const MAP_LINK_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(MAP_QUERY)}`
const DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(MAP_QUERY)}`

export default function Contact() {
  return (
    <PageShell narrow>
      <h1 className="text-3xl md:text-4xl">Contact Us</h1>
      <p className="text-black">
        Send us a message — no account needed. We’ll email you the status of your request.
      </p>
      <p className="text-black">
        Email: <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
        <br />
        Address: {SITE.addressContact}
      </p>
      <RequestForm defaultCategory="General" />

      <section aria-labelledby="campus-map-heading" className="mt-10">
        <h2 id="campus-map-heading" className="text-2xl">
          Find us — Campus map
        </h2>
        <p className="text-black">
          Polytechnic University of the Philippines — Unisan Campus, Brgy. Kalilayan Ibaba,
          Unisan, Quezon.
        </p>
        <div className="overflow-hidden rounded-2xl border border-black/10 bg-white/85 shadow-sm dark:border-white/10">
          <iframe
            title="Map of PUP Unisan Campus, Brgy. Kalilayan Ibaba, Unisan, Quezon"
            src={MAP_EMBED_URL}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
            className="block h-[320px] w-full border-0 sm:h-[380px]"
          />
        </div>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-black">
          <a href={MAP_LINK_URL} target="_blank" rel="noreferrer">
            Open in Google Maps ↗
          </a>
          <a href={DIRECTIONS_URL} target="_blank" rel="noreferrer">
            Get directions ↗
          </a>
        </p>
        <p className="text-sm text-black/70">
          If the map does not load, use “Open in Google Maps” above to view the campus location.
        </p>
      </section>
    </PageShell>
  )
}

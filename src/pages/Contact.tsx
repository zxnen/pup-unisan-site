import { PageShell } from '../components/Layout'
import RequestForm from '../components/RequestForm'
import { SITE } from '../content/site'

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
    </PageShell>
  )
}

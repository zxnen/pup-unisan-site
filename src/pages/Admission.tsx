import { PageShell } from '../components/Layout'
import RequestForm from '../components/RequestForm'
import { SITE } from '../content/site'

export default function Admission() {
  return (
    <PageShell narrow>
      <h1 className="text-3xl md:text-4xl">Ask About Admissions</h1>
      <p className="text-black">
        No account needed. We’ll email you the status of your request — check your spam folder if
        you don’t see it.
      </p>
      <RequestForm defaultCategory="Admission" />
      <p className="mt-6 text-sm text-black/70">
        You can also email us directly at{' '}
        <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
      </p>
    </PageShell>
  )
}

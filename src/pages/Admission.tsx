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
      <section className="mt-10">
        <h2 className="text-2xl">Watch: Admission video</h2>
        <div className="mt-4 overflow-hidden rounded-2xl border border-black/10 bg-white/85 shadow-sm dark:border-white/10">
          <iframe
            title="YouTube video player"
            src="https://www.youtube.com/embed/pWxb2jucaRg"
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="block aspect-video w-full border-0"
          />
        </div>
      </section>
    </PageShell>
  )
}

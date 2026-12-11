import { Link } from 'react-router-dom'
import { PageShell } from '../components/Layout'
import { SITE } from '../content/site'
import { backendProblem } from '../lib/supabase'
import { useTheme } from '../theme/ThemeContext'

export default function Home() {
  const settings = useTheme()
  const banner = settings.banner_url || '/banner.jpg'
  const heroTitle = settings.site_name.includes('Unisan')
    ? settings.site_name
    : `${settings.site_name} – Unisan Campus`
  return (
    <>
      <section
        className="relative bg-maroon-900 bg-cover bg-center text-white"
        style={{ backgroundImage: `linear-gradient(rgba(63,11,22,0.78), rgba(63,11,22,0.78)), url("${banner}")` }}
        aria-labelledby="site-title"
      >
        <div className="mx-auto max-w-6xl px-4 py-12 md:py-14">
          <h1 id="site-title" className="max-w-[22ch] font-serif text-3xl text-white md:text-5xl">
            {heroTitle}
          </h1>
          <p className="mt-4 font-serif text-2xl italic text-white md:text-3xl">
            “{settings.motto}” <span className="text-base not-italic text-white">({SITE.mottoTranslation})</span>
          </p>
          <p className="mt-3 inline-block border-t-2 border-gold-500 pt-3 text-white">
            Serving Unisan, Quezon since {SITE.established}
          </p>
        </div>
      </section>

      <PageShell>
        {backendProblem ? (
          <p className="mb-6 rounded border border-gold-500 bg-amber-50 p-4 text-sm" role="status">
            {backendProblem} Public content below is static; live data from Supabase will appear once it is connected.
          </p>
        ) : null}

        <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_270px]">
          <div>
            <section id="about">
              <h2 className="text-2xl">Welcome to PUP Unisan</h2>
              <p><b>Motto:</b> "{settings.motto}" ({SITE.mottoTranslation})</p>
              <p>{SITE.about}</p>
            </section>

            <section id="history">
              <h2 className="mt-8 text-2xl">Our History</h2>
              <p>{SITE.history}</p>
            </section>

            <div className="mt-8 grid gap-8 border-y border-line py-5 md:grid-cols-2">
              <section id="vision">
                <h2 className="text-2xl">Vision</h2>
                <p>{SITE.vision}</p>
              </section>
              <section id="mission">
                <h2 className="text-2xl">Mission</h2>
                <p>{SITE.mission}</p>
              </section>
            </div>

            <section id="quick-facts">
              <h2 className="mt-8 text-2xl">Quick Facts</h2>
              <ul className="list-disc pl-5">
                <li>Established {SITE.established}</li>
                <li>Motto: {settings.motto}</li>
                <li>Colors: Maroon and Gold</li>
                <li>Location: {SITE.addressHome}</li>
                <li>Part of the Polytechnic University of the Philippines system</li>
              </ul>
            </section>
          </div>

          <aside className="border-l-4 border-gold-500 pl-5">
            <h2 className="text-xl">Quick Links</h2>
            <ul className="space-y-2">
              <li><Link to="/programs">Academic Programs</Link></li>
              <li><Link to="/students">Student Portal</Link></li>
              <li><Link to="/admission">Admissions</Link></li>
              <li><Link to="/contact">Campus Map</Link></li>
            </ul>
          </aside>
        </div>
      </PageShell>
    </>
  )
}

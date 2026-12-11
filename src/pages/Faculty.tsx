import { useEffect, useState } from 'react'
import { PageShell } from '../components/Layout'
import { fetchFaculty } from '../lib/content'
import type { Faculty } from '../lib/types'

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
}

export default function Faculty() {
  const [faculty, setFaculty] = useState<Faculty[]>([])
  const [live, setLive] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetchFaculty().then(({ data, live }) => {
      if (!cancelled) {
        setFaculty(data)
        setLive(live)
        setLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <PageShell>
      <h1 className="text-3xl md:text-4xl">Faculty &amp; Staff Directory</h1>
      <p className="text-black">
        {live
          ? 'Live directory from Supabase. Each faculty member edits their own profile.'
          : 'The directory is empty until faculty are added in Supabase — no names are invented here. Connect Supabase (see README) to load the live list.'}
      </p>
      {loading ? (
        <p>Loading faculty…</p>
      ) : faculty.length === 0 ? (
        <p className="mt-6 rounded-xl border border-gray-200 bg-white/85 p-4">
          No faculty members are listed yet. Faculty accounts are created by the admin, and each
          faculty member fills in their own profile, photo, bio, and socials.
        </p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {faculty.map((f) => (
            <article key={f.id} className="rounded-xl border border-gray-200 bg-white/85 p-4">
              {f.photo_url ? (
                <img src={f.photo_url} alt={`Photo of ${f.name}`} className="h-14 w-14 rounded-full object-cover" />
              ) : (
                <span className="grid h-14 w-14 place-items-center rounded-full bg-[#6e1124] font-serif font-bold text-white" aria-hidden="true">
                  {initials(f.name)}
                </span>
              )}
              <h2 className="mt-3 text-xl">{f.name}</h2>
              <p className="text-black">
                {f.position} · {f.department}
              </p>
              <p className="text-black">
                <a href={`mailto:${f.email}`}>{f.email}</a>
              </p>
              {f.bio ? <p className="text-black">{f.bio}</p> : null}
              {f.socials && Object.keys(f.socials).length > 0 ? (
                <p className="text-sm text-black/70">
                  {Object.entries(f.socials).map(([key, value]) => (
                    <a key={key} href={value} target="_blank" rel="noreferrer" className="mr-3 capitalize">
                      {key}
                    </a>
                  ))}
                </p>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </PageShell>
  )
}

import { PageShell } from '../components/Layout'
import { SITE } from '../content/site'
export default function Privacy() {
  return (
    <PageShell narrow>
      <h1 className="text-3xl md:text-4xl">Privacy Policy</h1>
      <p className="text-muted">This page describes what this website actually collects and why. Items marked <strong>[To be confirmed]</strong> are campus policies that have not been supplied yet; they will be filled in by the campus rather than guessed.</p>
      <h2 className="mt-8 text-2xl">Browsing without an account</h2>
      <p>You can read the public pages (programs, announcements, articles, faculty directory, contact details) without logging in. The site does not ask you for personal information to do this.</p>
      <h2 className="mt-8 text-2xl">Information collected when you send a request or comment</h2>
      <ul className="list-disc pl-5">
        <li>Your full name and email address, so we can reply to you and email you the status of your request. Your email is never shown publicly.</li>
        <li>The request or comment itself, its type, and its status.</li>
      </ul>
      <h2 className="mt-8 text-2xl">Cookies</h2>
      <p>The site collects essential cookies only: the login session for faculty/admin/staff, Cloudflare security cookies, and a theme preference. No tracking or advertising cookies in v1. See the cookie consent banner on your first visit.</p>
      <h2 className="mt-8 text-2xl">To be confirmed by the campus</h2>
      <ul className="list-disc pl-5">
        <li><strong>[To be confirmed]</strong> How long account and inquiry records are kept, and when they are deleted.</li>
        <li><strong>[To be confirmed]</strong> How to ask for a correction, a copy, or deletion of your information, and who handles those requests.</li>
        <li><strong>[To be confirmed]</strong> Any applicable university or legal notices that should appear on this page.</li>
      </ul>
      <p>For general questions in the meantime, email <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>
    </PageShell>
  )
}

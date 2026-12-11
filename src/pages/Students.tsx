import { PageShell } from '../components/Layout'
import { Link } from 'react-router-dom'
export default function Students() {
  return (
    <PageShell>
      <h1 className="text-3xl md:text-4xl">Students</h1>
      <p className="text-muted">The PUP Unisan website is public — you do not need an account to read it, or to send a request.</p>
      <h2 className="mt-8 text-2xl">How to send a request</h2>
      <ol className="list-decimal pl-5">
        <li>Go to <Link to="/admission">Admissions</Link> or <Link to="/contact">Contact</Link>.</li>
        <li>Choose a request type: Admission, Enrollment, or General.</li>
        <li>Give your full name and email, and write your message. No account needed.</li>
        <li>Check your email for the status — and check your spam folder if you do not see it.</li>
      </ol>
      <h2 className="mt-8 text-2xl">Useful pages</h2>
      <ul className="list-disc pl-5">
        <li><Link to="/programs">Academic programs</Link></li>
        <li><Link to="/announcements">Campus announcements</Link></li>
        <li><Link to="/articles">Faculty articles</Link></li>
        <li><Link to="/faculty">Faculty and staff directory</Link></li>
        <li><Link to="/privacy">How we handle your information</Link></li>
      </ul>
    </PageShell>
  )
}

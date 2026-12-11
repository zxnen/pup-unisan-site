import { PageShell } from '../components/Layout'
import { Link } from 'react-router-dom'
export default function NotFound() {
  return (
    <PageShell narrow>
      <h1 className="text-3xl md:text-4xl">Page not found</h1>
      <p>The page you are looking for does not exist.</p>
      <p><Link to="/">Go back to Home</Link></p>
    </PageShell>
  )
}

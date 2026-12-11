import { Navigate, useLocation } from 'react-router-dom'
import { useAuth, type Role } from '../lib/auth'

/** Guard for staff-only pages. No public registration exists, so
 *  anyone without a session is sent to /login. A user who still has
 *  must_onboard set is sent to /onboarding first, except on that page. */
export default function RequireAuth({
  children,
  roles,
}: {
  children: React.ReactNode
  roles?: Role[]
}) {
  const { loading, user, profile } = useAuth()
  const location = useLocation()

  if (loading) return <p className="p-6 text-black">Loading…</p>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (profile?.must_onboard && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />
  }
  if (roles && profile && !roles.includes(profile.role)) {
    return <p className="p-6 text-black">You do not have access to this page.</p>
  }
  return <>{children}</>
}

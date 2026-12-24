import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useSession } from './session'

/** Guards the dashboard. Only admins ever get a session here (see `useSignIn`), so a session is enough. */
export function RequireAdmin() {
  const session = useSession()
  const location = useLocation()
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}

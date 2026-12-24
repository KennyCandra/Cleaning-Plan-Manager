import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireAdmin } from './auth/RequireAdmin'
import { useSession } from './auth/session'
import { Layout } from './components/Layout'
import { Login } from './pages/Login'
import { PrintCodes } from './pages/PrintCodes'
import { Proof } from './pages/Proof'
import { ResetPassword } from './pages/ResetPassword'
import { Rooms } from './pages/Rooms'
import { Schedules } from './pages/Schedules'
import { Today } from './pages/Today'

export function App() {
  const isSignedIn = useSession() !== null
  const queryClient = useQueryClient()

  // Covers signing out, a refused token refresh and signing out in another tab alike.
  useEffect(() => {
    if (!isSignedIn) queryClient.clear()
  }, [isSignedIn, queryClient])

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route element={<RequireAdmin />}>
        <Route element={<Layout />}>
          <Route index element={<Today />} />
          <Route path="rooms" element={<Rooms />} />
          <Route path="schedules" element={<Schedules />} />
          <Route path="proof" element={<Proof />} />
        </Route>
        <Route path="rooms/print" element={<PrintCodes />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

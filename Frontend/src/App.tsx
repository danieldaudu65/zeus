import { lazy, Suspense } from 'react'
import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useSession } from './session'
import Site from './pages/Site'

const SignIn = lazy(() => import('./pages/SignIn'))
const MemberApp = lazy(() => import('./pages/member/MemberApp'))
const AdminApp = lazy(() => import('./pages/admin/AdminApp'))

function Private({ admin, children }: { admin?: boolean; children: ReactNode }) {
  const { user, ready } = useSession()
  if (!ready) return <p className="p-6" role="status">Loading…</p>
  if (!user) return <Navigate to="/sign-in" replace />
  if (admin && user.role === 'member') return <Navigate to="/app" replace />
  return children
}

export default function App() {
  return (
    <Suspense fallback={<p className="p-6" role="status">Loading…</p>}>
      <Routes>
        <Route path="/" element={<Site />} />
        <Route path="/sign-in" element={<SignIn />} />
        <Route path="/app" element={<Private><MemberApp /></Private>} />
        <Route path="/admin/*" element={<Private admin><AdminApp /></Private>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}

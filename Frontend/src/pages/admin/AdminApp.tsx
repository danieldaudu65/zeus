import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { Logo } from '../../components/ui'
import { useSession } from '../../session'
import Group from './Group'
import Groups from './Groups'
import Members from './Members'
import Today from './Today'

export default function AdminApp() {
  const { signOut } = useSession()
  const tab = ({ isActive }: { isActive: boolean }) => `flex min-h-11 items-center rounded-xl px-4 font-bold ${isActive ? 'bg-white text-navy' : ''}`
  return (
    <div className="min-h-dvh bg-white">
      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-[1080px] flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
          <Logo />
          <nav className="order-last flex w-full gap-1 sm:order-none sm:w-auto">
            <NavLink to="/admin" end className={tab}>Today</NavLink>
            <NavLink to="/admin/groups" className={tab}>Ajors</NavLink>
            <NavLink to="/admin/members" className={tab}>Members</NavLink>
          </nav>
          <div className="ml-auto flex gap-4 font-bold"><Link to="/app" className="py-2.5">My ajor</Link><button onClick={signOut} className="py-2.5 font-bold">Sign out</button></div>
        </div>
      </header>
      <main className="mx-auto max-w-[1080px] px-5 py-8">
        <Routes>
          <Route index element={<Today />} />
          <Route path="groups" element={<Groups />} />
          <Route path="groups/:id" element={<Group />} />
          <Route path="members" element={<Members />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  )
}

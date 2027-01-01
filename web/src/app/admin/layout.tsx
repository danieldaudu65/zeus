'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import Private from '@/components/Private'
import { Logo } from '@/components/ui'
import { useSession } from '@/lib/session'

const links = [['/admin', 'Today'], ['/admin/groups', 'Ajors'], ['/admin/members', 'Members']]

export default function AdminLayout({ children }: { children: ReactNode }) {
  const { signOut } = useSession()
  const path = usePathname().replace(/(.)\/$/, '$1')
  return (
    <Private admin>
      <div className="min-h-dvh bg-white">
        <header className="bg-forest pt-[env(safe-area-inset-top)] text-white">
          <div className="mx-auto flex max-w-[1080px] flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
            <Logo />
            <nav className="order-last flex w-full gap-1 sm:order-none sm:w-auto">
              {links.map(([to, label]) => {
                const on = to === '/admin' ? path === to : path.startsWith(to)
                return <Link key={to} href={to} aria-current={on ? 'page' : undefined} className={`flex min-h-11 items-center rounded-xl px-4 font-bold ${on ? 'bg-white text-forest' : ''}`}>{label}</Link>
              })}
            </nav>
            <div className="ml-auto flex gap-4 font-bold"><Link href="/app" className="py-2.5">My ajor</Link><button onClick={signOut} className="py-2.5 font-bold">Sign out</button></div>
          </div>
        </header>
        <main className="mx-auto max-w-[1080px] px-5 py-8">{children}</main>
      </div>
    </Private>
  )
}

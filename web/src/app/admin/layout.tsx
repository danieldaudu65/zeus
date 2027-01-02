'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import Private from '@/components/Private'
import RoleSwitch from '@/components/RoleSwitch'
import { Logo } from '@/components/ui'
import { useSession } from '@/lib/session'

const links = [['/admin', 'Today'], ['/admin/groups', 'Ajors'], ['/admin/members', 'Members'], ['/admin/messages', 'Messages']]

export default function AdminLayout({ children }: { children: ReactNode }) {
  const { signOut } = useSession()
  const path = usePathname().replace(/(.)\/$/, '$1')
  return (
    <Private admin>
      <div className="min-h-dvh bg-white">
        {/* Keeps the page from sliding under the clock in the installed app */}
        <div className="fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)] bg-forest" />
        <header className="bg-forest pt-[env(safe-area-inset-top)] text-white">
          <div className="mx-auto flex max-w-[1080px] flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
            <span className="hidden sm:block"><Logo /></span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" width={34} height={34} alt="Zeus Ajor" className="sm:hidden" />
            <nav className="order-last flex w-full gap-1 sm:order-none sm:w-auto">
              {links.map(([to, label]) => {
                const on = to === '/admin' ? path === to : path.startsWith(to)
                return <Link key={to} href={to} aria-current={on ? 'page' : undefined} className={`flex min-h-[44px] items-center rounded-xl px-3 font-bold sm:px-4 ${on ? 'bg-white text-forest' : ''}`}>{label}</Link>
              })}
            </nav>
            <div className="ml-auto flex items-center gap-4 font-bold"><RoleSwitch on="admin" /><button onClick={signOut} className="py-2.5 font-bold">Sign out</button></div>
          </div>
        </header>
        <main className="mx-auto max-w-[1080px] px-5 py-8">{children}</main>
      </div>
    </Private>
  )
}

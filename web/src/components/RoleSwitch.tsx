'use client'

import Link from 'next/link'
import { useSession } from '@/lib/session'
import type { User } from '@/lib/types'

// One account, two sides: an admin can also hold slots like any member.
// The side they used last is remembered on this phone.
const KEY = 'zeus-side'
const remember = (side: string) => { try { localStorage.setItem(KEY, side) } catch { /* private browsing */ } }

export function homeFor(user: User) {
  if (user.role === 'member') return '/app'
  try { return localStorage.getItem(KEY) === 'member' ? '/app' : '/admin' } catch { return '/admin' }
}

export default function RoleSwitch({ on }: { on: 'admin' | 'member' }) {
  const { user } = useSession()
  if (!user || user.role === 'member') return null
  return (
    <nav aria-label="Switch side" className="flex rounded-2xl bg-line p-1 text-base font-extrabold text-white">
      {([['admin', '/admin', 'Admin'], ['member', '/app', 'Member']] as const).map(([side, to, label]) => (
        <Link key={side} href={to} onClick={() => remember(side)} aria-current={on === side ? 'true' : undefined} className={`flex min-h-10 items-center rounded-xl px-3.5 ${on === side ? 'bg-go text-deep' : ''}`}>{label}</Link>
      ))}
    </nav>
  )
}

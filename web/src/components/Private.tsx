'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { useSession } from '@/lib/session'
import Splash from './Splash'

// Hides a screen until we know who is signed in. The server checks again on every call.
export default function Private({ admin, children }: { admin?: boolean; children: ReactNode }) {
  const { user, ready } = useSession()
  const router = useRouter()
  const go = !ready ? '' : !user ? '/sign-in' : admin && user.role === 'member' ? '/app' : ''
  useEffect(() => { if (go) router.replace(go) }, [go, router])
  if (!ready || go) return <Splash />
  return children
}

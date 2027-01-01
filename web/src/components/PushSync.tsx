'use client'

import { useEffect } from 'react'
import { useSession } from '@/lib/session'
import { syncPush } from '@/lib/push'

// Keeps this phone's notifications with the right person after signing in or out
export default function PushSync() {
  const { user, ready } = useSession()
  useEffect(() => {
    if (ready) syncPush().catch((e) => console.warn('Could not update notifications', e))
  }, [user?.id, ready])
  return null
}

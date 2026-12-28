'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { api, ApiError } from '@/lib/api'
import type { User } from '@/lib/types'

type Session = { user: User | null; ready: boolean; setUser: (u: User | null) => void; signOut: () => Promise<void> }
const Context = createContext<Session | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    api<{ user: User }>('/auth/me')
      .then((r) => setUser(r.user))
      .catch((e) => { if (!(e instanceof ApiError && e.status === 401)) console.error(e) })
      .finally(() => setReady(true))
  }, [])
  async function signOut() {
    await api('/auth/logout', 'POST')
    setUser(null)
  }
  return <Context.Provider value={{ user, ready, setUser, signOut }}>{children}</Context.Provider>
}

export function useSession() {
  const session = useContext(Context)
  if (!session) throw new Error('useSession needs SessionProvider')
  return session
}

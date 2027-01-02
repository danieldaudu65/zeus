'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import JoinSection from '@/components/JoinSection'
import { PushAsk } from '@/components/PushAsk'
import { Logo } from '@/components/ui'
import { useLoad } from '@/lib/api'
import { useSession } from '@/lib/session'
import type { OpenGroup } from '@/lib/types'

// Where new people ask for a slot, in the browser or in the installed app
export default function JoinPage() {
  const { user } = useSession()
  const router = useRouter()
  const ajors = useLoad<{ groups: OpenGroup[] }>('/public/packages')
  useEffect(() => { if (user) router.replace('/app') }, [user, router])
  return (
    <>
      <div className="min-h-dvh bg-mist text-lg leading-normal">
        <header className="bg-deep px-5 pt-[calc(16px+env(safe-area-inset-top))] pb-4 text-white">
          <nav className="mx-auto flex max-w-[1200px] items-center justify-between"><Link href="/"><Logo size={32} /></Link><Link href="/sign-in" className="py-2.5 font-bold underline underline-offset-4">Sign in</Link></nav>
        </header>
        <JoinSection ajors={ajors} />
      </div>
      <PushAsk />
    </>
  )
}

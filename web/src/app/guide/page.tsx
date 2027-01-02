'use client'

import Link from 'next/link'
import Guide from '@/components/Guide'
import { Logo } from '@/components/ui'
import { whatsapp } from '@/lib/contact'

// The same guide as in the app, on a page that can be shared on WhatsApp
export default function GuidePage() {
  return (
    <div className="min-h-dvh bg-white text-lg leading-normal">
      <header className="bg-deep px-5 pt-[calc(16px+env(safe-area-inset-top))] pb-4 text-white">
        <nav className="mx-auto flex max-w-[760px] items-center justify-between"><Link href="/"><Logo size={32} /></Link><Link href="/sign-in" className="py-2.5 font-bold underline underline-offset-4">Sign in</Link></nav>
      </header>
      <main className="mx-auto flex max-w-[760px] flex-col gap-6 px-5 pt-9 pb-16">
        <div><h1 className="text-4xl leading-tight font-black tracking-[-0.035em]">How Zeus works</h1><p className="mt-1">Tap a topic to see the steps.</p></div>
        <Guide light />
        <a href={`https://wa.me/${whatsapp}`} className="key flex items-center justify-center px-8">Ask an admin on WhatsApp</a>
      </main>
    </div>
  )
}

'use client'

import Link from 'next/link'
import { useRef } from 'react'
import JoinSection from '@/components/JoinSection'
import RecordBand from '@/components/RecordBand'
import Reveal from '@/components/Reveal'
import Stage from '@/components/Stage'
import type { StageApi } from '@/components/Stage'
import { Logo } from '@/components/ui'
import { useSession } from '@/lib/session'

const wrap = 'mx-auto w-full max-w-[1200px] px-5'
const big = 'text-4xl leading-[1.05] font-black tracking-[-0.035em] sm:text-[50px]'
const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP
const sample = Array.from({ length: 10 }, (_, i) => ({ n: i + 1, open: i === 8 }))

const steps = [
  ['tile', 'Pick a slot and join', 'Your slot number sets your cash-out date. An admin checks your request and lets you in.'],
  ['coins2', 'Pay on time', 'Transfer, upload your receipt and watch your balance update once it is confirmed.'],
  ['coins3', 'Collect, then keep paying', 'Take the full payout on your day. You still pay until every slot has collected.'],
]
const rules = [
  ['Pay by 6 PM.', 'A late payment has a ₦1,000 fee, and repeated delays can move your number down.'],
  ['Your first payment confirms your slot.', 'There is no refund after that. To leave, find someone to take over your slot.'],
  ['Verification comes before cash-out.', 'You will need ID details, a guarantor and a short call with an admin.'],
  ['New members start at slots 7 to 10.', 'Finish an ajor without issues to qualify for earlier slots.'],
]

/* eslint-disable @next/next/no-img-element */
export default function Site() {
  const { user } = useSession()
  const stage = useRef<StageApi | null>(null)
  const toJoin = () => document.getElementById('join')?.scrollIntoView()

  return (
    <div className="overflow-x-clip text-lg leading-normal">
      <header className="bg-forest pt-[calc(20px+env(safe-area-inset-top))] pb-14 text-white">
        <div className={`${wrap} flex flex-col gap-5`}>
          <nav className="flex items-center gap-x-3 text-base font-bold sm:gap-x-7 sm:text-lg">
            <span className="mr-auto"><Logo size={38} /></span>
            <a href="#about" className="py-2.5">About</a>
            <a href="#steps" className="hidden py-2.5 sm:block">Steps</a>
            <a href="#rules" className="hidden py-2.5 sm:block">Rules</a>
            <a href="#contact" className="py-2.5 max-[379px]:hidden">Contact</a>
            <Link href={user ? (user.role === 'member' ? '/app' : '/admin') : '/sign-in'} className="py-2.5 underline underline-offset-4">{user ? 'My ajor' : 'Sign in'}</Link>
          </nav>
          <div className="grid items-center gap-x-8 md:grid-cols-[1fr_1.15fr]">
            <div className="rise flex flex-col items-start gap-6">
              <h1 className="text-[56px] leading-[0.98] font-black tracking-[-0.045em] sm:text-[72px]">Your place in the circle is open</h1>
              <p className="max-w-[27em] text-xl">Join an ajor, pay the same amount as everyone else, and collect the full payout when it is your turn.</p>
              <button onClick={toJoin} className="key px-8 text-xl">Join an ajor</button>
            </div>
            <Stage view="circle" slots={sample} api={stage} onReady={() => stage.current?.face(9)} touch="pan-y" onTap={(n) => { if (n === 9) toJoin() }} className="h-[400px] md:h-[540px]" />
          </div>
        </div>
      </header>

      <RecordBand />

      <section id="about" className="py-16 sm:py-20">
        <div className={`${wrap} grid gap-6 md:grid-cols-[1fr_1.7fr] md:gap-16`}>
          <h2 className={big}>About Zeus Ajor</h2>
          <Reveal className="flex flex-col gap-4 text-xl">
            <p>Zeus Ajor is a savings circle on WhatsApp, run by Daniel and Hera. Everyone pays the same amount, and each round one member collects the full payout.</p>
            <p>The app keeps the record. You can see what you have paid, who collects next and the date of your own cash-out.</p>
          </Reveal>
        </div>
      </section>

      <section id="steps" className="bg-go py-14 text-deep">
        <Reveal className={`${wrap} grid gap-10 md:grid-cols-3`}>
          {steps.map(([img, title, text]) => (
            <div key={title}><div className="flex h-32 items-end"><img src={`/3d/${img}.webp`} alt="" className="bob max-h-32 w-auto max-w-[200px]" /></div><h2 className="mt-5 mb-1.5 text-[27px] leading-tight">{title}</h2>{text}</div>
          ))}
        </Reveal>
      </section>

      <main>
        <JoinSection />

        <section className="bg-forest pt-16 text-white">
          <div className={`${wrap} grid items-end gap-10 md:grid-cols-2`}>
            <Reveal className="flex flex-col gap-4 md:pb-16"><h2 className={big}>Pay on time and climb to the top</h2><p className="text-xl">You earn points for paying on time, never for paying more. See your streak and your place in your ajor.</p></Reveal>
            <Stage lazy view="podium" slots={sample} touch="pan-y" onTap={() => {}} className="h-[300px] sm:h-[380px]" />
          </div>
        </section>

        <section id="rules" className="py-16 sm:py-20">
          <div className={`${wrap} grid gap-8 md:grid-cols-[1fr_1.7fr] md:gap-16`}>
            <h2 className={big}>Know the rules before you join</h2>
            <Reveal className="flex flex-col gap-5">{rules.map(([title, text]) => <p key={title}><strong className="text-[21px] font-extrabold">{title}</strong> {text}</p>)}</Reveal>
          </div>
        </section>
        <section id="contact" className="bg-go py-14 text-deep">
          <div className={`${wrap} flex flex-wrap items-center justify-between gap-6`}>
            <div className="flex flex-col gap-2"><h2 className={big}>Talk to an admin</h2><p className="text-xl">{whatsapp ? 'Ask anything before you join. We reply on WhatsApp.' : 'Send Daniel or Hera a message on WhatsApp.'}</p></div>
            {whatsapp && <a href={`https://wa.me/${whatsapp}`} className="key key-white flex items-center px-8 text-xl">Message us on WhatsApp</a>}
          </div>
        </section>
      </main>
      <footer className="bg-brand py-11 text-deep"><div className={`${wrap} text-[28px] font-black tracking-tight`}>Plan ahead. Choose wisely. Be ready.</div></footer>
    </div>
  )
}

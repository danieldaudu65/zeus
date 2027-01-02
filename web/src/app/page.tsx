'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import AppSection from '@/components/AppSection'
import JoinSection from '@/components/JoinSection'
import PlanSection from '@/components/PlanSection'
import Questions from '@/components/Questions'
import { homeFor } from '@/components/RoleSwitch'
import RecordBand from '@/components/RecordBand'
import Reveal, { ScrollMotion } from '@/components/Reveal'
import Stage from '@/components/Stage'
import type { StageApi } from '@/components/Stage'
import { Logo } from '@/components/ui'
import { useLoad } from '@/lib/api'
import { whatsapp } from '@/lib/contact'
import { isStandalone } from '@/lib/install'
import { naira } from '@/lib/format'
import { useSession } from '@/lib/session'
import type { OpenGroup } from '@/lib/types'

const wrap = 'mx-auto w-full max-w-[1200px] px-5'
const big = 'text-4xl leading-[1.05] font-black tracking-[-0.035em] sm:text-[3.125rem]'
const full = Array.from({ length: 10 }, (_, i) => ({ n: i + 1 })) // until the ajors have loaded

const steps = [
  ['tile', 'Pick a slot and join', 'Your slot number sets your cash-out date. An admin checks your request and lets you in.'],
  ['coins2', 'Pay on time', 'Transfer, upload your receipt and watch your balance update once it is confirmed.'],
  ['coins3', 'Collect, then keep paying', 'Take the full payout on your day. You still pay until every slot has collected.'],
]
const rules = [
  ['Pay by 6 PM.', 'A late payment has a ₦1,000 fee, and repeated delays can move your number down.'],
  ['Your first payment confirms your slot.', 'There is no refund after that. To leave, find someone to take over your slot.'],
  ['Verification comes before cash-out.', 'You will need ID details, a guarantor and a short call with an admin.'],
  ['New members start from slot 7.', 'Finish an ajor without issues to qualify for earlier slots.'],
]

const care = [
  ['Every payment is checked', 'An admin finds your transfer in the bank before it counts. A receipt picture alone is not enough.'],
  ['Nothing is quietly changed', 'Each payment stays in your history. If something is corrected, you see the correction and the reason.'],
  ['The app is your choice', 'Prefer WhatsApp? An admin can add your payments and send your updates there.'],
]
const questions = [
  ['Do I keep paying after I collect?', 'Yes. Everyone pays until every slot has collected. That is how the next person gets their full payout.'],
  ['Can I choose my slot?', 'Yes, from the slots that are open to you. New members start from slot 7. Slots are first come, first served and are not held.'],
  ['What happens if I pay late?', 'There is a ₦1,000 fee. Repeated delays can move your number down, and anything you owe is taken out of your cash-out.'],
  ['Where do I send my money?', 'Only to the account shown in the app. Check the receiver’s name before you send, and ask an admin if anything looks different.'],
  ['What do I need before my cash-out?', 'Your ID details, a guarantor and a short call with an admin. Do it early so your payout is not delayed.'],
  ['Can I leave before the end?', 'Yes, if you find someone to take over your slot. There is no refund after your first payment.'],
  ['Can two people share a slot?', 'On many packages, yes. You split the payments and the payout. Ask an admin before you join.'],
  ['Is this an investment?', 'No. An ajor pays no interest or profit. It helps you save with other people and collect a large amount at once.'],
]

/* eslint-disable @next/next/no-img-element */
export default function Site() {
  const { user } = useSession()
  const stage = useRef<StageApi | null>(null)
  const router = useRouter()
  // A Zeus link tapped on Android opens the installed app, so take members straight to their ajor
  useEffect(() => { if (user && isStandalone()) router.replace(homeFor(user)) }, [user, router])
  const toJoin = () => document.getElementById('join')?.scrollIntoView()
  const ajors = useLoad<{ groups: OpenGroup[] }>('/public/packages')
  const groups = ajors.data?.groups ?? []
  // The circle at the top is a real ajor, with its real free slots
  const [start, setStart] = useState<{ id: string; slot: number } | null>(null)
  const shown = groups.find((g) => g.joinSlots.length) ?? groups[0]
  const slots = shown ? Array.from({ length: shown.slotsCount }, (_, i) => i + 1).map((n) => ({ n, open: shown.joinSlots.includes(n), empty: shown.openSlots.includes(n) && !shown.joinSlots.includes(n) })) : full
  const front = shown?.joinSlots[0]
  const [ready, setReady] = useState(false)
  useEffect(() => { if (ready && front) stage.current?.face(front) }, [ready, front])

  return (
    <div className="overflow-x-clip text-lg leading-normal">
      <ScrollMotion />
      <header className="bg-forest pt-[calc(20px+env(safe-area-inset-top))] pb-14 text-white">
        <div className={`${wrap} flex flex-col gap-5`}>
          <nav className="flex items-center gap-x-3 text-base font-bold sm:gap-x-7 sm:text-lg">
            <span className="mr-auto"><Logo size={32} /></span>
            <a href="#about" className="py-2.5">About</a>
            <a href="#steps" className="hidden py-2.5 sm:block">Steps</a>
            <a href="#rules" className="hidden py-2.5 sm:block">Rules</a>
            <a href="#questions" className="hidden py-2.5 md:block">Questions</a>
            <a href="#contact" className="py-2.5 max-[379px]:hidden">Contact</a>
            <Link href={user ? homeFor(user) : '/sign-in'} className="py-2.5 underline underline-offset-4">{user ? 'My ajor' : 'Sign in'}</Link>
          </nav>
          <div className="grid items-center gap-x-8 md:grid-cols-[1fr_1.15fr]">
            <div className="rise flex flex-col items-start gap-6">
              <h1 className="text-[3.5rem] leading-[0.98] font-black tracking-[-0.045em] sm:text-[4.5rem]">Your place in the circle is open</h1>
              <p className="max-w-[27em] text-xl">Join an ajor, pay the same amount as everyone else, and collect the full payout when it is your turn.</p>
              <button onClick={toJoin} className="key px-8 text-xl">Join an ajor</button>
            </div>
            <div className="sink">
              <Stage view="circle" slots={slots} api={stage} onReady={() => setReady(true)} touch="pan-y" onTap={(n) => { if (shown?.joinSlots.includes(n)) { setStart({ id: shown.id, slot: n }); toJoin() } }} className="h-[400px] md:h-[540px]" />
              <p className="min-h-[1.5em] text-center text-base font-bold text-soft">{shown && (shown.joinSlots.length ? `${naira(shown.contributionKobo)} ${shown.frequency}, collect ${naira(shown.payoutKobo)}. Tap a bright slot to ask for it.` : `${naira(shown.contributionKobo)} ${shown.frequency}, collect ${naira(shown.payoutKobo)}`)}</p>
            </div>
          </div>
        </div>
      </header>

      <RecordBand />

      <section id="about" className="py-16 sm:py-20">
        <div className={`${wrap} grid gap-6 md:grid-cols-[1fr_1.7fr] md:gap-16`}>
          <h2 data-in="left" className={big}>About Zeus Ajor</h2>
          <Reveal from="right" className="flex flex-col gap-4 text-xl">
            <p>Zeus Ajor is a savings circle on WhatsApp, run by Daniel and Hera. Everyone pays the same amount, and each round one member collects the full payout.</p>
            <p>The app keeps the record. You can see what you have paid, who collects next and the date of your own cash-out.</p>
          </Reveal>
        </div>
      </section>

      <section id="steps" className="bg-go py-14 text-deep">
        <Reveal from="pop" className={`${wrap} grid gap-10 md:grid-cols-3`}>
          {steps.map(([img, title, text]) => (
            <div key={title}><div className="flex h-32 items-end"><img src={`/3d/${img}.webp`} alt="" className="bob max-h-32 w-auto max-w-[200px]" /></div><h2 className="mt-5 mb-1.5 text-[1.6875rem] leading-tight">{title}</h2>{text}</div>
          ))}
        </Reveal>
      </section>

      <main>
        <PlanSection groups={groups} />
        <AppSection groups={groups} />
        <JoinSection ajors={ajors} start={start} />

        <section className="bg-forest pt-16 text-white">
          <div className={`${wrap} grid items-end gap-10 md:grid-cols-2`}>
            <Reveal from="left" className="flex flex-col gap-4 md:pb-16"><h2 className={big}>Pay on time and climb to the top</h2><p className="text-xl">You earn points for paying on time, never for paying more. See your streak and your place on one leaderboard for everyone in Zeus.</p></Reveal>
            <Stage lazy view="podium" slots={full} touch="pan-y" onTap={() => {}} className="h-[300px] sm:h-[380px]" />
          </div>
        </section>

        <section className="py-16 sm:py-20">
          <div className={wrap}>
            <h2 data-in="left" className={big}>Your money, on record</h2>
            <Reveal className="mt-9 grid gap-9 md:grid-cols-3 md:gap-12">{care.map(([title, text]) => <div key={title} className="border-t-[6px] border-go pt-5"><h3 className="mb-1.5 text-[1.5625rem] leading-tight">{title}</h3>{text}</div>)}</Reveal>
          </div>
        </section>

        <section id="rules" className="bg-mist py-16 sm:py-20">
          <div className={`${wrap} grid gap-8 md:grid-cols-[1fr_1.7fr] md:gap-16`}>
            <h2 data-in="left" className={big}>Know the rules before you join</h2>
            <Reveal from="right" className="flex flex-col gap-5">{rules.map(([title, text]) => <p key={title}><strong className="text-[1.3125rem] font-extrabold">{title}</strong> {text}</p>)}</Reveal>
          </div>
        </section>
        <section id="questions" className="py-16 sm:py-20">
          <div className={`${wrap} grid gap-8 md:grid-cols-[1fr_1.7fr] md:gap-16`}>
            <h2 data-in="left" className={big}>Questions people ask</h2>
            <div data-in="up"><Questions items={questions} /></div>
          </div>
        </section>
        <section id="contact" className="bg-go py-14 text-deep">
          <div data-in-each="up" className={`${wrap} flex flex-wrap items-center justify-between gap-6`}>
            <div className="flex flex-col gap-2"><h2 className={big}>Talk to an admin</h2><p className="text-xl">Ask anything before you join. We reply on WhatsApp.</p></div>
            <a href={`https://wa.me/${whatsapp}`} className="key key-white flex items-center px-8 text-xl">Message us on WhatsApp</a>
          </div>
        </section>
      </main>
      <footer className="bg-deep pt-14 pb-[calc(56px+env(safe-area-inset-bottom))] text-white">
        <div data-in-each="up" className={`${wrap} grid gap-10 md:grid-cols-[1.7fr_1fr_1fr]`}>
          <div className="flex flex-col items-start gap-5"><Logo size={38} /><p className="text-[1.875rem] leading-tight font-black tracking-tight">Plan ahead. Choose wisely. Be ready.</p></div>
          <nav aria-label="Pages" className="flex flex-col items-start font-bold"><a href="#plan" className="py-2">Try a slot</a><a href="#app" className="py-2">The app</a><a href="#rules" className="py-2">Rules</a><a href="#questions" className="py-2">Questions</a><Link href="/guide" className="py-2">How to use Zeus</Link></nav>
          <nav aria-label="Get started" className="flex flex-col items-start font-bold"><a href="#join" className="py-2">Join an ajor</a><Link href="/sign-in" className="py-2">Sign in</Link><a href={`https://wa.me/${whatsapp}`} className="py-2">WhatsApp an admin</a></nav>
        </div>
      </footer>
    </div>
  )
}

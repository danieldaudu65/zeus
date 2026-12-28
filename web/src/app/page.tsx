'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import JoinPanel from '@/components/JoinPanel'
import Stage from '@/components/Stage'
import type { StageApi } from '@/components/Stage'
import { Button, Field, Logo, Notice } from '@/components/ui'
import { api, messageOf, useLoad } from '@/lib/api'
import { cycle, every, naira, totalPaid } from '@/lib/format'
import { packages } from '@/lib/packages'
import { useSession } from '@/lib/session'
import type { Frequency, OpenGroup, Terms } from '@/lib/types'

const wrap = 'mx-auto w-full max-w-[1200px] px-5'
const big = 'text-4xl leading-[1.05] font-black tracking-[-0.035em] sm:text-[50px]'
const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP
const sample = Array.from({ length: 10 }, (_, i) => ({ n: i + 1, open: i === 8 }))
const same = (a: Terms, b: Terms) => a.frequency === b.frequency && a.contributionKobo === b.contributionKobo && a.payoutKobo === b.payoutKobo && a.paymentsPerRound === b.paymentsPerRound && a.slotsCount === b.slotsCount
const pile = (kobo: number) => (kobo >= 20000000 ? 'coins3' : kobo >= 10000000 ? 'coins2' : 'coins1')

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
function JoinBox({ terms, group, reload }: { terms: Terms; group?: OpenGroup; reload: () => Promise<void> }) {
  const [slot, setSlot] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState('')
  useEffect(() => { if (sent) document.getElementById('pick')?.scrollIntoView() }, [sent])

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!slot) return setError('Pick an open slot first.')
    const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    setBusy(true); setError('')
    try { await api('/public/join', 'POST', { ...v, group: group!.id, slotNumber: slot }); setSent(v.name.trim().split(' ')[0]) } catch (err) { setError(messageOf(err)); void reload() }
    setBusy(false)
  }

  if (sent) return (
    <div className="flex flex-col items-start gap-4">
      <img src="/3d/tile.webp" alt="" className="pop w-60" />
      <h3 className="text-[32px] leading-tight font-black">Request sent, {sent}</h3>
      <p>You asked for slot {slot} of {group?.name}. An admin will message you on WhatsApp with your sign-in code.</p>
    </div>
  )
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div><h3 className="text-[27px] leading-tight">{naira(terms.payoutKobo)}, pay {naira(terms.contributionKobo)} {terms.frequency}</h3><p className="text-base text-soft">You pay {naira(totalPaid(terms))} in total over {cycle(terms)}.</p></div>
      {group ? (
        <>
          <JoinPanel group={group} slot={slot} pick={setSlot} />
          {group.joinSlots.length > 0 && (
            <>
              <Field name="name" label="Your name" autoComplete="name" maxLength={60} />
              <Field name="phone" label="WhatsApp number" type="tel" inputMode="tel" autoComplete="tel" />
              <Notice>{error}</Notice>
              <Button type="submit" disabled={busy} className="w-full">{busy ? 'Sending…' : slot ? `Ask for slot ${slot}` : 'Ask to join'}</Button>
              <p className="text-[15px] text-soft">Sending a request is free. Your slot is confirmed when an admin approves it and you make your first payment.</p>
            </>
          )}
        </>
      ) : <p>This package has no open ajor on the website right now. {whatsapp ? '' : 'Ask an admin on WhatsApp.'}</p>}
      {whatsapp && <a href={`https://wa.me/${whatsapp}`} className="py-2 font-extrabold underline underline-offset-4">Ask an admin on WhatsApp</a>}
    </form>
  )
}

export default function Site() {
  const { user } = useSession()
  const stage = useRef<StageApi | null>(null)
  const { data, reload } = useLoad<{ groups: OpenGroup[] }>('/public/packages')
  const [tab, setTab] = useState<Frequency | null>(null)
  const [picked, setPicked] = useState<Terms | null>(null)
  const groups = data?.groups ?? []
  const groupFor = (t: Terms) => groups.filter((g) => same(g, t)).sort((a, b) => b.joinSlots.length - a.joinSlots.length)[0]
  // The January list, plus any other ajor an admin has opened
  const all = [...packages, ...groups.filter((g, i) => !packages.some((p) => same(p, g)) && groups.findIndex((x) => same(x, g)) === i)]
  const firstOpen = all.find((p) => groupFor(p)?.joinSlots.length)
  const show = tab ?? firstOpen?.frequency ?? 'daily'
  const shown = all.filter((p) => p.frequency === show)
  const current = picked ?? (firstOpen?.frequency === show ? firstOpen : shown[0])
  const toJoin = () => document.getElementById('join')?.scrollIntoView()

  return (
    <div className="overflow-x-clip text-lg leading-normal">
      <header className="bg-forest pt-[calc(20px+env(safe-area-inset-top))] pb-14 text-white">
        <div className={`${wrap} flex flex-col gap-5`}>
          <nav className="flex items-center gap-x-4 text-base font-bold sm:gap-x-7 sm:text-lg">
            <span className="mr-auto"><Logo size={38} /></span>
            <a href="#steps" className="py-2.5">Steps</a>
            <a href="#rules" className="py-2.5">Rules</a>
            <Link href={user ? (user.role === 'member' ? '/app' : '/admin') : '/sign-in'} className="py-2.5 underline underline-offset-4">{user ? 'My ajor' : 'Sign in'}</Link>
          </nav>
          <div className="grid items-center gap-x-8 md:grid-cols-[1fr_1.15fr]">
            <div className="flex flex-col items-start gap-6">
              <h1 className="text-[56px] leading-[0.98] font-black tracking-[-0.045em] sm:text-[72px]">Your place in the circle is open</h1>
              <p className="max-w-[27em] text-xl">Join an ajor, pay the same amount as everyone else, and collect the full payout when it is your turn.</p>
              <button onClick={toJoin} className="key px-8 text-xl">Join an ajor</button>
            </div>
            <Stage view="circle" slots={sample} api={stage} onReady={() => stage.current?.face(9)} touch="pan-y" onTap={(n) => { if (n === 9) toJoin() }} className="h-[400px] md:h-[540px]" />
          </div>
        </div>
      </header>

      <section id="steps" className="bg-go py-14 text-deep">
        <div className={`${wrap} grid gap-10 md:grid-cols-3`}>
          {steps.map(([img, title, text]) => (
            <div key={title}><div className="flex h-32 items-end"><img src={`/3d/${img}.webp`} alt="" className="max-h-32 w-auto max-w-[200px]" /></div><h2 className="mt-5 mb-1.5 text-[27px] leading-tight">{title}</h2>{text}</div>
          ))}
        </div>
      </section>

      <main>
        <section id="join" className="bg-mist py-16 sm:py-20">
          <div className={`${wrap} flex flex-col gap-7`}>
            <div className="flex flex-wrap items-end justify-between gap-5">
              <h2 className={big}>Join a January ajor</h2>
              <div className="flex gap-2.5">
                {(['daily', 'weekly', 'monthly'] as const).map((f) => <button key={f} onClick={() => { setTab(f); setPicked(null) }} aria-pressed={show === f} className={`key px-4 text-[17px] capitalize sm:px-5 ${show === f ? '' : 'key-white'}`}>{f}</button>)}
              </div>
            </div>
            <div className="grid items-start gap-7 lg:grid-cols-[1.55fr_1fr]">
              <div className="grid gap-5 sm:grid-cols-2">
                {shown.map((p) => {
                  const open = groupFor(p)?.joinSlots ?? [], on = current && same(p, current)
                  return (
                    <button key={`${p.contributionKobo}-${p.payoutKobo}`} aria-pressed={on} onClick={() => { setPicked(p); if (window.innerWidth < 1024) setTimeout(() => document.getElementById('pick')?.scrollIntoView(), 30) }}
                      className={`flex min-h-48 flex-col justify-between gap-3 rounded-3xl px-6 py-5 text-left text-deep transition active:translate-y-1.5 active:shadow-none ${on ? 'bg-go shadow-[0_8px_0_#14713a]' : 'bg-white shadow-[0_8px_0_#b5dcc2]'}`}>
                      <span className="flex w-full items-start justify-between gap-2"><span className="text-base font-bold">Collect<span className="block text-4xl leading-tight font-black tracking-tighter">{naira(p.payoutKobo)}</span></span><img src={`/3d/${pile(p.payoutKobo)}.webp`} alt="" className="w-[78px]" /></span>
                      <span className="text-base"><span className="block text-xl font-extrabold">Pay {naira(p.contributionKobo)} {p.frequency}</span>{p.slotsCount} slots, one cash-out {every(p)}{open.length > 0 && <span className="block font-extrabold">Open slots: {open.join(', ')}</span>}</span>
                    </button>
                  )
                })}
              </div>
              <div id="pick" className="app scroll-mt-4 rounded-[28px] bg-forest p-6 text-white shadow-[0_10px_0_#021a0b] sm:p-7">
                {current && <JoinBox key={`${current.contributionKobo}-${current.payoutKobo}-${current.frequency}`} terms={current} group={groupFor(current)} reload={reload} />}
              </div>
            </div>
          </div>
        </section>

        <section className="bg-forest pt-16 text-white">
          <div className={`${wrap} grid items-end gap-10 md:grid-cols-2`}>
            <div className="flex flex-col gap-4 md:pb-16"><h2 className={big}>Pay on time and climb to the top</h2><p className="text-xl">You earn points for paying on time, never for paying more. See your streak and your place in your ajor.</p></div>
            <img src="/3d/podium.webp" alt="Three members on a winners' podium with gold coins" className="w-full" />
          </div>
        </section>

        <section id="rules" className="py-16 sm:py-20">
          <div className={`${wrap} grid gap-8 md:grid-cols-[1fr_1.7fr] md:gap-16`}>
            <h2 className={big}>Know the rules before you join</h2>
            <div className="flex flex-col gap-5">{rules.map(([title, text]) => <p key={title}><strong className="text-[21px] font-extrabold">{title}</strong> {text}</p>)}</div>
          </div>
        </section>
      </main>
      <footer className="bg-brand py-11 text-deep"><div className={`${wrap} text-[28px] font-black tracking-tight`}>Plan ahead. Choose wisely. Be ready.</div></footer>
    </div>
  )
}

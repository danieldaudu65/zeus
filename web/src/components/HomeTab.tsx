'use client'

import { useEffect, useState } from 'react'
import CountUp from '@/components/CountUp'
import { Bar, Button } from '@/components/ui'
import { day, daysUntil, naira, place } from '@/lib/format'
import type { Home, MemberGroup, Rank } from '@/lib/types'

const owed = (g: MemberGroup) => g.mySlots.reduce((s, x) => s + x.leftThisRound + x.oldDebt + x.feeOwed, 0)
const inDays = (date: string) => { const n = daysUntil(date); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days` }
const GUIDE_SEEN = 'zeus-guide-seen'
const soft = 'text-[0.9375rem] text-soft'

type Props = {
  name: string; groups: MemberGroup[]; rank?: Rank; latest: Home['latest']; openAjors: number
  pay: (id: string) => void; see: (id: string) => void; go: (tab: 'join' | 'alerts' | 'rank' | 'guide') => void
}

// Everything a member has in Zeus on one screen: what to pay, what is coming, and each ajor
export default function HomeTab({ name, groups, rank, latest, openAjors, pay, see, go }: Props) {
  const running = groups.filter((g) => g.status === 'active')
  const ahead = groups.filter((g) => g.status === 'filling').sort((a, b) => (a.startDate < b.startDate ? -1 : 1))
  const owing = running.filter((g) => owed(g)).sort((a, b) => (a.payee!.date < b.payee!.date ? -1 : 1))
  const total = owing.reduce((s, g) => s + owed(g), 0)
  const extra = owing.reduce((s, g) => s + g.mySlots.reduce((n, x) => n + x.oldDebt + x.feeOwed, 0), 0)
  const coming = groups.filter((g) => g.status !== 'completed').flatMap((g) => g.mySlots.filter((s) => !s.cashedOut).map((s) => ({ g, s }))).sort((a, b) => (a.s.date < b.s.date ? -1 : 1))
  const next = coming[0]
  const first = owing[0] ?? running[0] ?? ahead[0]

  // Shown until they open the guide or close this card
  const [newHere, setNewHere] = useState(false)
  useEffect(() => { try { setNewHere(!localStorage.getItem(GUIDE_SEEN)) } catch { /* private browsing */ } }, [])
  function seen() { setNewHere(false); try { localStorage.setItem(GUIDE_SEEN, 'yes') } catch { /* private browsing */ } }

  return (
    <div className="rise flex flex-col gap-4">
      <div><h1 className="text-3xl">Hi {name.split(' ')[0]}</h1><p className={soft}>{groups.length === 1 ? 'You are in 1 ajor.' : `You are in ${groups.length} ajors.`}</p></div>

      {latest && <button onClick={() => go('alerts')} className="flex items-center gap-3 rounded-2xl bg-line px-4 py-3 text-left text-[0.9375rem] leading-snug"><span aria-hidden="true" className="size-2.5 flex-none rounded-full bg-glow" /><span className="flex-1">{latest.text}</span></button>}

      <section className="solid relative overflow-hidden bg-go p-5 text-deep" style={{ boxShadow: '0 6px 0 #14713a' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/3d/coins3.webp" alt="" className="pointer-events-none absolute -top-1 -right-3 w-32" />
        <div className="relative pr-24">
          {total ? (
            <><p className="font-bold">To pay now</p><p className="text-[2.75rem] leading-tight font-black tracking-[-0.04em]"><CountUp to={total / 100} money /></p></>
          ) : running.length ? (
            <><p className="font-bold">This round</p><p className="text-[2.25rem] leading-tight font-black tracking-[-0.04em]">All paid</p></>
          ) : ahead.length ? (
            <><p className="font-bold">Next to start</p><p className="text-[2.25rem] leading-tight font-black tracking-[-0.04em]">{day(ahead[0].startDate)}</p></>
          ) : <><p className="font-bold">Your ajors</p><p className="text-[2.25rem] leading-tight font-black tracking-[-0.04em]">All finished</p></>}
        </div>
        <p className="relative">
          {total ? `Pay by 6 PM, ${day(owing[0].payee!.date, true)}.${owing.length > 1 ? ` Across ${owing.length} ajors.` : ''}${extra ? ` ${naira(extra)} of it is from before or late fees.` : ''}`
            : running.length ? 'Nothing to pay right now.'
              : ahead.length ? `You pay ${naira(ahead[0].contributionKobo * ahead[0].mySlots.length)} ${ahead[0].frequency}.` : 'Join another one when you are ready.'}
        </p>
        {first && <Button look="dark" className="relative mt-4 w-full" onClick={() => pay(first.id)}>{total ? 'Pay now' : 'Pay ahead'}</Button>}
      </section>

      {next && (
        <button onClick={() => see(next.g.id)} className="solid solid-white flex items-center justify-between gap-3 bg-white px-5 py-4 text-left text-forest">
          <span><span className="block text-[0.9375rem]">Your next cash-out</span><span className="block text-2xl font-extrabold tracking-tight">{naira(next.g.payoutKobo)}</span><span className="block text-[0.9375rem]">{day(next.s.date, true)}, slot {next.s.number}</span></span>
          {daysUntil(next.s.date) >= 0 && <span className="text-center text-[13px]"><span className="block text-3xl leading-none font-extrabold text-leaf">{daysUntil(next.s.date)}</span>{daysUntil(next.s.date) === 1 ? 'day' : 'days'}</span>}
        </button>
      )}

      <div className="grid grid-cols-2 gap-3.5">
        <div className="solid bg-panel px-4 py-3.5"><p className={soft}>Still to collect</p><p className="text-xl font-extrabold tracking-tight">{naira(coming.reduce((s, x) => s + x.g.payoutKobo, 0))}</p><p className={soft}>{coming.length === 1 ? '1 cash-out' : `${coming.length} cash-outs`}</p></div>
        <button onClick={() => go('rank')} className="solid bg-panel px-4 py-3.5 text-left"><span className={`block ${soft}`}>Zeus rank</span><span className="block text-xl font-extrabold">{rank?.me?.points ? place(rank.me.place) : 'Not yet'}</span><span className={`block ${soft}`}>{rank?.me?.points ? `${rank.me.points} points` : 'Pay to start'}</span></button>
      </div>

      {newHere && (
        <div className="flex items-center gap-2 rounded-2xl bg-line py-1.5 pr-1.5 pl-5">
          <button onClick={() => { seen(); go('guide') }} className="min-h-12 flex-1 text-left"><b className="block">New to Zeus?</b><span className={soft}>See how it works in 2 minutes</span></button>
          <button onClick={seen} aria-label="Close" className="grid size-11 flex-none place-items-center"><svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
        </div>
      )}

      <section>
        <h2 className="mb-2.5 text-xl">Your ajors</h2>
        <div className="flex flex-col gap-3.5">
          {groups.map((g) => {
            const left = owed(g), paid = g.mySlots.reduce((s, x) => s + x.paidThisRound, 0)
            return (
              <button key={g.id} onClick={() => see(g.id)} className="solid flex flex-col gap-2.5 bg-panel px-5 py-4 text-left">
                <span className="flex w-full items-start justify-between gap-3">
                  <span className="min-w-0"><b className="block truncate text-lg leading-tight font-extrabold">{g.name}</b><span className={soft}>{g.mySlots.length === 1 ? 'Slot' : 'Slots'} {g.mySlots.map((s) => s.number).join(' and ')} of {g.slotsCount}</span></span>
                  <span className={`flex-none rounded-lg px-2.5 py-1 text-[0.9375rem] font-bold ${g.status === 'active' && left ? 'bg-glow text-deep' : g.status === 'active' ? 'bg-go text-deep' : 'bg-line'}`}>{g.status === 'completed' ? 'Finished' : g.status === 'filling' ? `Starts ${inDays(g.startDate).replace(/^in -.*/, 'soon')}` : left ? `${naira(left)} left` : 'Paid'}</span>
                </span>
                {g.status === 'active' && <span className="block w-full"><Bar part={paid} whole={g.roundDueKobo * g.mySlots.length} /></span>}
                {g.status === 'active' && g.payee && <span className={soft}>Round {g.currentRound} of {g.slotsCount}. {g.mySlots.some((s) => s.number === g.payee!.number) ? 'You collect' : `${g.payee.name} collects`} {inDays(g.payee.date).startsWith('in -') ? `on ${day(g.payee.date)}` : inDays(g.payee.date)}.</span>}
              </button>
            )
          })}
        </div>
      </section>

      {openAjors > 0 && <button onClick={() => go('join')} className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border-2 border-line px-5 py-3 text-left font-bold"><span>{openAjors === 1 ? '1 ajor is open to join' : `${openAjors} ajors are open to join`}</span><span aria-hidden="true" className="text-2xl leading-none">+</span></button>}
    </div>
  )
}

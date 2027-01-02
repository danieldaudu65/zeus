'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import JoinPanel from '@/components/JoinPanel'
import { Button, Field, Notice } from '@/components/ui'
import { api, messageOf } from '@/lib/api'
import { whatsapp } from '@/lib/contact'
import { cycle, day, every, naira, totalPaid } from '@/lib/format'
import { useInstall } from '@/lib/install'
import type { Frequency, OpenGroup } from '@/lib/types'

const pile = (kobo: number) => (kobo >= 20000000 ? 'coins3' : kobo >= 10000000 ? 'coins2' : 'coins1')

/* eslint-disable @next/next/no-img-element */
// The form for one ajor. Anyone can ask for a slot. The app is only needed after an admin approves.
function JoinBox({ group, first, reload }: { group: OpenGroup; first: number; reload: () => Promise<void> }) {
  const { need } = useInstall()
  const [slot, setSlot] = useState(first)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState('')
  useEffect(() => { if (sent) document.getElementById('pick')?.scrollIntoView() }, [sent])

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!slot) return setError('Pick an open slot first.')
    const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    setBusy(true); setError('')
    try { await api('/public/join', 'POST', { ...v, group: group.id, slotNumber: slot }); setSent(v.name.trim().split(' ')[0]) } catch (err) { setError(messageOf(err)); void reload() }
    setBusy(false)
  }

  if (sent) return (
    <div className="flex flex-col items-start gap-4">
      <img src="/3d/tile.webp" alt="" className="pop w-60" />
      <h3 className="text-[2rem] leading-tight font-black">Request sent, {sent}</h3>
      <p>You asked for slot {slot} of {group.name}. An admin will message you on WhatsApp with your sign-in code.</p>
      <p>{need ? 'While you wait, put Zeus on your phone. When you have the code, open the app and choose “First time here”.' : 'When you have the code, open the sign-in page and choose “First time here”.'}</p>
      <Link href="/sign-in" className="key key-white flex items-center px-6">{need ? 'Get the app' : 'Go to sign in'}</Link>
    </div>
  )
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div><h3 className="text-[1.6875rem] leading-tight">{naira(group.payoutKobo)}, pay {naira(group.contributionKobo)} {group.frequency}</h3><p className="text-base font-bold">{group.name}</p><p className="text-base text-soft">You pay {naira(totalPaid(group))} in total over {cycle(group)}.</p></div>
      {group.openSlots.length ? (
        <>
          <JoinPanel group={group} slot={slot} pick={setSlot} />
          {group.joinSlots.length > 0 && (
            <>
              <Field name="name" label="Your name" autoComplete="name" maxLength={60} />
              <Field name="phone" label="WhatsApp number" type="tel" inputMode="tel" autoComplete="tel" />
              <Notice>{error}</Notice>
              <Button type="submit" disabled={busy} className="w-full">{busy ? 'Sending…' : slot ? `Ask for slot ${slot}` : 'Ask to join'}</Button>
              <p className="text-[0.9375rem] text-soft">Sending a request is free. Your slot is confirmed when an admin approves it and you make your first payment.</p>
            </>
          )}
        </>
      ) : <p>{group.status === 'active' ? 'This ajor has already started. Pick another one, or ask an admin when the next one opens.' : 'Every slot is taken. Pick another one, or ask an admin when the next one opens.'}</p>}
      <a href={`https://wa.me/${whatsapp}`} className="py-2 font-extrabold underline underline-offset-4">Ask an admin on WhatsApp</a>
    </form>
  )
}

// What a card says about its ajor
function note(g: OpenGroup) {
  if (g.joinSlots.length) return `Open slots: ${g.joinSlots.join(', ')}`
  if (g.status === 'active') return `Running, round ${g.currentRound} of ${g.slotsCount}`
  return g.openSlots.length ? 'No slot for new members' : 'Full'
}

export type Ajors = { data: { groups: OpenGroup[] } | null; error: string; reload: () => Promise<void> }
// Every current ajor, straight from the server. Shown on the website and on /join.
export default function JoinSection({ ajors, start }: { ajors: Ajors; start?: { id: string; slot: number } | null }) {
  const { data, error, reload } = ajors
  const [tab, setTab] = useState<Frequency | null>(null)
  const [picked, setPicked] = useState('')
  useEffect(() => { if (start) { setTab(null); setPicked(start.id) } }, [start])
  // Ajors with a free slot come first
  const rank = (g: OpenGroup) => (g.joinSlots.length ? 0 : g.status === 'active' ? 2 : 1)
  const groups = [...(data?.groups ?? [])].sort((a, b) => rank(a) - rank(b))
  const chosen = groups.find((g) => g.id === picked)
  const tabs = (['daily', 'weekly', 'monthly'] as const).filter((f) => groups.some((g) => g.frequency === f))
  const show = tab ?? (chosen ?? groups[0])?.frequency
  const shown = groups.filter((g) => g.frequency === show)
  const current = chosen?.frequency === show ? chosen : shown[0]

  return (
    <section id="join" className="bg-mist py-16 sm:py-20">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-7 px-5">
        <div data-in-each="up" className="flex flex-wrap items-end justify-between gap-5">
          <h2 className="text-4xl leading-[1.05] font-black tracking-[-0.035em] sm:text-[3.125rem]">Our ajors right now</h2>
          {tabs.length > 1 && <div className="flex gap-2.5">
            {tabs.map((f) => <button key={f} onClick={() => { setTab(f); setPicked('') }} aria-pressed={show === f} className={`key px-4 text-[1.0625rem] capitalize sm:px-5 ${show === f ? '' : 'key-white'}`}>{f}</button>)}
          </div>}
        </div>
        {!current ? <div role="status" className="flex flex-col items-start gap-3 text-xl"><p>{!data ? error || 'Checking our ajors…' : 'No ajor is open right now. Ask an admin when the next one starts.'}</p>{(data || error) && <a href={`https://wa.me/${whatsapp}`} className="py-2 font-extrabold underline underline-offset-4">Ask an admin on WhatsApp</a>}</div> : (
          <div className="grid items-start gap-7 lg:grid-cols-[1.55fr_1fr]">
            <div data-in-each="pop" className="grid gap-5 sm:grid-cols-2">
              {shown.map((g) => {
                const on = g.id === current.id
                return (
                  <button key={g.id} aria-pressed={on} onClick={() => { setPicked(g.id); if (window.innerWidth < 1024) setTimeout(() => document.getElementById('pick')?.scrollIntoView(), 30) }}
                    className={`tilt flex min-h-48 flex-col justify-between gap-3 rounded-3xl px-6 py-5 text-left text-deep transition active:translate-y-1.5 active:shadow-none ${on ? 'bg-go shadow-[0_8px_0_#14713a]' : 'bg-white shadow-[0_8px_0_#b5dcc2]'}`}>
                    <span className="flex w-full items-start justify-between gap-2"><span className="text-base font-bold">Collect<span className="block text-4xl leading-tight font-black tracking-tighter">{naira(g.payoutKobo)}</span></span><img src={`/3d/${pile(g.payoutKobo)}.webp`} alt="" className="w-[78px]" /></span>
                    <span className="text-base"><span className="block text-xl font-extrabold">Pay {naira(g.contributionKobo)} {g.frequency}</span><span className="block font-bold">{g.name}</span>{g.slotsCount} slots, one cash-out {every(g)}.{g.status !== 'active' && ` Starts ${day(g.startDate)}.`}<span className="block font-extrabold">{note(g)}</span></span>
                  </button>
                )
              })}
            </div>
            <div id="pick" data-in="right" className="app scroll-mt-4 rounded-[28px] bg-forest p-6 text-white shadow-[0_10px_0_#021a0b] sm:p-7">
              <JoinBox key={`${current.id}-${start?.id === current.id ? start.slot : 0}`} group={current} first={start?.id === current.id ? start.slot : 0} reload={reload} />
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

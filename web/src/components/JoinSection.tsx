'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import JoinPanel from '@/components/JoinPanel'
import { Button, Field, Notice } from '@/components/ui'
import { api, messageOf, useLoad } from '@/lib/api'
import { cycle, every, naira, totalPaid } from '@/lib/format'
import { useInstall } from '@/lib/install'
import { packages } from '@/lib/packages'
import type { Frequency, OpenGroup, Terms } from '@/lib/types'

const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP
const same = (a: Terms, b: Terms) => a.frequency === b.frequency && a.contributionKobo === b.contributionKobo && a.payoutKobo === b.payoutKobo && a.paymentsPerRound === b.paymentsPerRound && a.slotsCount === b.slotsCount
const pile = (kobo: number) => (kobo >= 20000000 ? 'coins3' : kobo >= 10000000 ? 'coins2' : 'coins1')

/* eslint-disable @next/next/no-img-element */
// The form for one package. On a phone's browser it asks for the app instead.
function JoinBox({ terms, group, reload }: { terms: Terms; group?: OpenGroup; reload: () => Promise<void> }) {
  const { need } = useInstall()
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
      <p>When you have the code, open the sign-in page and choose “First time here”.</p>
      <Link href="/sign-in" className="key key-white flex items-center px-6">Go to sign in</Link>
    </div>
  )
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div><h3 className="text-[27px] leading-tight">{naira(terms.payoutKobo)}, pay {naira(terms.contributionKobo)} {terms.frequency}</h3><p className="text-base text-soft">You pay {naira(totalPaid(terms))} in total over {cycle(terms)}.</p></div>
      {group ? (
        <>
          <JoinPanel group={group} slot={slot} pick={setSlot} />
          {group.joinSlots.length > 0 && need && (
            <>
              <Link href="/join" className="key flex w-full items-center justify-center">Get the app to join</Link>
              <p className="text-[15px] text-soft">Look around as much as you like. You join and pay in the Zeus app.</p>
            </>
          )}
          {group.joinSlots.length > 0 && !need && (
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

// Every package, with its open slots. Shown on the website and on /join inside the app.
export default function JoinSection() {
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

  return (
    <section id="join" className="bg-mist py-16 sm:py-20">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-7 px-5">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <h2 className="text-4xl leading-[1.05] font-black tracking-[-0.035em] sm:text-[50px]">Join a January ajor</h2>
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
                  className={`tilt flex min-h-48 flex-col justify-between gap-3 rounded-3xl px-6 py-5 text-left text-deep transition active:translate-y-1.5 active:shadow-none ${on ? 'bg-go shadow-[0_8px_0_#14713a]' : 'bg-white shadow-[0_8px_0_#b5dcc2]'}`}>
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
  )
}

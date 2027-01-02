import type { ReactNode } from 'react'
import { day, daysUntil, every, naira } from '@/lib/format'
import type { OpenGroup } from '@/lib/types'
import { cashOut } from './JoinPanel'

/* eslint-disable @next/next/no-img-element */
const Phone = ({ title, text, children }: { title: string; text: string; children: ReactNode }) => (
  <figure className="flex w-[270px] flex-none snap-center flex-col gap-6 md:w-auto">
    <div aria-hidden="true" className="mx-auto flex h-[480px] w-[262px] flex-col gap-2.5 overflow-hidden rounded-[38px] border-[7px] border-[#021a0b] bg-deep p-4 text-[13px] leading-snug shadow-[0_12px_0_#021a0b] outline-2 outline-line">{children}</div>
    <figcaption><h3 className="text-[1.5625rem] leading-tight">{title}</h3><p className="mt-1.5 text-soft">{text}</p></figcaption>
  </figure>
)

// Small pictures of the app screens. The amounts, dates and slots are the ones of a current ajor.
// Names and payments are private, so they are never shown here.
export default function AppSection({ groups }: { groups: OpenGroup[] }) {
  const taken = (g: OpenGroup) => g.slotsCount - g.openSlots.length
  const g = [...groups].sort((a, b) => taken(b) - taken(a))[0]
  if (!g) return null
  const next = groups.find((x) => x.joinSlots.length) ?? g
  const slot = Math.min(7, g.slotsCount), date = cashOut(g, slot), left = daysUntil(date)
  const due = naira(g.contributionKobo * g.paymentsPerRound), pay = `${naira(g.contributionKobo)} ${g.frequency}`
  const state = (n: number) => (g.status === 'active' && n < (g.currentRound ?? 0) ? 'Cashed out' : g.openSlots.includes(n) ? 'Open' : 'Taken')
  return (
    <section id="app" className="app overflow-hidden bg-panel py-16 text-white sm:py-20">
      <div className="mx-auto w-full max-w-[1200px] px-5">
        <h2 data-in="left" className="max-w-[15em] text-4xl leading-[1.05] font-black tracking-[-0.035em] sm:text-[3.125rem]">Your whole ajor, on your phone</h2>
        <p data-in="left" className="mt-4 max-w-[34em] text-xl">No more scrolling through a group chat to find out who has paid.</p>
        <div data-in-each="pop" className="-mx-5 mt-10 flex snap-x snap-mandatory gap-7 overflow-x-auto px-5 pb-4 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:gap-10 md:overflow-visible md:px-0">
          <Phone title="See what you need to pay" text="Your balance, your cash-out date and how your group is doing.">
            <img src="/3d/tile.webp" alt="" className="mx-auto h-32 object-contain" />
            <div className="flex flex-col gap-2 rounded-2xl bg-panel p-4"><span className="text-soft">{pay}, {naira(g.payoutKobo)} {every(g)}</span><b className="text-[1.6875rem] leading-none">{due} left</b><span className="block h-2.5 rounded-full bg-forest" /><span className="text-soft">Pay by 6 PM on {day(cashOut(g, 1))}.</span></div>
            <div className="flex items-center justify-between rounded-2xl bg-white p-4 text-forest"><span>Your cash-out, slot {slot}<b className="block text-lg leading-tight">{naira(g.payoutKobo)} on {day(date)}</b></span>{left > 0 && <b className="text-2xl text-leaf">{left}<span className="block text-[12px] font-medium">{left === 1 ? 'day' : 'days'}</span></b>}</div>
            <div className="rounded-2xl bg-go p-3 text-center text-base font-extrabold text-deep">Pay now</div>
          </Phone>
          <Phone title="See every slot and date" text="Who is next, when they collect and who has paid, in one list.">
            <b className="pt-2 text-[1.4375rem]">{pay}</b>
            <span className="mb-1 text-soft">{taken(g)} of {g.slotsCount} slots taken. {g.status === 'active' ? `Round ${g.currentRound} of ${g.slotsCount}.` : `Starts ${day(g.startDate)}.`}</span>
            {Array.from({ length: Math.min(7, g.slotsCount) }, (_, i) => i + 1).map((n) => <span key={n} className={`flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-[0.9375rem] ${n === slot ? 'bg-line' : ''}`}><b className="w-4">{n}</b><span className="flex-1 font-bold">{day(cashOut(g, n))}</span><span className={state(n) === 'Open' ? 'text-glow' : 'text-soft'}>{state(n)}</span></span>)}
          </Phone>
          <Phone title="Get told at once" text="A message on your phone when a payment is confirmed or your cash-out is sent.">
            <b className="pt-8 text-center text-[3.25rem] leading-none">6:04</b><span className="mb-6 text-center text-soft">{day(date, true)}</span>
            {[['Zeus Ajor', `Your ${naira(g.payoutKobo)} cash-out has been sent.`], ['Zeus Ajor', `Your ${due} for ${pay} is confirmed.`], ['A new ajor is open', `Pay ${naira(next.contributionKobo)} ${next.frequency}, collect ${naira(next.payoutKobo)}.`]].map(([t, m]) => <span key={m} className="flex gap-2.5 rounded-2xl bg-white p-3 text-forest"><img src="/icon.svg" alt="" width={32} height={32} className="flex-none self-start" /><span><b className="block">{t}</b>{m}</span></span>)}
          </Phone>
        </div>
      </div>
    </section>
  )
}

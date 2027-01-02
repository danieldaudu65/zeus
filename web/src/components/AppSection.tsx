import type { ReactNode } from 'react'

/* eslint-disable @next/next/no-img-element */
const Phone = ({ title, text, children }: { title: string; text: string; children: ReactNode }) => (
  <figure className="flex w-[270px] flex-none snap-center flex-col gap-6 md:w-auto">
    <div aria-hidden="true" className="mx-auto flex h-[480px] w-[262px] flex-col gap-2.5 overflow-hidden rounded-[38px] border-[7px] border-[#021a0b] bg-deep p-4 text-[13px] leading-snug shadow-[0_12px_0_#021a0b] outline-2 outline-line">{children}</div>
    <figcaption><h3 className="text-[1.5625rem] leading-tight">{title}</h3><p className="mt-1.5 text-soft">{text}</p></figcaption>
  </figure>
)
const Bar = ({ part }: { part: number }) => <span className="block h-2.5 overflow-hidden rounded-full bg-forest"><span className="block h-full rounded-full bg-go" style={{ width: `${part}%` }} /></span>
const circle: [string, string, string][] = [['1', 'Bola', 'Paid'], ['2', 'Chidi', 'Paid'], ['3', 'You', 'Part paid'], ['4', 'Funke', 'Paid'], ['5', 'Ibrahim', 'Paid'], ['6', 'Ngozi', 'Not yet']]

// Small pictures of the real app screens, with made-up members
export default function AppSection() {
  return (
    <section id="app" className="app overflow-hidden bg-panel py-16 text-white sm:py-20">
      <div className="mx-auto w-full max-w-[1200px] px-5">
        <h2 data-in="left" className="max-w-[15em] text-4xl leading-[1.05] font-black tracking-[-0.035em] sm:text-[3.125rem]">Your whole ajor, on your phone</h2>
        <p data-in="left" className="mt-4 max-w-[34em] text-xl">No more scrolling through a group chat to find out who has paid. These screens show example members.</p>
        <div data-in-each="pop" className="-mx-5 mt-10 flex snap-x snap-mandatory gap-7 overflow-x-auto px-5 pb-4 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:gap-10 md:overflow-visible md:px-0">
          <Phone title="See what is left to pay" text="Your balance, your cash-out date and how your group is doing.">
            <img src="/3d/tile.webp" alt="" className="mx-auto h-32 object-contain" />
            <div className="flex flex-col gap-2 rounded-2xl bg-panel p-4"><span className="text-soft">₦550 daily, ₦50,000 every 10 days</span><b className="text-[1.6875rem] leading-none">₦1,650 left</b><Bar part={70} /><span className="text-soft">₦3,850 of ₦5,500 paid this round.</span></div>
            <div className="flex items-center justify-between rounded-2xl bg-white p-4 text-forest"><span>Your cash-out, slot 3<b className="block text-lg leading-tight">₦50,000 on 30 Jan</b></span><b className="text-2xl text-leaf">6<span className="block text-[12px] font-medium">days</span></b></div>
            <div className="rounded-2xl bg-go p-3 text-center text-base font-extrabold text-deep">Pay now</div>
          </Phone>
          <Phone title="Know who has paid" text="Every slot, every date and every payment status in one list.">
            <b className="pt-2 text-[1.4375rem]">Round 3 of 10</b>
            <span className="mb-1 text-soft">You cash out on 30 January. ₦52,800 of ₦55,000 is in.</span>
            {circle.map(([n, name, state]) => <span key={n} className={`flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-[0.9375rem] ${name === 'You' ? 'bg-line' : ''}`}><b className="w-4">{n}</b><span className="flex-1 font-bold">{name}</span><span className={state === 'Paid' ? 'text-lite' : 'text-soft'}>{state}</span></span>)}
          </Phone>
          <Phone title="Get told at once" text="A message on your phone when a payment is confirmed or your cash-out is sent.">
            <b className="pt-8 text-center text-[3.25rem] leading-none">6:04</b><span className="mb-6 text-center text-soft">Saturday 30 January</span>
            {[['Zeus Ajor', 'Your ₦50,000 cash-out has been sent.'], ['Zeus Ajor', 'Your ₦1,650 for ₦550 daily is confirmed.'], ['A new ajor is open', 'Pay ₦1,100 daily, collect ₦100,000.']].map(([t, m]) => <span key={m} className="flex gap-2.5 rounded-2xl bg-white p-3 text-forest"><img src="/icon.svg" alt="" width={32} height={32} className="flex-none self-start" /><span><b className="block">{t}</b>{m}</span></span>)}
          </Phone>
        </div>
      </div>
    </section>
  )
}

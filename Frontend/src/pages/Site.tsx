import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLoad } from '../api'
import { Logo } from '../components/ui'
import { cycle, every, naira, totalPaid } from '../format'
import { packages } from '../packages'
import { useSession } from '../session'
import type { Frequency, Terms } from '../types'

const wrap = 'mx-auto w-full max-w-[1160px] px-5'
const big = 'text-4xl leading-[1.08] sm:text-[46px]'

function Ring() {
  return (
    <svg viewBox="0 0 460 460" className="w-full max-w-[440px]" role="img" aria-label="Ten slots in a circle. Slots 1 to 3 have cashed out and slot 4 collects 50,000 naira this round.">
      <circle cx="230" cy="230" r="176" fill="none" stroke="#1a2fa8" strokeWidth="14" />
      <path d="M230 54A176 176 0 0 1 397.4 284.4" fill="none" stroke="#2fc15c" strokeWidth="14" />
      {Array.from({ length: 10 }, (_, i) => {
        const x = 230 + 176 * Math.sin((i * Math.PI) / 5)
        const y = 230 - 176 * Math.cos((i * Math.PI) / 5)
        const now = i === 3
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={now ? 42 : 27} fill={now ? '#fff' : i < 3 ? '#2fc15c' : '#1a2fa8'} />
            <text x={x} y={y + (now ? 13 : 8)} textAnchor="middle" fontSize={now ? 38 : 22} fontWeight="800" fill={now ? '#03126b' : i < 3 ? '#020b45' : '#fff'}>{i + 1}</text>
          </g>
        )
      })}
      <g textAnchor="middle" fill="#fff">
        <text x="230" y="206" fontSize="20" fontWeight="700">Slot 4 collects</text>
        <text x="230" y="252" fontSize="46" fontWeight="800" letterSpacing="-1.5">₦50,000</text>
        <text x="230" y="282" fontSize="18">then slot 5 is next</text>
      </g>
    </svg>
  )
}

const rules = [
  ['Pay by 6 PM.', 'A late payment has a ₦1,000 fee, and repeated delays can move your number down.'],
  ['Your first payment confirms your slot.', 'There is no refund after that. To leave, find someone to take over your slot.'],
  ['Verification comes before cash-out.', 'You will need ID details, a guarantor and a short call with an admin.'],
  ['New members start at slots 7 to 10.', 'Finish an ajor without issues to qualify for earlier slots.'],
]

export default function Site() {
  const { user } = useSession()
  const [show, setShow] = useState<Frequency>('daily')
  const { data } = useLoad<{ groups: (Terms & { id: string; openSlots: number[] })[] }>('/public/packages')
  const openSlots = (t: Terms) => data?.groups.filter((g) =>
    g.frequency === t.frequency && g.contributionKobo === t.contributionKobo && g.payoutKobo === t.payoutKobo && g.paymentsPerRound === t.paymentsPerRound,
  ).flatMap((g) => g.openSlots) ?? []

  return (
    <div className="text-lg leading-normal">
      <header className="bg-navy pt-6 pb-16 text-white">
        <div className={`${wrap} flex flex-col gap-10`}>
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 text-base font-bold sm:gap-x-7 sm:text-lg">
            <span className="mr-auto"><Logo size={34} /></span>
            <a href="#packages" className="py-2.5">Packages</a>
            <a href="#rules" className="py-2.5">Rules</a>
            <Link to={user ? (user.role === 'member' ? '/app' : '/admin') : '/sign-in'} className="py-2.5 underline underline-offset-4">{user ? 'My ajor' : 'Sign in'}</Link>
          </nav>
          <div className="grid items-center gap-12 md:grid-cols-2">
            <div className="flex flex-col items-start gap-6">
              <h1 className="text-5xl leading-[1.02] tracking-[-0.035em] sm:text-[66px]">Save together. Cash out in turn.</h1>
              <p className="max-w-[30em] text-xl">Pick a package and a slot. Everyone pays the same amount, and each round one member collects the full payout.</p>
              <a href="#packages" className="rounded-2xl bg-go px-7 py-4 text-xl font-extrabold text-night">See January packages</a>
            </div>
            <div className="flex justify-center"><Ring /></div>
          </div>
        </div>
      </header>

      <section className="bg-go py-14 text-night">
        <div className={`${wrap} grid gap-9 md:grid-cols-3`}>
          <div><h2 className="mb-1.5 text-[26px]">Choose your slot</h2>Your slot number sets your cash-out date, so you can plan for rent, fees or stock.</div>
          <div><h2 className="mb-1.5 text-[26px]">Pay on time</h2>Transfer, upload your receipt and see your balance update once it is confirmed.</div>
          <div><h2 className="mb-1.5 text-[26px]">Collect, then keep paying</h2>When your turn comes you collect the full payout. You still pay until every slot has collected.</div>
        </div>
      </section>

      <main>
        <section id="packages" className="py-20">
          <div className={`${wrap} flex flex-col gap-7`}>
            <div className="flex flex-wrap items-end justify-between gap-5">
              <h2 className={big}>January packages</h2>
              <div className="flex gap-2">
                {(['daily', 'weekly', 'monthly'] as const).map((f) => (
                  <button key={f} onClick={() => setShow(f)} aria-pressed={show === f} className={`h-12 rounded-[14px] border-2 border-navy px-4 text-[17px] font-bold capitalize sm:px-5 ${show === f ? 'bg-navy text-white' : ''}`}>{f}</button>
                ))}
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {packages.filter((p) => p.frequency === show).map((p) => {
                const open = openSlots(p)
                return (
                  <article key={`${p.contributionKobo}-${p.payoutKobo}`} className="flex flex-col gap-4 rounded-3xl bg-mist px-7 py-6">
                    <div>Collect<div className="text-[42px] leading-tight font-extrabold tracking-tight">{naira(p.payoutKobo)}</div></div>
                    <div className="text-xl font-bold">Pay {naira(p.contributionKobo)} {p.frequency}</div>
                    <div className="text-base">{p.slotsCount} slots, one cash-out {every(p)}.<br />You pay {naira(totalPaid(p))} in total over {cycle(p)}.</div>
                    {open.length > 0 && <div className="font-extrabold text-leaf">Open slots: {open.join(', ')}</div>}
                  </article>
                )
              })}
            </div>
            <p className="text-base">Slots are first come, first served. Ask an admin on WhatsApp to join.</p>
          </div>
        </section>

        <section className="bg-night py-[72px] text-white">
          <div className={`${wrap} grid items-center gap-12 md:grid-cols-2`}>
            <div className="flex flex-col gap-4">
              <h2 className={big}>Pay on time and climb the board</h2>
              <p className="text-xl">You earn points for paying on time, never for paying more. See your streak and your place in your ajor.</p>
            </div>
            <div aria-hidden="true" className="grid grid-cols-3 items-end gap-2.5 text-center leading-none font-extrabold text-night">
              <div className="h-44 rounded-t-3xl bg-go pt-5 text-6xl">2</div>
              <div className="h-60 rounded-t-3xl bg-white pt-5 text-8xl">1</div>
              <div className="h-32 rounded-t-3xl bg-[#b9c2ee] pt-5 text-5xl">3</div>
            </div>
          </div>
        </section>

        <section id="rules" className="py-20">
          <div className={`${wrap} grid gap-8 md:grid-cols-[1fr_1.7fr] md:gap-16`}>
            <h2 className={big}>Know the rules before you join</h2>
            <div className="flex flex-col gap-5">
              {rules.map(([title, text]) => <p key={title}><strong className="text-[21px] font-extrabold">{title}</strong> {text}</p>)}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-navy py-10 text-white"><div className={`${wrap} text-2xl font-extrabold tracking-tight`}>Plan ahead. Choose wisely. Be ready.</div></footer>
    </div>
  )
}

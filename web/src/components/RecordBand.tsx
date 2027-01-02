'use client'

import { useLoad } from '@/lib/api'
import CountUp from './CountUp'

export type Record = { paidOutKobo: number; cashOuts: number; ajors: number }

const coins = [[-3, 5.2, 0, 60], [3, 6.4, -2.6, 36], [9, 7, -4.6, 44], [84, 6.8, -5, 40], [89, 5.4, -0.9, 58], [95, 5.8, -3.1, 44]]

// How much Zeus has paid out. Hidden until there is something real to show.
export default function RecordBand() {
  const { data } = useLoad<{ record: Record }>('/public/record')
  const r = data?.record
  if (!r?.paidOutKobo) return null
  return (
    <section className="relative overflow-hidden bg-deep py-16 text-center text-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <div aria-hidden="true">{coins.map(([left, time, delay, size]) => <img key={left} src="/3d/coins1.webp" alt="" className="rain" style={{ left: `${left}%`, width: size, animationDuration: `${time}s`, animationDelay: `${delay}s` }} />)}</div>
      <div className="relative mx-auto max-w-[1200px] px-5">
        <h2 className="text-2xl sm:text-3xl">Paid out to members so far</h2>
        <p className="mt-1 text-[clamp(40px,11.5vw,104px)] leading-none font-black tracking-[-0.05em] text-glow"><CountUp to={Math.round(r.paidOutKobo / 100)} money ms={2200} /></p>
        <p className="mt-5 text-xl">{r.cashOuts} {r.cashOuts === 1 ? 'cash-out' : 'cash-outs'}{r.ajors > 0 && ` and ${r.ajors} finished ${r.ajors === 1 ? 'ajor' : 'ajors'}`}</p>
      </div>
    </section>
  )
}

'use client'

import { useState } from 'react'
import CountUp from '@/components/CountUp'
import Picker from '@/components/Picker'
import { cashOut } from '@/components/JoinPanel'
import { cycle, day, naira, totalPaid } from '@/lib/format'
import type { OpenGroup } from '@/lib/types'

const unit = { daily: 'day', weekly: 'week', monthly: 'month' } as const

// Lets people try one of the current ajors and a slot before they ask to join
export default function PlanSection({ groups }: { groups: OpenGroup[] }) {
  const [pick, setPick] = useState('')
  const [chosen, setSlot] = useState(7)
  const p = groups.find((g) => g.id === pick) ?? groups.find((g) => g.joinSlots.length) ?? groups[0]
  if (!p) return null
  const choices = groups.map((g) => ({ value: g.id, label: `${naira(g.contributionKobo)} ${g.frequency}`, note: `collect ${naira(g.payoutKobo)}, ${g.status === 'active' ? 'running' : `starts ${day(g.startDate)}`}` }))
  const slot = Math.min(chosen, p.slotsCount)
  const turn = slot * p.paymentsPerRound
  const before = turn * p.contributionKobo
  const after = totalPaid(p) - before
  return (
    <section id="plan" className="py-16 sm:py-20">
      <div className="mx-auto grid w-full max-w-[1200px] items-center gap-10 px-5 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
        <div data-in-each="left" className="flex flex-col gap-6">
          <h2 className="text-4xl leading-[1.05] font-black tracking-[-0.035em] sm:text-[3.125rem]">When would you collect?</h2>
          <p className="text-xl">Try an ajor and a slot. A later slot means you save more before your turn and have less to pay after it.</p>
          <Picker label="Ajor" value={p.id} onChange={setPick} options={choices} />
          <div role="group" aria-label="Slot">
            <p className="mb-2 text-base font-bold">Slot</p>
            <div className={`grid gap-x-2.5 gap-y-3 ${p.slotsCount === 12 ? 'grid-cols-6' : 'grid-cols-5'}`}>
              {Array.from({ length: p.slotsCount }, (_, i) => i + 1).map((n) => <button key={n} type="button" aria-label={`Slot ${n}`} aria-pressed={n === slot} onClick={() => setSlot(n)} className={`key slot ${n === slot ? '' : 'key-white border-2 border-[#a9d9b8]'}`}>{n}</button>)}
            </div>
          </div>
        </div>
        <div data-in="pop" className="solid flex flex-col gap-6 bg-forest p-7 text-white sm:p-10">
          <p className="text-xl" aria-live="polite">On {unit[p.frequency]} <b className="text-glow">{turn}</b> of {turn + after / p.contributionKobo}, you collect
            <span className="mt-1 block text-[clamp(38px,10vw,70px)] leading-none font-black tracking-[-0.05em]"><CountUp to={p.payoutKobo / 100} money ms={500} /></span>
          </p>
          <div>
            <div className="flex h-9 gap-1 overflow-hidden rounded-xl" aria-hidden="true">
              <span className="bg-go transition-[width] duration-500" style={{ width: `${(before / (before + after)) * 100}%` }} />
              <span className="flex-1 bg-line" />
            </div>
            <div className="mt-3 flex justify-between gap-4">
              <p>Paid by your turn<b className="block text-2xl text-go">{naira(before)}</b></p>
              <p className="text-right">Still to pay after<b className="block text-2xl">{after ? naira(after) : 'Nothing'}</b></p>
            </div>
          </div>
          <p className="text-base text-soft">You pay {naira(totalPaid(p))} in total over {cycle(p)}. Slot {slot} collects on {day(cashOut(p, slot), true)}. {p.joinSlots.includes(slot) ? 'It is open now.' : p.openSlots.includes(slot) ? `It is for members who have already finished an ajor with us. New members start from slot ${p.firstSlot}.` : 'It is already taken.'}</p>
          <a href="#join" className="key flex items-center justify-center px-8 text-xl">See open slots</a>
        </div>
      </div>
    </section>
  )
}

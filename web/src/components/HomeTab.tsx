'use client'

import CountUp from '@/components/CountUp'
import { Bar, Button } from '@/components/ui'
import { day, daysUntil, every, naira, place } from '@/lib/format'
import type { MemberGroup } from '@/lib/types'

const sum = (g: MemberGroup, key: 'paidThisRound' | 'leftThisRound' | 'oldDebt' | 'feeOwed' | 'credit') => g.mySlots.reduce((s, x) => s + x[key], 0)

export default function HomeTab({ g, pay }: { g: MemberGroup; pay: () => void }) {
  const owed = sum(g, 'leftThisRound') + sum(g, 'oldDebt') + sum(g, 'feeOwed')
  const debt = sum(g, 'oldDebt')
  const fee = sum(g, 'feeOwed')
  const credit = sum(g, 'credit')
  const due = g.roundDueKobo * g.mySlots.length
  const next = g.mySlots.find((s) => !s.cashedOut)
  const soft = 'text-[0.9375rem] text-soft'
  return (
    <div className="rise flex flex-col gap-3.5">
      <section className="flex flex-col gap-3.5 solid bg-panel p-6">
        <p className={soft}>{naira(g.contributionKobo)} {g.frequency}, {naira(g.payoutKobo)} {every(g)}</p>
        {g.status === 'active' ? (
          <>
            <div>
              <h1 className="text-[2.75rem] leading-tight">{owed ? <><CountUp to={owed / 100} money /> left</> : <span className="pop inline-block">All paid</span>}</h1>
              <p>{owed ? `Pay by ${day(g.payee!.date, true)}, 6 PM` : 'You are done for this round.'}</p>
            </div>
            <Bar part={sum(g, 'paidThisRound')} whole={due} />
            <p className={soft}>
              {naira(sum(g, 'paidThisRound'))} of {naira(due)} paid this round.
              {debt > 0 && ` ${naira(debt)} is from earlier rounds.`}
              {fee > 0 && ` ${naira(fee)} is a late fee.`}
              {credit > 0 && ` ${naira(credit)} is saved for the next round.`}
            </p>
          </>
        ) : (
          <h1 className="text-3xl">{g.status === 'filling' ? `Starts ${day(g.startDate)}` : 'This ajor is complete'}</h1>
        )}
        {g.status !== 'completed' && <Button onClick={pay}>{owed ? 'Pay now' : 'Pay ahead'}</Button>}
      </section>
      {next && (
        <section className="flex items-center justify-between gap-3 solid solid-white bg-white px-6 py-5 text-forest">
          <div><p className="text-[0.9375rem]">Your cash-out, slot {next.number} of {g.slotsCount}</p><p className="text-2xl font-extrabold tracking-tight">{naira(g.payoutKobo)} on {day(next.date)}</p></div>
          {daysUntil(next.date) >= 0 && <p className="text-center text-[13px]"><span className="block text-3xl leading-none font-extrabold text-leaf">{daysUntil(next.date)}</span>{daysUntil(next.date) === 1 ? 'day' : 'days'}</p>}
        </section>
      )}
      {g.rank.me && (
        <section className="grid grid-cols-2 gap-3.5">
          <div className="solid bg-panel px-5 py-4"><p className="text-[1.75rem] font-extrabold"><CountUp to={g.rank.me.streak} /></p><p className={soft}>{g.rank.me.streak === 1 ? 'round' : 'rounds'} on time in a row</p></div>
          <div className="solid bg-panel px-5 py-4"><p className="text-[1.75rem] font-extrabold">{g.rank.me.points ? place(g.rank.me.place) : '–'}</p><p className={soft}>{g.rank.me.points ? `with ${g.rank.me.points} points` : 'Pay a round to get a rank'}</p></div>
        </section>
      )}
      {g.status === 'active' && (
        <section className="flex flex-col gap-2 px-1 pt-1 text-[0.9375rem]">
          <p className="flex justify-between gap-3"><span>The whole group</span><strong>{naira(g.collectedKobo)} of {naira(g.potKobo)}</strong></p>
          <Bar part={g.collectedKobo} whole={g.potKobo} className="bg-white" track="bg-line" />
        </section>
      )}
    </div>
  )
}

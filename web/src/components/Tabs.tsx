'use client'

import Avatar from '@/components/Avatar'
import { Loading } from '@/components/ui'
import { useLoad } from '@/lib/api'
import { day, moment, naira, place } from '@/lib/format'
import type { MemberGroup, PayStatus, Rank as RankData } from '@/lib/types'

const label: Record<PayStatus, [string, string]> = {
  paid: ['Paid', 'text-lite'], part: ['Part paid', 'text-white'], none: ['Not yet', 'text-soft'], not_started: ['', ''],
}

export function Slots({ g, pick }: { g: MemberGroup; pick: (n: number) => void }) {
  return (
    <div>
      <h1 className="text-3xl">{g.status === 'active' ? `Round ${g.currentRound} of ${g.slotsCount}` : g.name}</h1>
      {g.payee && g.status === 'active' && <p className="mt-1 mb-4 text-soft">{g.payee.name} cashes out on {day(g.payee.date, true)}. {naira(g.collectedKobo)} of {naira(g.potKobo)} is in. A gold coin means paid.</p>}
      <ol className="cascade">
        {g.slots.map((s) => (
          <li key={s.number}><button onClick={() => pick(s.number)} className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left active:bg-line ${s.mine ? 'bg-line' : ''}`}>
            <span className="w-7 text-lg font-extrabold">{s.number}</span>
            <span className="min-w-0 flex-1"><span className="block truncate font-bold">{s.mine ? 'You' : s.name}</span><span className="text-[13px] text-soft">{s.cashedOut ? 'Cashed out' : `Cashes out ${day(s.date)}`}</span></span>
            <span className={`text-[0.9375rem] font-bold ${label[s.status][1]}`}>{label[s.status][0]}</span>
          </button></li>
        ))}
      </ol>
    </div>
  )
}

const ways = [['Pay a round on time', '+10'], ['Finish a day early', '+3'], ['3 rounds on time in a row', '+5'], ['5 rounds on time in a row', '+10'], ['Every round on time', '+30']]

// Everyone in Zeus, across all ajors
export function Rank({ rank }: { rank?: RankData }) {
  const top = rank?.top.filter((p) => p.points > 0) ?? []
  const me = rank?.me
  return (
    <div className="flex flex-col gap-5">
      {top.length > 0 && (
        <div className="grid grid-cols-3 text-center text-[0.9375rem] leading-snug">
          {[top[1], top[0], top[2]].map((p, i) => <div key={i}>{p && <><b className="block truncate text-lg">{p.name}</b>{p.points} points</>}</div>)}
        </div>
      )}
      <div>
        <h1 className="text-3xl">{me?.points ? `You're ${place(me.place)} with ${me.points} points` : top.length ? 'You have no points yet' : 'No rank yet'}</h1>
        <p className="mt-1 text-soft">{top.length ? `${me?.points ? `Out of ${rank?.people ?? top.length} members in all our ajors.` : 'Make a payment to get on the leaderboard.'}` : 'The leaderboard fills up as payments are confirmed.'}</p>
      </div>
      {top.length > 0 && (
        <section>
          <h2 className="mb-1 text-lg">Zeus leaderboard</h2>
          <ol className="cascade">
            {top.map((p, i) => <li key={i} className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 ${p.mine ? 'bg-line' : ''}`}><span className="w-7 text-lg font-extrabold">{p.place}</span><Avatar icon={p.icon} name={p.name} size={34} /><span className="min-w-0 flex-1 truncate font-bold">{p.mine ? 'You' : p.name}</span><span className="font-bold">{p.points}</span></li>)}
          </ol>
        </section>
      )}
      <section className="flex flex-col gap-2.5 rounded-3xl bg-panel p-6">
        <h2 className="text-lg">How to earn points</h2>
        {ways.map(([what, points]) => <p key={what} className="flex justify-between gap-3"><span>{what}</span><strong>{points}</strong></p>)}
      </section>
      <p className="text-[0.9375rem] text-soft">The 10 points build up as you pay, even before the ajor starts. In a 10-day round, each day paid is 1 point. If the round closes unpaid, its points are lost. Your points from every ajor add up. Paying a bigger amount, or holding more slots in one ajor, earns nothing extra. Equal points are split by who paid earlier.</p>
    </div>
  )
}

export function Alerts() {
  const { data, error, reload } = useLoad<{ items: { id: string; text: string; at: string; isNew: boolean }[] }>('/member/notifications')
  if (!data) return <Loading error={error} retry={reload} />
  return (
    <div>
      <h1 className="mb-3 text-3xl">Alerts</h1>
      {!data.items.length && <p className="text-soft">Nothing yet. Payment and cash-out updates will show here.</p>}
      <ul>{data.items.map((n) => <li key={n.id} className="border-b border-line py-3.5"><p className={n.isNew ? 'font-extrabold' : ''}>{n.text}</p><p className="text-[13px] text-soft">{moment(n.at)}</p></li>)}</ul>
    </div>
  )
}

'use client'

import { Loading } from '@/components/ui'
import { useLoad } from '@/lib/api'
import { day, moment, naira, place } from '@/lib/format'
import type { MemberGroup, PayStatus } from '@/lib/types'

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

const ways = [['Pay the round on time', '+10'], ['Finish a day early', '+3'], ['3 rounds on time in a row', '+5'], ['5 rounds on time in a row', '+10'], ['Every round on time', '+30']]

export function Rank({ g }: { g: MemberGroup }) {
  const top = g.rank.top.filter((p) => p.points > 0)
  const me = g.rank.me
  return (
    <div className="flex flex-col gap-5">
      {top.length > 0 && (
        <div className="grid grid-cols-3 text-center text-[0.9375rem] leading-snug">
          {[top[1], top[0], top[2]].map((p, i) => <div key={i}>{p && <><b className="block truncate text-lg">{p.name}</b>{p.points} points</>}</div>)}
        </div>
      )}
      <h1 className="text-3xl">{me?.points ? `You're ${place(me.place)} with ${me.points} points` : 'No rank yet'}</h1>
      {top.length === 0 && <p className="text-soft">The podium fills up as members finish paying their first round.</p>}
      <section className="flex flex-col gap-2.5 rounded-3xl bg-panel p-6">
        <h2 className="text-lg">How to earn points</h2>
        {ways.map(([what, points]) => <p key={what} className="flex justify-between gap-3"><span>{what}</span><strong>{points}</strong></p>)}
      </section>
      <p className="text-[0.9375rem] text-soft">Points reward paying on time, not paying more. Equal points are split by who paid earlier.</p>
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

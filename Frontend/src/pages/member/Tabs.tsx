import { Loading } from '../../components/ui'
import { useLoad } from '../../api'
import { day, moment, naira, place } from '../../format'
import type { MemberGroup, PayStatus } from '../../types'

const label: Record<PayStatus, [string, string]> = {
  paid: ['Paid', 'text-lite'], part: ['Part paid', 'text-white'], none: ['Not yet', 'text-soft'], not_started: ['', ''],
}

export function Slots({ g }: { g: MemberGroup }) {
  return (
    <div>
      <h1 className="text-3xl">{g.status === 'active' ? `Round ${g.currentRound} of ${g.slotsCount}` : g.name}</h1>
      {g.payee && g.status === 'active' && <p className="mt-1 mb-4 text-soft">{g.payee.name} cashes out on {day(g.payee.date, true)}. {naira(g.collectedKobo)} of {naira(g.potKobo)} is in.</p>}
      <ol>
        {g.slots.map((s) => (
          <li key={s.number} className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 ${s.mine ? 'bg-line' : ''}`}>
            <span className="w-7 text-lg font-extrabold">{s.number}</span>
            <span className="min-w-0 flex-1"><span className="block truncate font-bold">{s.mine ? 'You' : s.name}</span><span className="text-sm text-soft">{s.cashedOut ? 'Cashed out' : `Cashes out ${day(s.date)}`}</span></span>
            <span className={`text-[15px] font-bold ${label[s.status][1]}`}>{label[s.status][0]}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

const ways = [['Pay the round on time', '+10'], ['Finish a day early', '+3'], ['3 rounds on time in a row', '+5'], ['5 rounds on time in a row', '+10'], ['Every round on time', '+30']]

export function Rank({ g }: { g: MemberGroup }) {
  const top = g.rank.top.filter((p) => p.points > 0)
  const me = g.rank.me
  // second, first, third, so the winner stands in the middle
  const podium = [top[1], top[0], top[2]]
  const steps = ['h-36 bg-go', 'h-48 bg-white', 'h-30 bg-[#b9c2ee]']
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-3xl">{me?.points ? `You're ${place(me.place)} with ${me.points} points` : 'No rank yet'}</h1>
      {top.length > 0 ? (
        <div className="grid grid-cols-3 items-end gap-2 text-center text-night">
          {podium.map((p, i) => p ? (
            <div key={i} className={`rounded-t-[18px] px-1.5 pt-3.5 ${steps[i]}`}>
              <p className="text-4xl leading-none font-extrabold">{p.place}</p>
              <p className="mt-2 truncate font-extrabold">{p.name}</p><p className="text-sm">{p.points} points</p>
            </div>
          ) : <div key={i} />)}
        </div>
      ) : <p className="text-soft">The board fills up as members finish paying their first round.</p>}
      <section className="flex flex-col gap-2.5 rounded-3xl bg-panel p-6">
        <h2 className="text-lg">How to earn points</h2>
        {ways.map(([what, points]) => <p key={what} className="flex justify-between gap-3"><span>{what}</span><strong>{points}</strong></p>)}
      </section>
      <p className="text-[15px] text-soft">Points reward paying on time, not paying more. Equal points are split by who paid earlier.</p>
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
      <ul>{data.items.map((n) => <li key={n.id} className="border-b border-line py-3.5"><p className={n.isNew ? 'font-extrabold' : ''}>{n.text}</p><p className="text-sm text-soft">{moment(n.at)}</p></li>)}</ul>
    </div>
  )
}

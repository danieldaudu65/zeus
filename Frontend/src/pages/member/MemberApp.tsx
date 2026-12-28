import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLoad } from '../../api'
import { Bar, Button, Loading, Logo } from '../../components/ui'
import { day, daysUntil, every, naira, place } from '../../format'
import { useSession } from '../../session'
import type { Home, MemberGroup } from '../../types'
import Pay from './Pay'
import { Alerts, Rank, Slots } from './Tabs'

const tabs = ['Home', 'My ajor', 'Pay', 'Rank'] as const
type Tab = (typeof tabs)[number] | 'Alerts'

const sum = (g: MemberGroup, key: 'paidThisRound' | 'leftThisRound' | 'oldDebt' | 'credit') => g.mySlots.reduce((s, x) => s + x[key], 0)

function HomeTab({ g, go }: { g: MemberGroup; go: (t: Tab) => void }) {
  const owed = sum(g, 'leftThisRound') + sum(g, 'oldDebt')
  const debt = sum(g, 'oldDebt')
  const credit = sum(g, 'credit')
  const due = g.roundDueKobo * g.mySlots.length
  const next = g.mySlots.find((s) => !s.cashedOut)
  const soft = 'text-[15px] text-soft'
  return (
    <div className="flex flex-col gap-3.5">
      <section className="flex flex-col gap-3.5 rounded-3xl bg-panel p-6">
        <p className={soft}>{naira(g.contributionKobo)} {g.frequency}, {naira(g.payoutKobo)} {every(g)}</p>
        {g.status === 'active' ? (
          <>
            <div>
              <h1 className="text-[44px] leading-tight">{owed ? `${naira(owed)} left` : 'All paid'}</h1>
              <p>{owed ? `Pay by ${day(g.payee!.date, true)}, 6 PM` : 'You are done for this round.'}</p>
            </div>
            <Bar part={sum(g, 'paidThisRound')} whole={due} />
            <p className={soft}>
              {naira(sum(g, 'paidThisRound'))} of {naira(due)} paid this round.
              {debt > 0 && ` ${naira(debt)} is from earlier rounds or fees.`}
              {credit > 0 && ` ${naira(credit)} is saved for the next round.`}
            </p>
          </>
        ) : (
          <h1 className="text-3xl">{g.status === 'filling' ? `Starts ${day(g.startDate)}` : 'This ajor is complete'}</h1>
        )}
        {g.status !== 'completed' && <Button onClick={() => go('Pay')}>{owed ? 'Pay now' : 'Pay ahead'}</Button>}
      </section>
      {next && (
        <section className="flex items-center justify-between gap-3 rounded-3xl bg-white px-6 py-5 text-navy">
          <div><p className="text-[15px]">Your cash-out, slot {next.number} of {g.slotsCount}</p><p className="text-2xl font-extrabold tracking-tight">{naira(g.payoutKobo)} on {day(next.date)}</p></div>
          {daysUntil(next.date) >= 0 && <p className="text-center text-sm"><span className="block text-3xl leading-none font-extrabold text-leaf">{daysUntil(next.date)}</span>{daysUntil(next.date) === 1 ? 'day' : 'days'}</p>}
        </section>
      )}
      {g.rank.me && (
        <section className="grid grid-cols-2 gap-3.5">
          <div className="rounded-3xl bg-panel px-5 py-4"><p className="text-[28px] font-extrabold">{g.rank.me.streak}</p><p className={soft}>{g.rank.me.streak === 1 ? 'round' : 'rounds'} on time in a row</p></div>
          <div className="rounded-3xl bg-panel px-5 py-4"><p className="text-[28px] font-extrabold">{g.rank.me.points ? place(g.rank.me.place) : '–'}</p><p className={soft}>{g.rank.me.points ? `with ${g.rank.me.points} points` : 'Pay a round to get a rank'}</p></div>
        </section>
      )}
      {g.status === 'active' && (
        <section className="flex flex-col gap-2 px-1 pt-1 text-[15px]">
          <p className="flex justify-between gap-3"><span>The whole group</span><strong>{naira(g.collectedKobo)} of {naira(g.potKobo)}</strong></p>
          <Bar part={g.collectedKobo} whole={g.potKobo} className="bg-white" track="bg-line" />
        </section>
      )}
    </div>
  )
}

export default function MemberApp() {
  const { user, signOut } = useSession()
  const { data, error, reload } = useLoad<Home>('/member/home')
  const [tab, setTab] = useState<Tab>('Home')
  const [chosen, setChosen] = useState('')
  const group = data?.groups.find((g) => g.id === chosen) ?? data?.groups[0]

  return (
    <div className="min-h-dvh bg-night text-white">
      <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col">
        <header className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
          <Logo />
          <button onClick={() => { setTab('Alerts'); if (data) data.unread = 0 }} className="min-h-11 rounded-xl px-3 font-bold">
            Alerts{data?.unread ? <span className="ml-2 rounded-full bg-go px-2 py-0.5 text-sm text-night">{data.unread}</span> : null}
          </button>
        </header>
        <main className="flex-1 px-5 pb-8">
          {tab === 'Alerts' ? (
            <>
              <Alerts />
              <div className="mt-8 flex flex-wrap gap-3">
                {user?.role !== 'member' && <Link to="/admin" className="flex min-h-12 items-center rounded-2xl bg-white px-5 font-extrabold text-navy">Admin screen</Link>}
                <Button look="line" onClick={signOut}>Sign out</Button>
              </div>
            </>
          ) : !data ? <Loading error={error} retry={reload} /> : !group ? (
            <section className="mt-4 rounded-3xl bg-panel p-6"><h1 className="mb-2 text-3xl">Welcome, {user?.name}</h1><p>You don't have a slot yet. Ask an admin on WhatsApp to give you one.</p></section>
          ) : (
            <>
              {data.groups.length > 1 && (
                <label className="mb-4 block"><span className="sr-only">Choose an ajor</span>
                  <select value={group.id} onChange={(e) => setChosen(e.target.value)} className="h-12 w-full rounded-xl border-2 border-line bg-night px-3 text-[17px] font-bold">
                    {data.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                </label>
              )}
              {tab === 'Home' && <HomeTab g={group} go={setTab} />}
              {tab === 'My ajor' && <Slots g={group} />}
              {tab === 'Pay' && <Pay key={group.id} g={group} account={data.account} done={reload} />}
              {tab === 'Rank' && <Rank g={group} />}
            </>
          )}
        </main>
        <nav className="sticky bottom-0 grid grid-cols-4 bg-navy p-2 pb-[max(12px,env(safe-area-inset-bottom))]">
          {tabs.map((t) => (
            <button key={t} onClick={() => { setTab(t); window.scrollTo(0, 0) }} aria-current={tab === t ? 'page' : undefined} className={`h-13 rounded-[14px] font-bold ${tab === t ? 'bg-white text-navy' : ''}`}>{t}</button>
          ))}
        </nav>
      </div>
    </div>
  )
}

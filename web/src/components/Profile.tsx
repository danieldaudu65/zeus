'use client'

import { useEffect, useState } from 'react'
import Avatar, { Shape } from '@/components/Avatar'
import CountUp from '@/components/CountUp'
import { PushSetting } from '@/components/PushAsk'
import { Bar, Button, Loading, Notice } from '@/components/ui'
import { api, messageOf, useLoad } from '@/lib/api'
import { whatsapp } from '@/lib/contact'
import { faces, freeFaces, lock } from '@/lib/faces'
import { place } from '@/lib/format'
import { useSession } from '@/lib/session'

type Badge = { key: string; icon: string; name: string; how: string; won: boolean }
type Data = {
  since: string; icon: string; badges: Badge[]
  facts: { ajors: number; finished: number; payments: number; paidKobo: number; cashOuts: number; collectedKobo: number; points: number; place: number; streak: number; best: number; onTime: number; rounds: number }
}
const SEEN = 'zeus-badges-seen'
const soft = 'text-[0.9375rem] text-soft'

// A member's own page: their icon, their record and the badges they have won
export default function Profile({ go, changed }: { go: (tab: 'guide' | 'rank' | 'pay') => void; changed: () => unknown }) {
  const { user, setUser, signOut } = useSession()
  const { data, error, reload } = useLoad<Data>('/member/profile')
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')
  const [hint, setHint] = useState('')
  const [fresh, setFresh] = useState<string[]>([])

  // Badges won since this page was last opened on this phone
  const won = data?.badges.filter((b) => b.won).map((b) => b.key).join()
  useEffect(() => {
    if (won === undefined) return
    try {
      const old = (localStorage.getItem(SEEN) ?? '').split(',')
      setFresh((f) => [...f, ...won.split(',').filter((k) => k && !old.includes(k))])
      localStorage.setItem(SEEN, won)
    } catch { /* private browsing */ }
  }, [won])

  if (!user) return null
  if (!data) return <Loading error={error} retry={reload} />
  const { facts, badges } = data
  const icon = user.icon ?? data.icon
  const count = badges.filter((b) => b.won).length

  async function choose(next: string) {
    setBusy(next); setProblem('')
    try { await api('/member/icon', 'PUT', { icon: next }); setUser({ ...user!, icon: next }); void changed() } catch (e) { setProblem(messageOf(e)) }
    setBusy('')
  }
  const tile = (name: string, label: string) => (
    <button key={name} type="button" aria-label={label} aria-pressed={icon === name} disabled={!!busy} onClick={() => choose(name)} className={`grid aspect-square place-items-center rounded-[20px] border-[3px] transition-transform active:scale-90 ${icon === name ? 'border-white' : 'border-transparent'}`}><Avatar icon={name} name={user.name} size={48} /></button>
  )
  const box = (label: string, value: React.ReactNode, under: string) => <div className="solid bg-panel px-4 py-3.5"><p className={soft}>{label}</p><p className="text-xl font-extrabold tracking-tight">{value}</p><p className={soft}>{under}</p></div>

  return (
    <div className="rise flex flex-col gap-5">
      <section className="flex flex-col items-center gap-3 pt-2 text-center">
        <button type="button" key={icon} aria-label="Change icon" onClick={() => setPicking(!picking)} className="pop"><Avatar icon={icon} name={user.name} size={108} className="shadow-[0_7px_0_#021a0b]" /></button>
        <div><h1 className="text-3xl">{user.name}</h1><p className={soft}>In Zeus since {new Date(data.since).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' })}{user.verified && ', verified'}</p></div>
        <button type="button" aria-expanded={picking} onClick={() => setPicking(!picking)} className="min-h-[44px] rounded-xl bg-line px-5 font-bold">{picking ? 'Done' : 'Change icon'}</button>
        <Notice>{problem}</Notice>
        <div className="fold w-full" data-open={picking} inert={!picking}>
          <div>
            <div className="grid grid-cols-5 gap-1.5 rounded-3xl bg-forest p-3">
              {tile('', 'First letter of my name')}
              {freeFaces.map((n) => tile(n, faces[n].name))}
              {badges.map((b) => (b.won ? tile(b.icon, `${b.name} icon`) : (
                <button key={b.key} type="button" aria-label={`Locked. ${b.how}`} onClick={() => setHint(`${b.how} to unlock this one.`)} className="grid aspect-square place-items-center"><span className="grid size-12 place-items-center rounded-2xl border-2 border-dashed border-line text-soft"><Shape shape={lock} size={20} /></span></button>
              )))}
            </div>
            <p role="status" className={`mt-2 min-h-[1.4em] ${soft}`}>{hint || 'Locked icons open when you win their badge.'}</p>
          </div>
        </div>
      </section>

      <button type="button" onClick={() => go('rank')} className="solid flex items-center justify-between gap-3 bg-go px-5 py-4 text-left text-deep" style={{ boxShadow: '0 6px 0 #14713a' }}>
        <span><span className="block font-bold">Zeus rank</span><span className="block text-3xl font-black tracking-tight">{facts.place ? place(facts.place) : 'Not yet'}</span></span>
        <span className="text-right"><span className="block text-3xl font-black tracking-tight"><CountUp to={facts.points} /></span><span className="block font-bold">{facts.points === 1 ? 'point' : 'points'}</span></span>
      </button>

      <section>
        <h2 className="mb-2.5 text-xl">My record</h2>
        <div className="grid grid-cols-2 gap-3.5">
          {box('Paid in', <CountUp to={facts.paidKobo / 100} money />, `${facts.payments} ${facts.payments === 1 ? 'payment' : 'payments'}`)}
          {box('Collected', <CountUp to={facts.collectedKobo / 100} money />, `${facts.cashOuts} ${facts.cashOuts === 1 ? 'cash-out' : 'cash-outs'}`)}
          {box('On time', facts.rounds ? `${facts.onTime} of ${facts.rounds}` : 'None yet', 'rounds')}
          {box('Best streak', facts.best, facts.streak ? `${facts.streak} in a row now` : 'rounds in a row')}
        </div>
        <p className={`mt-1 ${soft}`}>{facts.ajors} {facts.ajors === 1 ? 'ajor' : 'ajors'}, {facts.finished} finished. Only you and the admins can see this.</p>
      </section>

      <section>
        <div className="mb-2 flex items-baseline justify-between"><h2 className="text-xl">Badges</h2><b>{count} of {badges.length}</b></div>
        <Bar part={count} whole={badges.length} />
        <ul className="mt-4 grid grid-cols-2 gap-3.5">
          {badges.map((b) => (
            <li key={b.key} className={`relative flex flex-col items-center gap-2 rounded-3xl px-3 py-4 text-center ${b.won ? 'bg-panel' : 'border-2 border-dashed border-line'}`}>
              {fresh.includes(b.key) && <span className="absolute top-2.5 right-2.5 rounded-lg bg-glow px-2 text-[13px] font-extrabold text-deep">New</span>}
              {b.won ? <Avatar icon={b.icon} name={b.name} size={56} className={fresh.includes(b.key) ? 'pop' : ''} /> : <span className="grid size-14 place-items-center rounded-[18px] bg-forest text-soft"><Shape shape={faces[b.icon].shape} size={30} /></span>}
              <span><b className="block leading-tight">{b.name}</b><span className={`block leading-snug ${soft}`}>{b.how}</span></span>
            </li>
          ))}
        </ul>
      </section>

      <PushSetting />
      <div className="flex flex-col">
        <button type="button" onClick={() => go('guide')} className="flex min-h-14 items-center justify-between border-b border-line text-left font-bold">How Zeus works<span aria-hidden="true">›</span></button>
        <button type="button" onClick={() => go('pay')} className="flex min-h-14 items-center justify-between border-b border-line text-left font-bold">My payments<span aria-hidden="true">›</span></button>
        <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer" className="flex min-h-14 items-center justify-between border-b border-line font-bold">Message an admin<span aria-hidden="true">›</span></a>
      </div>
      <Button look="line" onClick={signOut}>Sign out</Button>
    </div>
  )
}

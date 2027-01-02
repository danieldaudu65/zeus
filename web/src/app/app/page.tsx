'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import Avatar from '@/components/Avatar'
import Guide from '@/components/Guide'
import HomeTab from '@/components/HomeTab'
import JoinTab from '@/components/JoinTab'
import type { JoinData } from '@/components/JoinTab'
import Pay from '@/components/Pay'
import Picker from '@/components/Picker'
import Profile from '@/components/Profile'
import RoleSwitch, { homeFor } from '@/components/RoleSwitch'
import Stage from '@/components/Stage'
import type { StageApi, StageSlot } from '@/components/Stage'
import { PushSetting } from '@/components/PushAsk'
import { Alerts, Rank, Slots } from '@/components/Tabs'
import { Button, Loading, Logo } from '@/components/ui'
import { useLoad } from '@/lib/api'
import { naira } from '@/lib/format'
import { useSession } from '@/lib/session'
import type { Home, MemberGroup } from '@/lib/types'

const tabs = {
  home: ['Home', 'M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
  slots: ['My ajor', 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.4c2.2.8 3.5 2.9 3.5 5.6'],
  join: ['Join an ajor', 'M12 5v14M5 12h14'],
  pay: ['Pay', 'M18 9V5H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V7M16.5 14.500h.01'],
  rank: ['Rank', 'M7 4h10v6a5 5 0 0 1-10 0zM7 6H4v1.500A3.5 3.5 0 0 0 7.5 11M17 6h3v1.500a3.5 3.5 0 0 1-3.5 3.500M12 15v5M8 20h8'],
} as const
type Tab = keyof typeof tabs | 'alerts' | 'profile' | 'guide'
const order = Object.keys(tabs) as (keyof typeof tabs)[]
const height = { home: 0, slots: 43, join: 33, pay: 0, rank: 36, alerts: 0, profile: 0, guide: 0, party: 52 }

// Remembers small things on this phone, such as a celebration that was already shown
const memory = {
  get: (k: string) => { try { return localStorage.getItem(k) } catch { return 'yes' } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private browsing */ } },
}
const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p) } catch { /* not supported */ } }
const roundsPaid = (g?: MemberGroup) => (g && g.currentRound ? g.currentRound - (g.mySlots.every((s) => s.status === 'paid') ? 0 : 1) : 0)

export default function MemberApp() {
  const { user } = useSession()
  const isAdmin = !!user && user.role !== 'member'
  const { data, error, reload } = useLoad<Home>('/member/home')
  const join = useLoad<JoinData>('/member/join')
  const [tab, setTab] = useState<Tab>('home')
  const [chosen, setChosen] = useState('')
  const [joinId, setJoinId] = useState('')
  const [slot, setSlot] = useState(0)
  const [note, setNote] = useState('')
  const [tip, setTip] = useState('')
  const [party, setParty] = useState<{ slot: number; amount: number; done: boolean } | null>(null)
  const [seenAlerts, setSeenAlerts] = useState(false)
  const stage = useRef<StageApi | null>(null)
  const [stageReady, setStageReady] = useState(false)
  const scroller = useRef<HTMLElement>(null)
  const lastNote = useRef<string | null>(null)
  const partying = useRef(false)

  const group = data?.groups.find((g) => g.id === chosen) ?? data?.groups[0]
  const joining = join.data?.groups.find((g) => g.id === joinId) ?? join.data?.groups[0]

  // Opening the app from the home screen takes an admin to the side they used last
  const router = useRouter()
  useEffect(() => {
    if (user && homeFor(user) === '/admin' && new URLSearchParams(window.location.search).has('open')) router.replace('/admin')
  }, [user, router])

  // A notification about a new ajor opens the Join screen, and a message opens Alerts
  useEffect(() => { const t = new URLSearchParams(window.location.search).get('tab'); if (t === 'join' || t === 'alerts') setTab(t) }, [])

  // Look for news every 20 seconds while the app is open
  const reloadJoin = join.reload
  const refresh = useCallback(() => Promise.all([reload(), reloadJoin()]), [reload, reloadJoin])
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') void refresh() }, 20000)
    return () => clearInterval(t)
  }, [refresh])

  // A new alert slides in from the top, and a confirmed payment drops coins
  const latest = data?.latest
  useEffect(() => {
    if (!data) return
    const first = lastNote.current === null
    if (latest && latest.id !== lastNote.current) {
      setSeenAlerts(false)
      if (!first) { setNote(latest.text); buzz([14, 40, 14]) }
    }
    lastNote.current = latest?.id ?? ''
  }, [data, latest])
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 5000); return () => clearTimeout(t) }, [note])
  useEffect(() => { if (!tip) return; const t = setTimeout(() => setTip(''), 2600); return () => clearTimeout(t) }, [tip])

  // The first time the app is opened after a cash-out
  const paidOut = group?.mySlots.find((s) => s.cashedOut)
  useEffect(() => {
    if (!group || !paidOut || !stageReady || partying.current || memory.get(`zeus-party-${paidOut.id}`)) return
    partying.current = true
    setParty({ slot: paidOut.number, amount: paidOut.sentKobo, done: false })
  }, [group, paidOut, stageReady])
  const partySlot = party && !party.done ? party.slot : 0
  useEffect(() => {
    if (!partySlot || !paidOut) return
    void Promise.resolve(stage.current?.cashOut(partySlot)).then(() => {
      memory.set(`zeus-party-${paidOut.id}`, 'yes')
      buzz([30, 60, 30, 60, 60])
      setParty((p) => p && { ...p, done: true })
    })
  }, [partySlot, paidOut])

  function go(t: Tab) {
    setTab(t); setTip(''); buzz(6)
    if (t === 'alerts') setSeenAlerts(true)
    scroller.current?.scrollTo(0, 0)
    if (t === 'slots' && group) { stage.current?.face(group.mySlots[0].number); stage.current?.wave(group.mySlots[0].number) }
    if (t === 'join' && joining?.joinSlots.length) stage.current?.face(joining.joinSlots[0])
  }
  function pickSlot(n: number) {
    if (!joining?.joinSlots.includes(n)) { setTip(joining?.openSlots.includes(n) ? `Slot ${n} is for members who finished an ajor` : `Slot ${n} is taken`); return }
    setSlot(n); buzz(10); stage.current?.face(n)
  }
  function tapMember(n: number) {
    buzz(8); void stage.current?.nod(n); stage.current?.face(n)
    if (tab === 'join') return pickSlot(n)
    const s = group?.slots[n - 1]
    if (s) setTip(`${s.mine ? 'You' : s.name}, slot ${n}${group!.status === 'active' ? `: ${{ paid: 'paid this round', part: 'part paid', none: 'not paid yet', not_started: '' }[s.status]}` : ''}`)
  }
  async function asked() {
    const n = slot
    await stage.current?.dropIn(n)
    setSlot(0); setNote('Request sent. An admin will reply soon.')
    await join.reload()
  }

  const waiting = join.data?.waiting.find((w) => w.groupId === joining?.id)
  const showJoin = tab === 'join' || !group
  const slots: StageSlot[] = showJoin && !party
    ? joining ? Array.from({ length: joining.slotsCount }, (_, i) => i + 1).map((n) => ({ n, mine: waiting?.slotNumber === n, open: joining.joinSlots.includes(n) && waiting?.slotNumber !== n, empty: joining.openSlots.includes(n) && waiting?.slotNumber !== n })) : []
    : (group?.slots ?? []).map((s) => ({ n: s.number, mine: s.mine, empty: s.name === 'Open' && group!.status === 'filling', paid: s.status === 'paid' }))
  const rank = data?.rank ?? group?.rank
  const top = rank?.top.filter((p) => p.points > 0) ?? []
  const colors = [top[1], top[0], top[2]].map((p, i) => (p && (p.mine ?? p.name === user?.name) ? '#d8ff5e' : ['#a9efbf', '#35d46a', '#ffffff'][i]))
  const view = party ? 'circle' : tab === 'rank' ? 'podium' : tab === 'home' && group ? 'purse' : 'circle'
  const tall = party ? height.party : tab === 'home' && !group ? 45 : height[tab]
  const at = order.indexOf(tab as keyof typeof tabs) // -1 for screens that are not in the bar

  return (
    <div className="app h-dvh overflow-hidden bg-deep text-white select-none">
      <div className="relative mx-auto flex h-full max-w-[480px] flex-col pt-[env(safe-area-inset-top)]">
        <button aria-live="polite" onClick={() => setNote('')} className={`absolute inset-x-3 top-[calc(10px+env(safe-area-inset-top))] z-20 flex items-center gap-3 rounded-[22px] bg-white px-4 py-3.5 text-left leading-snug font-bold text-forest shadow-[0_7px_0_#a9d9b8] transition-all duration-500 ease-[cubic-bezier(.3,1.4,.5,1)] ${note ? '' : 'invisible -translate-y-[160%]'}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" width={34} height={34} alt="" />{note}
        </button>
        <header className="flex items-center justify-between px-5 pt-3.5 pb-1">
          {isAdmin ? (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icon.svg" width={34} height={34} alt="Zeus Ajor" />
              <RoleSwitch on="member" />
            </div>
          ) : <Logo />}
          <div className="flex items-center gap-1">
          <button onClick={() => go('alerts')} aria-label={`Alerts${data?.unread && !seenAlerts ? `, ${data.unread} new` : ''}`} className="relative grid size-12 place-items-center rounded-2xl">
            <Icon d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9M10 20h4" size={24} />
            {!!data?.unread && !seenAlerts && <span className="absolute top-1 right-0.5 min-w-5 rounded-full bg-glow px-1 text-center text-[13px] leading-5 font-extrabold text-deep">{data.unread}</span>}
          </button>
          <button onClick={() => go('profile')} aria-label="My profile" aria-current={tab === 'profile' ? 'page' : undefined} className="grid size-12 place-items-center transition-transform active:scale-90"><Avatar icon={user?.icon} name={user?.name ?? ''} size={38} /></button>
          </div>
        </header>
        <Stage view={view} slots={slots} coins={Math.max(4, roundsPaid(group) * 4)} podium={colors} onTap={tapMember} api={stage} onReady={() => setStageReady(true)}
          className="flex-none transition-[height] duration-500 ease-[cubic-bezier(.3,1.2,.4,1)]" height={tall}>
          <p role="status" className={`pointer-events-none absolute top-1 left-1/2 w-max max-w-[90%] -translate-x-1/2 rounded-2xl bg-white px-4 py-2 text-center text-base text-forest transition-opacity ${tip ? '' : 'opacity-0'}`}>{tip}</p>
        </Stage>
        <main ref={scroller} key={party ? 'party' : tab} className="flex-1 overflow-y-auto overscroll-contain px-5 pt-2.5 pb-7 [scrollbar-width:none]">
          {party ? (
            <div className="flex flex-col gap-3 pt-2 text-center">
              <p className="text-soft">{party.done ? "It's your day" : 'Going round the circle'}</p>
              <p className={`text-5xl font-black tracking-tighter ${party.done ? 'pop' : ''}`}>{party.done ? naira(party.amount) : 'Your turn is here'}</p>
              {party.done && <><p>Well done, {user?.name}. Your cash-out has been sent.</p><Button className="mt-2" onClick={() => { setParty(null); go('home') }}>Back to home</Button></>}
            </div>
          ) : tab === 'alerts' ? (
            <>
              <PushSetting />
              <Alerts />
            </>
          ) : tab === 'profile' ? <Profile go={go} changed={refresh} /> : tab === 'guide' ? (
            <div className="rise flex flex-col gap-5"><div><h1 className="text-3xl">How Zeus works</h1><p className="text-soft">Tap a topic to see the steps.</p></div><Guide go={go} /></div>
          ) : tab === 'join' ? (
            join.data ? <JoinTab data={join.data} group={joining} choose={(id) => { setJoinId(id); setSlot(0) }} slot={slot} pick={pickSlot} asked={asked} /> : <Loading error={join.error} retry={join.reload} />
          ) : !data ? <Loading error={error} retry={reload} /> : tab === 'rank' ? <Rank rank={rank} /> : !group ? (
            <div className="rise flex flex-col gap-4"><h1 className="text-[2.125rem] leading-tight font-black">Welcome, {user?.name}</h1><p className="text-soft">You don&apos;t have a slot yet. Pick an ajor and ask for one.</p><Button onClick={() => go('join')}>Join an ajor</Button><Button look="line" onClick={() => go('guide')}>How Zeus works</Button></div>
          ) : (
            <>
              {tab !== 'home' && data.groups.length > 1 && (
                <div className="mb-4"><Picker dark hideLabel label="Choose an ajor" value={group.id} onChange={setChosen} options={data.groups.map((g) => ({ value: g.id, label: g.name }))} /></div>
              )}
              {tab === 'home' && <HomeTab name={user?.name ?? ''} groups={data.groups} rank={rank} latest={data.unread && !seenAlerts ? data.latest : null} openAjors={join.data?.groups.length ?? 0} pay={(id) => { setChosen(id); go('pay') }} see={(id) => { setChosen(id); go('slots'); const mine = data.groups.find((g) => g.id === id)?.mySlots[0].number; if (mine) stage.current?.face(mine) }} go={go} />}
              {tab === 'slots' && <Slots g={group} pick={(n) => { scroller.current?.scrollTo({ top: 0, behavior: 'smooth' }); tapMember(n) }} />}
              {tab === 'pay' && <Pay key={group.id} g={group} account={data.account} done={refresh} />}
            </>
          )}
        </main>
        {!party && (
          <nav aria-label="Main" className="relative grid grid-cols-5 bg-forest px-2 pt-2.5 pb-[calc(16px+env(safe-area-inset-bottom))]">
            <span aria-hidden="true" className="absolute top-2.5 left-2 grid h-13 w-[calc((100%-16px)/5)] place-items-center transition-transform duration-500 ease-[cubic-bezier(.3,1.5,.5,1)]" style={{ transform: `translateX(${Math.max(0, at) * 100}%)`, opacity: at < 0 ? 0 : 1 }}><span className="h-13 w-[58px] rounded-[17px] bg-white shadow-[0_5px_0_#a9d9b8]" /></span>
            {order.map((t) => (
              <button key={t} onClick={() => go(t)} aria-label={tabs[t][0]} aria-current={tab === t ? 'page' : undefined} className={`group relative mx-auto grid h-13 w-[58px] place-items-center rounded-[17px] transition-colors ${tab === t ? 'text-forest' : t === 'join' ? 'bg-go text-deep shadow-[0_5px_0_#14713a]' : ''}`}>
                <span className="transition-transform duration-300 group-active:scale-75"><Icon d={tabs[t][1]} /></span>
              </button>
            ))}
          </nav>
        )}
      </div>
    </div>
  )
}

const Icon = ({ d, size = 28 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)

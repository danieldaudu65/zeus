'use client'

import { useState } from 'react'
import { api, messageOf } from '@/lib/api'
import { day, naira } from '@/lib/format'
import type { OpenGroup } from '@/lib/types'
import Glide from './Glide'
import JoinPanel from './JoinPanel'
import { Button, Notice } from './ui'

export type JoinData = { groups: OpenGroup[]; waiting: { id: string; group?: string; groupId?: string; slotNumber: number }[] }
type Props = { data: JoinData; group?: OpenGroup; choose: (id: string) => void; slot: number; pick: (n: number) => void; asked: () => void }

export default function JoinTab({ data, group, choose, slot, pick, asked }: Props) {
  const [picked, setPicked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function ask() {
    setBusy(true); setError('')
    try { await api('/member/join', 'POST', { group: group!.id, slotNumber: slot }); asked() } catch (e) { setError(messageOf(e)) }
    setBusy(false)
  }
  const waiting = data.waiting.find((w) => w.groupId === group?.id)
  return (
    <div className="rise flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3"><h1 className="text-3xl">{group ? 'Join an ajor' : 'No open ajor right now'}</h1>{data.groups.length > 2 && <p className="flex-none text-soft">{data.groups.length} open</p>}</div>
      {!group && <p className="text-soft">New ones show here when an admin opens them.</p>}
      {data.groups.length > 0 && (
        <Glide still={picked || !!slot} className="glide -mx-5 flex gap-3 overflow-x-auto px-5 pb-3 [scrollbar-width:none]">
          {data.groups.map((g) => (
            <button key={g.id} aria-pressed={g.id === group?.id} onClick={() => { setPicked(true); choose(g.id) }} className={`w-[38%] flex-none rounded-[20px] px-3.5 py-3 text-left transition active:translate-y-1 ${g.id === group?.id ? 'bg-go text-deep shadow-[0_7px_0_#14713a]' : 'bg-panel shadow-[0_7px_0_#021a0b]'}`}>
              Collect<b className="block text-[1.375rem] leading-tight">{naira(g.payoutKobo)}</b><span className="block text-[0.9375rem] whitespace-nowrap">{naira(g.contributionKobo)} {g.frequency}</span><span className="block text-[0.9375rem] font-bold whitespace-nowrap">Starts {day(g.startDate)}</span>
            </button>
          ))}
        </Glide>
      )}
      {group && (waiting ? (
        <section className="solid bg-panel p-5"><h2 className="text-xl">You asked for slot {waiting.slotNumber}</h2><p className="mt-1 text-soft">An admin will reply soon. You&apos;ll see it in Alerts.</p></section>
      ) : (
        <>
          <div className="-mb-1"><h2 className="text-lg">{group.name}</h2><p className="text-soft">{group.openSlots.length} of {group.slotsCount} slots free</p></div>
          <JoinPanel group={group} slot={slot} pick={pick} />
          <Notice>{error}</Notice>
          <Button disabled={!slot || busy} onClick={ask}>{busy ? 'Sending…' : slot ? `Ask for slot ${slot} in ${naira(group.contributionKobo)} ${group.frequency}` : 'Pick a slot'}</Button>
        </>
      ))}
    </div>
  )
}

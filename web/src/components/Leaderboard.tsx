'use client'

import { useState } from 'react'
import Avatar from '@/components/Avatar'
import { useLoad } from '@/lib/api'

type Person = { id: string; name: string; icon?: string; canWin: boolean; points: number; streak: number; rounds?: number; place: number }

// The admin's view of the one leaderboard. Hidden until someone has points.
export default function Leaderboard() {
  const { data } = useLoad<{ board: Person[] }>('/admin_members/rank')
  const [all, setAll] = useState(false)
  const board = data?.board.filter((p) => p.points > 0) ?? []
  if (!board.length) return null
  return (
    <section>
      <h2 className="text-2xl">Leaderboard</h2>
      <p className="mb-2">Everyone in Zeus, with their points from every ajor added up.</p>
      <ol>
        {(all ? board : board.slice(0, 10)).map((p) => (
          <li key={p.id} className="flex items-center gap-3 border-b border-[#b5dcc2] py-2.5">
            <span className="w-7 text-xl font-extrabold">{p.place}</span>
            <Avatar icon={p.icon} name={p.name} />
            <span className="min-w-0 flex-1"><strong className="block truncate font-extrabold">{p.name}</strong><span className="text-[0.9375rem]">{p.streak ? `${p.streak} ${p.streak === 1 ? 'round' : 'rounds'} on time in a row` : p.rounds === 0 ? 'Paying their first round' : 'Last round was late'}{!p.canWin && ', admin'}</span></span>
            <strong>{p.points}</strong>
          </li>
        ))}
      </ol>
      {board.length > 10 && <button className="min-h-[44px] font-bold underline underline-offset-4" onClick={() => setAll(!all)}>{all ? 'Show the first 10' : `Show all ${board.length}`}</button>}
    </section>
  )
}

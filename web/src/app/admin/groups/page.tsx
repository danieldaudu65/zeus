'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { api, useLoad } from '@/lib/api'
import { ajorBody, ajorFields } from '@/components/ajorForm'
import { AskWindow, Button, Loading } from '@/components/ui'
import type { Ask } from '@/components/ui'
import { day, every, naira } from '@/lib/format'
import type { GroupInfo } from '@/lib/types'

type Row = GroupInfo & { openSlots: number; payee?: string; payeeDate?: string }

export default function Groups() {
  const { data, error, reload } = useLoad<{ groups: Row[] }>('/admin_groups')
  const [ask, setAsk] = useState<Ask | null>(null)
  const router = useRouter()
  if (!data) return <Loading error={error} retry={reload} />

  const state = (g: Row) => g.status === 'filling' ? (g.openSlots ? `${g.openSlots} slots open` : 'Full, ready to start')
    : g.status === 'completed' ? 'Complete' : `Round ${g.currentRound} of ${g.slotsCount}. ${g.payee} on ${day(g.payeeDate!)}`

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Ajors</h1>
        <Button onClick={() => setAsk({
          title: 'New ajor', button: 'Create', text: 'Zeus works out every cash-out date and checks that contributions cover the payout.',
          fields: [
            ...ajorFields(),
            { name: 'tell', label: 'Tell everyone now?', options: [{ value: 'yes', label: 'Yes, notify everyone' }, { value: 'no', label: 'No, I will do it later' }], hint: 'Check the amounts first. A notification can’t be taken back.' },
          ],
          run: async (v) => {
            const made = await api<{ id: string }>('/admin_groups', 'POST', ajorBody(v))
            router.push(`/admin/groups/view/?id=${made.id}`)
          },
        })}>New ajor</Button>
      </div>
      {!data.groups.length && <p>No ajor yet. Create the first one, then add members to its slots.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {data.groups.map((g) => (
          <Link key={g.id} href={`/admin/groups/view/?id=${g.id}`} className="rounded-3xl bg-mist p-5">
            <h2 className="text-xl">{g.name}</h2>
            <p>{naira(g.contributionKobo)} {g.frequency}, {naira(g.payoutKobo)} {every(g)}</p>
            <p className="mt-2 font-bold">{state(g)}</p>
          </Link>
        ))}
      </div>
      {ask && <AskWindow ask={ask} close={() => setAsk(null)} />}
    </div>
  )
}

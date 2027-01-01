'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { api, useLoad } from '@/lib/api'
import { AskWindow, Button, Loading } from '@/components/ui'
import type { Ask } from '@/components/ui'
import { day, every, lagosNow, naira } from '@/lib/format'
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
            { name: 'name', label: 'Name', value: '₦550 daily, January', maxLength: 80 },
            { name: 'frequency', label: 'Members pay', options: [{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }] },
            { name: 'contribution', label: 'Contribution each time (₦)', inputMode: 'decimal', value: '550' },
            { name: 'paymentsPerRound', label: 'Payments in one round', inputMode: 'numeric', value: '10', hint: '10 for a cash-out every 10 days. 1 for every week or month.' },
            { name: 'slotsCount', label: 'Number of slots', inputMode: 'numeric', value: '10' },
            { name: 'payout', label: 'Payout (₦)', inputMode: 'decimal', value: '50000' },
            { name: 'startDate', label: 'Start date', type: 'date', value: lagosNow().slice(0, 10) },
            { name: 'tell', label: 'Tell everyone now?', options: [{ value: 'yes', label: 'Yes, notify everyone' }, { value: 'no', label: 'No, I will do it later' }], hint: 'Check the amounts first. A notification can’t be taken back.' },
          ],
          run: async (v) => {
            const clean = (x: string) => x.replace(/[₦,\s]/g, '')
            const made = await api<{ id: string }>('/admin_groups', 'POST', { ...v, contribution: clean(v.contribution), payout: clean(v.payout) })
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

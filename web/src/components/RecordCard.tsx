'use client'

import { api, useLoad } from '@/lib/api'
import { naira } from '@/lib/format'
import { useSession } from '@/lib/session'
import type { Record } from './RecordBand'
import { Button } from './ui'
import type { Ask } from './ui'

// Lets the super admin add finished ajors from before the app to the public total
export default function RecordCard({ setAsk }: { setAsk: (a: Ask) => void }) {
  const { user } = useSession()
  const { data, reload } = useLoad<{ record: Record; past: Record | null }>('/admin_record')
  if (!data) return null
  const past = data.past
  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-mist p-6">
      <div>
        <h2 className="text-xl">Public record: {naira(data.record.paidOutKobo)} paid out</h2>
        <p>{data.record.paidOutKobo ? `Cash-outs: ${data.record.cashOuts}. Finished ajors: ${data.record.ajors}. This shows on the website.` : 'Nothing shows on the website yet.'} New cash-outs are added by themselves.</p>
      </div>
      {user?.role === 'super_admin' && (
        <Button look="dark" onClick={() => setAsk({
          title: 'Ajors from before the app', button: 'Show on website',
          text: past ? 'These are added to the cash-outs recorded in the app.' : 'Everyone will see this, so check it against your bank records first. The numbers below come from the three ajors your notes say were finished in December.',
          fields: [
            { name: 'paidOut', label: 'Total paid out (₦)', inputMode: 'numeric', value: String(past ? past.paidOutKobo / 100 : 2950000) },
            { name: 'cashOuts', label: 'Number of cash-outs', inputMode: 'numeric', value: String(past?.cashOuts ?? 30) },
            { name: 'ajors', label: 'Finished ajors', inputMode: 'numeric', value: String(past?.ajors ?? 3) },
          ],
          run: async (v) => { await api('/admin_record', 'PUT', { ...v, paidOut: v.paidOut.replace(/[₦,\s]/g, '') }); await reload() },
        })}>{past ? 'Edit past ajors' : 'Add past ajors'}</Button>
      )}
    </section>
  )
}

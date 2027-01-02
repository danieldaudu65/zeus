'use client'

import { day, naira } from '@/lib/format'
import type { OpenGroup } from '@/lib/types'

// The slot buttons, shared by the website and the member app
export default function JoinPanel({ group, slot, pick }: { group: OpenGroup; slot: number; pick: (n: number) => void }) {
  const locked = group.openSlots.some((n) => !group.joinSlots.includes(n))
  return (
    <>
      <div className="grid grid-cols-5 gap-x-2.5 gap-y-3">
        {Array.from({ length: group.slotsCount }, (_, i) => i + 1).map((n) => {
          const can = group.joinSlots.includes(n)
          return <button key={n} type="button" className="key slot" disabled={!can} aria-pressed={slot === n} aria-label={`Slot ${n}, ${can ? 'open' : group.openSlots.includes(n) ? 'not for new members' : 'taken'}`} onClick={() => pick(n)}>{n}</button>
        })}
      </div>
      <p className="text-soft">
        {slot ? <>Slot {slot} collects {naira(group.payoutKobo)} on <b className="text-white">{day(cashOut(group, slot))}</b>.</>
          : group.joinSlots.length ? <>Bright slots are open. Starts {day(group.startDate)}.{locked && ` Earlier slots are for members who have finished an ajor.`}</>
            : 'No slot is open to you here right now. Ask an admin on WhatsApp.'}
      </p>
    </>
  )
}

// Same rule as cashOutDate in Backend/utils/ajor.js
export function cashOut(g: OpenGroup, slot: number) {
  if (g.dates?.[slot - 1]) return g.dates[slot - 1] // the server's own date, which an admin may have moved
  const n = slot * g.paymentsPerRound
  const d = new Date(`${g.startDate}T00:00:00Z`)
  if (g.frequency !== 'monthly') d.setUTCDate(d.getUTCDate() + n * (g.frequency === 'weekly' ? 7 : 1) - 1)
  else {
    const [y, m, date] = g.startDate.split('-').map(Number)
    const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate()
    d.setTime(Date.UTC(y, m - 1 + n, Math.min(date, last)))
    d.setUTCDate(d.getUTCDate() - 1)
  }
  return d.toISOString().slice(0, 10)
}

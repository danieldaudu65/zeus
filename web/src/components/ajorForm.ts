import type { GroupInfo } from '@/lib/types'
import { lagosNow } from '@/lib/format'
import type { FieldInfo } from './ui'

// The questions for a new ajor and for editing one
export const ajorFields = (g?: GroupInfo): FieldInfo[] => [
  { name: 'name', label: 'Name', value: g?.name ?? '₦550 daily, January', maxLength: 80 },
  { name: 'frequency', label: 'Members pay', value: g?.frequency, options: [{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }] },
  { name: 'contribution', label: 'Contribution each time (₦)', inputMode: 'decimal', value: String(g ? g.contributionKobo / 100 : 550) },
  { name: 'paymentsPerRound', label: 'Payments in one round', inputMode: 'numeric', value: String(g?.paymentsPerRound ?? 10), hint: '10 for a cash-out every 10 days. 1 for every week or month.' },
  { name: 'slotsCount', label: 'Number of slots', inputMode: 'numeric', value: String(g?.slotsCount ?? 10) },
  { name: 'payout', label: 'Payout (₦)', inputMode: 'decimal', value: String(g ? g.payoutKobo / 100 : 50000) },
  { name: 'startDate', label: 'Start date', type: 'date', value: g?.startDate ?? lagosNow().slice(0, 10) },
]

const clean = (x: string) => x.replace(/[₦,\s]/g, '')
export const ajorBody = (v: Record<string, string>) => (v.contribution === undefined ? v : { ...v, contribution: clean(v.contribution), payout: clean(v.payout) })

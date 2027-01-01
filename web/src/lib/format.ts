import type { Terms } from './types'

export const naira = (kobo: number) => `₦${(kobo / 100).toLocaleString('en-NG')}`

// Dates such as 2027-02-09 have no time zone, so they are read and shown as they are
export const day = (date: string, long = false) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: long ? 'long' : 'short', timeZone: 'UTC', ...(long ? { weekday: 'long' } : {}) })

export const moment = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos' })

const HOUR = 3600000
export const toLagos = (iso: string) => new Date(Date.parse(iso) + HOUR).toISOString().slice(0, 16) // for <input type="datetime-local">
export const lagosNow = () => toLagos(new Date().toISOString())
export const fromLagos = (local: string) => new Date(`${local}:00+01:00`).toISOString()
export const daysUntil = (date: string) => Math.round((Date.parse(date) - Date.parse(lagosNow().slice(0, 10))) / (24 * HOUR))

export function place(n: number) {
  const end = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'
  return n + end
}

const UNIT = { daily: 'day', weekly: 'week', monthly: 'month' } as const
export const every = (t: Terms) => (t.paymentsPerRound === 1 ? `every ${UNIT[t.frequency]}` : `every ${t.paymentsPerRound} ${UNIT[t.frequency]}s`)
export const cycle = (t: Terms) => `${t.paymentsPerRound * t.slotsCount} ${UNIT[t.frequency]}s`
export const totalPaid = (t: Terms) => t.contributionKobo * t.paymentsPerRound * t.slotsCount

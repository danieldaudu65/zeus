import type { Frequency, Terms } from './types'

// The January 2027 packages. Change this list when the offer changes.
const list: [Frequency, number, number, number, number][] = [
  // frequency, contribution, payout, payments per round, slots
  ['daily', 550, 50000, 10, 10],
  ['daily', 1100, 100000, 10, 10],
  ['daily', 2150, 200000, 10, 10],
  ['daily', 1650, 225000, 12, 12],
  ['daily', 1650, 45000, 3, 10],
  ['daily', 700, 100000, 15, 10],
  ['weekly', 16500, 150000, 1, 10],
  ['monthly', 5500, 50000, 1, 10],
  ['monthly', 11000, 100000, 1, 10],
  ['monthly', 22000, 200000, 1, 10],
  ['monthly', 55000, 500000, 1, 10],
  ['monthly', 110000, 1000000, 1, 10],
]

export const packages: Terms[] = list.map(([frequency, pay, payout, paymentsPerRound, slotsCount]) => ({
  frequency, contributionKobo: pay * 100, payoutKobo: payout * 100, paymentsPerRound, slotsCount,
}))

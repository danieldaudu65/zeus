export type Frequency = 'daily' | 'weekly' | 'monthly'
export type PayStatus = 'paid' | 'part' | 'none' | 'not_started'
export type User = { id: string; name: string; phone: string; role: 'member' | 'admin' | 'super_admin'; verified: boolean; icon?: string }

export type Terms = {
  frequency: Frequency; contributionKobo: number; paymentsPerRound: number; slotsCount: number; payoutKobo: number
}
export type GroupInfo = Terms & {
  id: string; name: string; status: 'filling' | 'active' | 'completed'; startDate: string; currentRound: number
  announcedAt: string | null; roundDueKobo: number; potKobo: number; marginKobo: number; collectedKobo: number
}
export type Standing = {
  status: PayStatus; owed?: number; leftThisRound: number; paidThisRound: number; oldDebt: number; feeOwed: number; credit: number
}

export type MySlot = Standing & { id: string; number: number; date: string; cashedOut: boolean; sentKobo: number }
export type MemberGroup = GroupInfo & {
  payee?: { number: number; name: string; date: string }
  mySlots: MySlot[]
  slots: { number: number; name: string; date: string; cashedOut: boolean; status: PayStatus; mine: boolean }[]
  rank?: Rank // sent with each ajor too, by older servers
}
// One leaderboard for the whole of Zeus
export type Rank = { top: { name: string; icon?: string; points: number; place: number; mine?: boolean }[]; me: { points: number; streak: number; place: number } | null; people?: number }
export type OpenGroup = Terms & { id: string; name: string; startDate: string; openSlots: number[]; joinSlots: number[]; firstSlot: number; dates?: string[]; status?: GroupInfo['status']; currentRound?: number }
export type Home = { groups: MemberGroup[]; rank?: Rank; unread: number; latest: { id: string; text: string } | null; account: { bank: string; name: string; number: string } }
export type HistoryItem = { id: string; kind: string; amountKobo: number; status?: string; reason?: string; at: string; group?: string }

export type CashOut = {
  number: number; name: string; date: string; done: boolean; payoutKobo: number; owedKobo: number; payKobo: number; problems: string[]
}
export type AdminSlot = Standing & {
  id: string; number: number; date: string; originalDate: string; name: string; userId: string | null; verified: boolean; cashedOut: boolean; noApp: boolean; phone: string | null
}
export type AdminGroup = {
  group: GroupInfo; slots: AdminSlot[]; cashOut: CashOut | null; roster: string
  payments: { id: string; name?: string; amountKobo: number; status: string; at: string; receipt?: string }[]
}
export type Today = {
  requests: { id: string; name: string; phone: string; slotNumber: number; group: string; member: string | null; openSlots: number[] }[]
  waiting: { id: string; name?: string; group?: string; amountKobo: number; at: string; sentAt: string; reference?: string; receipt?: string; warning: string | null }[]
  groups: (GroupInfo & { cashOut: CashOut; behind: { number: number; name: string; owedKobo: number; oldDebtKobo: number; noApp: boolean }[] })[]
}
export type Member = User & { joined: boolean; noApp: boolean; alerts: boolean }

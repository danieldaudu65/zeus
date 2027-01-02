/*
 * Plays the part of Backend, inside the page. Every member, amount and account here is made up.
 * The money rules are the real ones, from Backend/utils/ajor.js.
 */
import ajor from '../Backend/utils/ajor.js'

export const phone = { alerts: false, listen: null }
const no = (message, status = 400) => { throw Object.assign(new Error(message), { status }) }
const naira = (kobo) => `₦${(kobo / 100).toLocaleString('en-NG')}`
const kobo = (n) => { const k = Math.round(Number(n) * 100); return Number.isFinite(k) && k > 0 ? k : no('Amount is not valid.') }
const text = (v, message) => String(v ?? '').trim() || no(message)
const phoneNo = (v) => { const d = String(v ?? '').replace(/\D/g, ''); const p = d.length === 11 && d[0] === '0' ? `234${d.slice(1)}` : d; return /^234\d{10}$/.test(p) ? p : no('Enter a valid Nigerian phone number.') }
const run = Date.now().toString(36)
let count = 0
const newId = () => `${run}${++count}`
const ago = (days, hour = 12) => new Date(Date.parse(`${ajor.addDays(ajor.lagosToday(), -days)}T${String(hour).padStart(2, '0')}:00:00+01:00`))

let db, me
export const who = () => me

const user = (name, last, more = {}) => { const u = { id: newId(), name, phone: `23480000000${last}`, role: 'member', verified: true, joined: true, noApp: false, alerts: true, ...more }; db.users.push(u); return u }
function makeGroup(data) {
  const g = { id: newId(), status: 'filling', currentRound: 0, announcedAt: null, createdAt: new Date(), ...data }
  g.slots = Array.from({ length: g.slotsCount }, (_, i) => { const date = ajor.cashOutDate(g, i + 1); return { id: newId(), number: i + 1, date, originalDate: date, user: null, fromRound: 1, cashedOutAt: null } })
  db.groups.push(g); return g
}
const enter = (g, slot, type, amountKobo, at = new Date(), more = {}) => db.ledger.push({ id: newId(), group: g, slot, user: slot.user, round: g.currentRound, type, amountKobo, createdAt: at, ...more })
const tell = (users, message, at = new Date()) => {
  for (const u of new Set(users.filter(Boolean))) db.alerts.unshift({ id: newId(), user: u, text: message, at, readAt: null })
  if (at >= Date.now() - 1000 && phone.alerts && users.includes(db.ada)) phone.listen?.('Zeus Ajor', message)
}
function paid(g, slot, amountKobo, at, status = 'confirmed', more = {}) {
  const p = { id: newId(), group: g, user: slot.user, amountKobo, split: [{ slot, amountKobo }], transferredAt: at, createdAt: at, handledAt: at, status, ...more }
  db.payments.push(p)
  if (status === 'confirmed') enter(g, slot, 'payment', amountKobo, at, { payment: p })
  return p
}

export function reset() {
  db = { users: [], groups: [], ledger: [], payments: [], alerts: [], requests: [], sent: [], past: null }
  phone.alerts = false
  db.boss = user('Zeus Admin', '00', { role: 'super_admin' })
  const names = ['Bola', 'Chidi', 'Ada', 'Funke', 'Ibrahim', 'Ngozi', 'Tunde', 'Mama Kemi', 'Sadiq', 'Blessing']
  const people = names.map((n, i) => user(n, String(i + 1).padStart(2, '0'), n === 'Mama Kemi' ? { noApp: true, joined: false, alerts: false } : {}))
  db.ada = people[2]
  ;['football', 'car', 'cat', 'heart', 'shield', 'sun', 'zap', '', 'music'].forEach((icon, i) => { people[i].icon = icon })

  // A daily ajor in its third round. Ada is next to collect.
  const g = makeGroup({ name: '₦550 daily, December', frequency: 'daily', contributionKobo: 55000, paymentsPerRound: 10, slotsCount: 10, payoutKobo: 5000000, startDate: ajor.addDays(ajor.lagosToday(), -28) })
  g.slots.forEach((s, i) => { s.user = people[i] })
  g.status = 'active'
  const open = () => { g.currentRound++; g.slots.forEach((s) => enter(g, s, 'due', -ajor.roundDue(g), ago(29 - 10 * (g.currentRound - 1)))) }
  const early = [2, 0, 3, 1, 4, 0, 2, -1, 1, 0]
  for (let round = 1; round <= 2; round++) {
    open()
    const last = 29 - 10 * round // days ago that this round closed
    g.slots.forEach((s, i) => paid(g, s, 550000, ago(last + early[i], early[i] ? 10 : 15)))
    const s = g.slots[round - 1]
    enter(g, s, 'payout', -g.payoutKobo, ago(last, 19)); s.cashedOutAt = ago(last, 19)
  }
  open()
  const now = [550000, 550000, 385000, 550000, 715000, 550000, 385000, 330000, 550000, 550000]
  g.slots.forEach((s, i) => paid(g, s, now[i], ago(1 + (i % 3), 11)))
  paid(g, g.slots[6], 165000, ago(0, 5), 'submitted', { reference: 'SAMPLE-204', receipt: true })

  const filled = (data, holders) => { const x = makeGroup(data); holders.forEach((p, i) => { if (p) x.slots[i].user = people[p - 1] }); return x }
  const soon = ajor.addDays(ajor.lagosToday(), 6)
  const next = filled({ name: '₦1,100 daily, January', frequency: 'daily', contributionKobo: 110000, paymentsPerRound: 10, slotsCount: 10, payoutKobo: 10000000, startDate: soon }, [1, 2, 4, 5, 6, 9, 0, 0, 10, 0])
  filled({ name: '₦16,500 weekly, January', frequency: 'weekly', contributionKobo: 1650000, paymentsPerRound: 1, slotsCount: 10, payoutKobo: 15000000, startDate: soon }, [4, 9, 1, 3, 6, 5, 0, 0, 0, 0])
  db.requests.push({ id: newId(), group: next, slotNumber: 8, name: 'Peace', phone: '2348000000020', status: 'waiting' })

  tell([db.ada], `${g.name}: round 3 has started. Slot 3 cashes out on ${ajor.niceDate(g.slots[2].date)}.`, ago(9, 8))
  tell([db.ada], `Your ₦3,850 for ${g.name} is confirmed.`, ago(3, 12))
  tell([db.ada], `${g.name}: ₦1,650 left to pay by 6 PM tomorrow.`, ago(0, 8))
  me = null
}
export const signIn = (kind) => { me = kind === 'member' ? db.ada : kind === 'admin' ? db.boss : null }

// ---------- Reading ----------
const open = (u) => ({ id: u.id, name: u.name, phone: u.phone, role: u.role, verified: u.verified, icon: u.icon ?? '' })
const find = (id) => db.groups.find((g) => g.id === id) ?? no('Ajor not found.', 404)
function view(g) {
  const rows = g.slots.map((slot) => { const entries = db.ledger.filter((e) => e.slot === slot); return { slot, number: slot.number, date: slot.date, name: slot.user?.name || 'Open', entries, standing: ajor.slotStanding(g, entries) } })
  return { group: g, rows, collectedKobo: g.currentRound ? rows.reduce((s, r) => s + r.standing.paidThisRound, 0) : 0 }
}
const info = ({ group: g, collectedKobo }) => ({
  id: g.id, name: g.name, frequency: g.frequency, status: g.status, contributionKobo: g.contributionKobo, paymentsPerRound: g.paymentsPerRound, slotsCount: g.slotsCount,
  payoutKobo: g.payoutKobo, startDate: g.startDate, currentRound: g.currentRound, announcedAt: g.announcedAt,
  roundDueKobo: ajor.roundDue(g), potKobo: ajor.potPerRound(g), marginKobo: ajor.marginPerRound(g), collectedKobo,
})
function board() {
  return ajor.rankPeople(db.groups.flatMap((g) => {
    const { rows } = view(g), dates = rows.map((r) => r.date)
    return rows.filter((r) => r.slot.user).map(({ slot, entries }) => {
      const u = slot.user
      const own = db.payments.filter((p) => p.group === g && p.user === u && p.status === 'confirmed').flatMap((p) => p.split.filter((x) => x.slot === slot).map((x) => ({ amountKobo: x.amountKobo, transferredAt: p.transferredAt })))
      for (const e of entries) if (e.type === 'deduction' && !entries.some((x) => x.undoes === e)) own.push({ amountKobo: e.amountKobo, transferredAt: e.createdAt, deducted: true })
      return { id: u.id, name: u.name, icon: u.icon ?? '', canWin: u.role === 'member', ajor: g.id, slotsCount: g.slotsCount, results: ajor.roundResults(g, own, dates, slot.fromRound), progress: ajor.roundProgress(g, own, dates, slot.fromRound) }
    })
  }))
}
function rankFor(u) {
  const list = board()
  return { top: list.slice(0, 10).map((p) => ({ ...p, mine: p.id === u.id })), me: list.find((p) => p.id === u.id) ?? null, people: list.length }
}
function memberView(g) {
  const v = view(g), mine = v.rows.filter((r) => r.slot.user === me), payee = v.rows[g.currentRound - 1]
  return {
    ...info(v), payee: payee && { number: payee.number, name: payee.name, date: payee.date },
    mySlots: mine.map((r) => ({ id: r.slot.id, number: r.number, date: r.date, cashedOut: !!r.slot.cashedOutAt, sentKobo: r.entries.filter((e) => e.type === 'payout' || e.type === 'payout_undone').reduce((s, e) => s - e.amountKobo, 0), ...r.standing })),
    slots: v.rows.map((r) => ({ number: r.number, name: r.name, date: r.date, cashedOut: !!r.slot.cashedOutAt, status: r.standing.status, mine: mine.includes(r) })),
  }
}
function openGroups(u) {
  const own = u ? db.groups.filter((g) => g.slots.some((s) => s.user === u) && g.status !== 'filling') : []
  const good = own.some((g) => g.status === 'completed') && own.every((g) => view(g).rows.every((r) => r.slot.user !== u || !(r.standing.oldDebt || r.standing.feeOwed)))
  return db.groups.filter((g) => g.status === 'filling').map((g) => {
    const openSlots = g.slots.filter((s) => !s.user).map((s) => s.number), firstSlot = ajor.firstSlotFor(g.slotsCount, good)
    return { ...info(view(g)), openSlots, firstSlot, joinSlots: openSlots.filter((n) => n >= firstSlot) }
  }).filter((g) => g.openSlots.length).sort((a, b) => a.contributionKobo - b.contributionKobo)
}
function askToJoin(groupId, n, name, number) {
  const g = openGroups(me).find((x) => x.id === groupId) ?? no('This ajor is no longer open.', 409)
  if (!g.joinSlots.includes(n)) no(g.openSlots.includes(n) ? `You can ask for slot ${g.firstSlot} or later.` : 'That slot has just been taken. Pick another one.')
  if (db.requests.some((r) => r.status === 'waiting' && r.phone === number && r.group.id === groupId)) no('You have already asked to join this ajor. An admin will reply soon.', 409)
  db.requests.push({ id: newId(), group: find(groupId), slotNumber: n, name, phone: number, status: 'waiting' })
}
function cashOutCheck({ group, rows, collectedKobo }) {
  const row = rows[group.currentRound - 1]
  if (!row) return null
  const owedKobo = row.standing.owed, payKobo = group.payoutKobo - owedKobo, problems = []
  if (!row.slot.user.verified) problems.push('The member is not verified yet.')
  if (collectedKobo < payKobo) problems.push(`${naira(payKobo - collectedKobo)} more is needed for this payout.`)
  return { number: row.number, name: row.name, date: row.date, done: !!row.slot.cashedOutAt, payoutKobo: group.payoutKobo, owedKobo, payKobo, problems }
}
function record() {
  const outs = db.ledger.filter((e) => e.type === 'payout' && !db.ledger.some((x) => x.undoes === e)), past = db.past ?? { paidOutKobo: 0, cashOuts: 0, ajors: 0 }
  return { paidOutKobo: past.paidOutKobo - outs.reduce((s, e) => s + e.amountKobo, 0), cashOuts: past.cashOuts + outs.length, ajors: past.ajors + db.groups.filter((g) => g.status === 'completed').length }
}

// ---------- Changing ----------
function openRound(g) {
  g.currentRound++; g.status = 'active'
  g.slots.forEach((s) => enter(g, s, 'due', -ajor.roundDue(g)))
  const s = g.slots[g.currentRound - 1]
  tell(g.slots.map((x) => x.user), `${g.name}: round ${g.currentRound} has started. Slot ${s.number} cashes out on ${ajor.niceDate(s.date)}.`)
}
function announce(g) {
  const left = g.slots.filter((s) => !s.user).length
  if (g.status !== 'filling' || !left) no('Every slot is already taken.', 409)
  if (g.announcedAt && Date.now() - g.announcedAt < 12 * 3600000) no('Everyone was told less than 12 hours ago. Wait a little before sending it again.', 409)
  g.announcedAt = new Date()
  const unit = { daily: 'day', weekly: 'week', monthly: 'month' }[g.frequency], n = g.paymentsPerRound
  const message = `New ajor: pay ${naira(g.contributionKobo)} ${g.frequency}, one member collects ${naira(g.payoutKobo)} every ${n === 1 ? unit : `${n} ${unit}s`}. ${left} ${left === 1 ? 'slot is' : 'slots are'} open.`
  for (const u of db.users) db.alerts.unshift({ id: newId(), user: u, text: message, at: new Date(), readAt: null })
  phone.listen?.('A new ajor is open', message)
  return db.users.filter((u) => u.alerts).length
}
const badges = [
  ['first', 'sprout', 'First payment', 'Have one payment confirmed', (f) => f.payments > 0], ['early', 'sunrise', 'Early bird', 'Finish paying a round a day early', (f) => f.early],
  ['streak3', 'flame', 'On fire', 'Pay 3 rounds on time in a row', (f) => f.best >= 3], ['streak5', 'rocket', 'Unstoppable', 'Pay 5 rounds on time in a row', (f) => f.best >= 5],
  ['cashout', 'coins', 'Cashed out', 'Collect a cash-out', (f) => f.cashOuts > 0], ['finished', 'medal', 'Finisher', 'Stay until an ajor is complete', (f) => f.finished > 0],
  ['perfect', 'gem', 'Perfect ajor', 'Pay every round of an ajor on time', (f) => f.perfect], ['top3', 'crown', 'Top 3', 'Be in the top 3 with 30 points or more', (f) => f.place > 0 && f.place <= 3 && f.points >= 30],
]
function profile(u) {
  const own = db.groups.filter((g) => g.slots.some((s) => s.user === u)), paid = db.payments.filter((p) => p.user === u && p.status === 'confirmed'), outs = db.ledger.filter((e) => e.user === u && ['payout', 'payout_undone'].includes(e.type)), r = board().find((p) => p.id === u.id)
  const facts = { ajors: own.length, finished: own.filter((g) => g.status === 'completed').length, payments: paid.length, paidKobo: paid.reduce((s, p) => s + p.amountKobo, 0), cashOuts: outs.reduce((n, e) => n + (e.type === 'payout' ? 1 : -1), 0), collectedKobo: outs.reduce((s, e) => s - e.amountKobo, 0), points: r?.points ?? 0, place: r?.points ? r.place : 0, streak: r?.streak ?? 0, best: r?.best ?? 0, onTime: r?.onTime ?? 0, rounds: r?.rounds ?? 0, early: !!r?.early, perfect: !!r?.perfect }
  return { since: ago(40), icon: u.icon ?? '', facts, badges: badges.map(([key, icon, name, how, won]) => ({ key, icon, name, how, won: won(facts) })) }
}
function choices() {
  const views = db.groups.filter((g) => g.status !== 'completed').map(view), joined = db.users.filter((u) => u.joined).sort((a, b) => a.name.localeCompare(b.name))
  const on = (u) => (u === db.ada ? phone.alerts : u.alerts), users = (v, only = () => true) => v.rows.filter((r) => r.slot.user && only(r)).map((r) => r.slot.user)
  return [
    { to: 'all', label: 'Everyone', who: joined },
    { to: 'owing', label: 'People who still have to pay', who: views.filter((v) => v.group.status === 'active').flatMap((v) => users(v, (r) => r.standing.owed > 0 && !db.payments.some((p) => p.status === 'submitted' && p.user === r.slot.user && p.group === v.group))) },
    ...views.map((v) => ({ to: `ajor:${v.group.id}`, label: v.group.name, start: `${v.group.name}: `, who: users(v) })),
    ...joined.map((u) => ({ to: `member:${u.id}`, label: u.name, one: true, who: [u] })),
  ].map((c) => { const all = [...new Set(c.who)], who = all.filter((u) => u.joined); return { ...c, one: !!c.one, who, people: who.length, notJoined: all.length - who.length, alertsOn: who.filter(on).length } })
}
function give(g, n, u) {
  const s = g.slots[n - 1]
  if (g.status === 'completed' || s.cashedOutAt) no('A slot that has cashed out cannot change hands.')
  if (!u && g.status !== 'filling') no('Choose a replacement for this slot.')
  if (db.payments.some((p) => p.status === 'submitted' && p.split.some((x) => x.slot === s))) no('Confirm or reject the waiting payment on this slot first.')
  s.fromRound = g.currentRound === 0 ? 1 : g.currentRound + (view(g).rows[n - 1].standing.status === 'paid' ? 1 : 0)
  s.user = u
  if (u) tell([u], `You have slot ${n} in ${g.name}. Cash-out date: ${ajor.niceDate(s.date)}.`)
}
function confirm(p, at, reference) {
  if (p.status !== 'submitted') no('This payment has already been handled.', 409)
  Object.assign(p, { status: 'confirmed', handledAt: new Date(), transferredAt: at ? new Date(at) : p.transferredAt, reference: reference || p.reference })
  p.split.forEach((x) => enter(p.group, x.slot, 'payment', x.amountKobo, new Date(), { payment: p }))
  tell([p.user], `Your ${naira(p.amountKobo)} for ${p.group.name} is confirmed.`)
}
const alike = (g, u, amount, at, not) => db.payments.some((p) => p !== not && p.group === g && p.user === u && p.amountKobo === amount && ['submitted', 'confirmed'].includes(p.status) && ajor.lagosToday(new Date(p.transferredAt)) === ajor.lagosToday(new Date(at)))
const code = () => String(10000000 + Math.floor(Math.random() * 89999999))

const routes = [
  ['GET', '/auth/me', () => ({ user: me ? open(me) : no('Please sign in.', 401) })],
  ['POST', '/auth/logout', () => { me = null }],
  // In the prototype any PIN works, so nobody types a real one
  ['POST', '/auth/(login|setup)', (b) => { me = db.users.find((u) => u.phone === phoneNo(b.phone)) ?? db.ada; return { user: open(me) } }],
  ['GET', '/public/packages', () => ({ groups: db.groups.filter((g) => g.status !== 'completed').map((g) => {
    const openSlots = g.status === 'filling' ? g.slots.filter((s) => !s.user).map((s) => s.number) : [], firstSlot = ajor.firstSlotFor(g.slotsCount, false)
    return { ...info(view(g)), dates: g.slots.map((s) => s.date), openSlots, firstSlot, joinSlots: openSlots.filter((n) => n >= firstSlot) }
  }) })],
  ['GET', '/public/record', () => ({ record: record() })],
  ['POST', '/public/join', (b) => askToJoin(b.group, +b.slotNumber, text(b.name, 'Enter your name.'), phoneNo(b.phone))],

  ['GET', '/member/home', () => {
    const groups = db.groups.filter((g) => g.slots.some((s) => s.user === me)).map(memberView), order = { active: 0, filling: 1, completed: 2 }
    const fresh = db.alerts.filter((n) => n.user === me && !n.readAt)
    return { groups: groups.sort((a, b) => order[a.status] - order[b.status]), rank: rankFor(me), unread: fresh.length, latest: fresh[0] ? { id: fresh[0].id, text: fresh[0].text } : null, account: { bank: 'Sample Bank', name: 'Prototype only, do not pay', number: '0000000000' } }
  }],
  ['GET', '/member/profile', () => profile(me)],
  ['PUT', '/member/icon', (b) => { me.icon = b.icon || '' }],
  ['GET', '/member/history', () => ({ items: [
    ...db.payments.filter((p) => p.user === me).map((p) => ({ id: p.id, kind: 'payment', amountKobo: p.amountKobo, status: p.status, reason: p.reason, at: p.transferredAt, group: p.group.name })),
    ...db.ledger.filter((e) => e.user === me && ['payout', 'fee', 'fee_waived', 'deduction', 'payout_undone', 'deduction_undone'].includes(e.type)).map((e) => ({ id: e.id, kind: e.type, amountKobo: Math.abs(e.amountKobo), at: e.createdAt, group: e.group.name })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at)) })],
  ['POST', '/member/payments', (b) => {
    const g = find(b.group), split = JSON.parse(b.split).map((x) => ({ slot: g.slots.find((s) => s.id === x.slot && s.user === me) ?? no('That slot does not belong to this member.'), amountKobo: kobo(x.amount) }))
    if (new Date(b.transferredAt) > Date.now() + 300000) no('Check the date and time of the transfer.')
    db.payments.push({ id: newId(), group: g, user: me, amountKobo: split.reduce((s, x) => s + x.amountKobo, 0), split, transferredAt: new Date(b.transferredAt), createdAt: new Date(), reference: b.reference || undefined, status: 'submitted', receipt: true })
  }],
  ['GET', '/member/join', () => ({ groups: openGroups(me), waiting: db.requests.filter((r) => r.status === 'waiting' && r.phone === me.phone).map((r) => ({ id: r.id, group: r.group.name, groupId: r.group.id, slotNumber: r.slotNumber })) })],
  ['POST', '/member/join', (b) => askToJoin(b.group, b.slotNumber, me.name, me.phone)],
  ['GET', '/member/notifications', () => {
    const own = db.alerts.filter((n) => n.user === me), items = own.map((n) => ({ id: n.id, text: n.text, at: n.at, isNew: !n.readAt }))
    own.forEach((n) => { n.readAt ??= new Date() }); return { items }
  }],

  ['GET', '/admin_payments/today', () => ({
    requests: db.requests.filter((r) => r.status === 'waiting').map((r) => ({ id: r.id, name: r.name, phone: r.phone, slotNumber: r.slotNumber, group: r.group.name, member: db.users.find((u) => u.phone === r.phone)?.name ?? null, openSlots: r.group.status === 'filling' ? r.group.slots.filter((s) => !s.user).map((s) => s.number) : [] })),
    waiting: db.payments.filter((p) => p.status === 'submitted').map((p) => ({ id: p.id, name: p.user.name, group: p.group.name, amountKobo: p.amountKobo, at: p.transferredAt, sentAt: p.createdAt, reference: p.reference, receipt: p.receipt && p.id, warning: alike(p.group, p.user, p.amountKobo, p.transferredAt, p) ? 'There is another payment of the same amount on the same day.' : null })),
    groups: db.groups.filter((g) => g.status === 'active').map(view).map((v) => ({ ...info(v), cashOut: cashOutCheck(v), behind: v.rows.filter((r) => r.standing.owed > 0).map((r) => ({ number: r.number, name: r.name, owedKobo: r.standing.owed, oldDebtKobo: r.standing.oldDebt, noApp: r.slot.user.noApp })) })),
  })],
  ['POST', '/admin_payments', (b) => {
    const g = find(b.group), s = g.slots[b.slotNumber - 1], amount = kobo(b.amount)
    if (!b.sure && alike(g, s.user, amount, b.transferredAt)) no(`${s.user.name} already has a payment of this amount on that day. Add it again only if they really paid twice.`, 428)
    const p = paid(g, s, amount, new Date(b.transferredAt), 'submitted', { reference: b.reference }); confirm(p)
  }],
  ['POST', '/admin_payments/(\\w+)/confirm', (b, id) => confirm(db.payments.find((p) => p.id === id), b.transferredAt, b.reference)],
  ['POST', '/admin_payments/(\\w+)/reject', (b, id) => { const p = db.payments.find((x) => x.id === id); p.reason = text(b.reason, 'Tell the member why.'); p.status = 'rejected'; tell([p.user], `Your ${naira(p.amountKobo)} payment was not confirmed: ${p.reason}`) }],
  ['POST', '/admin_payments/(\\w+)/reverse', (b, id) => {
    const p = db.payments.find((x) => x.id === id); p.reason = text(b.reason, 'Write a reason.'); p.status = 'reversed'
    p.split.forEach((x) => enter(p.group, x.slot, 'reversal', -x.amountKobo)); tell([p.user], `Your ${naira(p.amountKobo)} payment for ${p.group.name} was reversed: ${p.reason}`)
  }],
  ['POST', '/admin_requests/(\\w+)/approve', (b, id) => {
    const r = db.requests.find((x) => x.id === id), n = +b.slotNumber
    if (r.group.slots[n - 1]?.user !== null) no(`Slot ${n} is taken. Choose another one.`, 409)
    const old = db.users.find((u) => u.phone === r.phone), u = old ?? user(r.name, '', { phone: r.phone, verified: false, joined: false, alerts: false })
    give(r.group, n, u); r.status = 'approved'
    return { name: u.name, code: u.joined ? null : code(), slotNumber: n, group: r.group.name }
  }],
  ['POST', '/admin_requests/(\\w+)/reject', (b, id) => { const r = db.requests.find((x) => x.id === id); r.status = 'rejected'; tell([db.users.find((u) => u.phone === r.phone)], `Your request for slot ${r.slotNumber} in ${r.group.name} was not approved. You can ask for another slot.`) }],

  ['GET', '/admin_groups', () => ({ groups: [...db.groups].reverse().map(view).map((v) => { const s = v.rows[v.group.currentRound - 1]; return { ...info(v), openSlots: v.rows.filter((r) => !r.slot.user).length, payee: s?.name, payeeDate: s?.date } }) })],
  ['POST', '/admin_groups', (b) => {
    const whole = (v, label, min, max) => (Number.isInteger(+v) && +v >= min && +v <= max ? +v : no(`${label} must be a whole number from ${min} to ${max}.`))
    const data = { name: text(b.name, 'Give the ajor a name.'), frequency: b.frequency, contributionKobo: kobo(b.contribution), paymentsPerRound: whole(b.paymentsPerRound, 'Payments per round', 1, 60), slotsCount: whole(b.slotsCount, 'Slots', 2, 50), payoutKobo: kobo(b.payout), startDate: b.startDate }
    if (ajor.marginPerRound(data) < 0) no('The contributions do not cover the payout.')
    const g = makeGroup(data)
    return { id: g.id, phones: b.tell === 'yes' ? announce(g) : null }
  }],
  ['PUT', '/admin_groups/(\\w+)', (b, id) => {
    const g = find(id), name = text(b.name, 'Give the ajor a name.')
    if (g.status !== 'filling') { g.name = name; return }
    const n = +b.slotsCount, held = g.slots.filter((s) => s.user && s.number > n).pop()
    if (!(n >= 2 && n <= 50)) no('Slots must be a whole number from 2 to 50.')
    if (held) no(`Slot ${held.number} is already taken, so there can't be fewer than ${held.number} slots.`, 409)
    const plan = { name, frequency: b.frequency, contributionKobo: kobo(b.contribution), paymentsPerRound: +b.paymentsPerRound, slotsCount: n, payoutKobo: kobo(b.payout), startDate: b.startDate }
    if (ajor.marginPerRound(plan) < 0) no('The contributions do not cover the payout.')
    Object.assign(g, plan)
    g.slots = Array.from({ length: n }, (_, i) => { const date = ajor.cashOutDate(g, i + 1); return { ...(g.slots[i] ?? { id: newId(), number: i + 1, user: null, fromRound: 1, cashedOutAt: null }), date, originalDate: date } })
    tell(g.slots.map((s) => s.user), `${g.name} has changed. Check your cash-out date in the app.`)
  }],
  ['GET', '/admin_groups/(\\w+)', (b, id) => {
    const v = view(find(id))
    return {
      group: info(v), cashOut: v.group.status === 'active' ? cashOutCheck(v) : null, roster: v.group.currentRound ? ajor.rosterText(v.group, v.rows) : '',
      slots: v.rows.map((r) => ({ id: r.slot.id, number: r.number, date: r.date, originalDate: r.slot.originalDate, name: r.name, userId: r.slot.user?.id ?? null, verified: !!r.slot.user?.verified, noApp: !!r.slot.user?.noApp, phone: r.slot.user?.phone ?? null, cashedOut: !!r.slot.cashedOutAt, ...r.standing })),
      payments: db.payments.filter((p) => p.group === v.group && ['confirmed', 'reversed'].includes(p.status)).sort((a, c) => c.handledAt - a.handledAt).slice(0, 12).map((p) => ({ id: p.id, name: p.user.name, amountKobo: p.amountKobo, status: p.status, at: p.transferredAt, receipt: p.receipt && p.id })),
    }
  }],
  ['POST', '/admin_groups/(\\w+)/people', (b, id) => {
    const g = find(id)
    for (const p of b.people) { const held = g.slots[p.slot - 1]?.user; if (held && held.phone !== phoneNo(p.phone)) no(`Slot ${p.slot} already belongs to ${held.name}.`, 409) }
    return { people: b.people.map((p) => {
      const number = phoneNo(p.phone), u = db.users.find((x) => x.phone === number) ?? user(text(p.name, 'Enter a name.'), '', { phone: number, joined: false, verified: false, alerts: false })
      give(g, +p.slot, u)
      return { id: u.id, slotNumber: +p.slot, name: u.name, phone: number, joined: u.joined }
    }) }
  }],
  ['POST', '/admin_groups/(\\w+)/announce', (b, id) => ({ phones: announce(find(id)) })],
  ['POST', '/admin_groups/(\\w+)/start', (b, id) => { const g = find(id); if (g.slots.some((s) => !s.user)) no('Fill every slot first.'); openRound(g) }],
  ['POST', '/admin_groups/(\\w+)/next-round', (b, id) => {
    const g = find(id)
    if (!g.slots[g.currentRound - 1].cashedOutAt) no(`Record the cash-out for slot ${g.currentRound} first.`)
    if (g.currentRound < g.slotsCount) return openRound(g)
    g.status = 'completed'; tell(g.slots.map((s) => s.user), `${g.name} is complete. Well done!`)
  }],
  ['POST', '/admin_groups/(\\w+)/cash-out', (b, id) => {
    const g = find(id), c = cashOutCheck(view(g)), s = g.slots[c.number - 1]
    text(b.reference, 'Enter the transfer reference.')
    if (c.done) no('This slot has already cashed out.', 409)
    if (c.payKobo !== b.expectedKobo) no('The amount has changed. Check it again before paying.', 409)
    if (c.problems.length && !b.overrideReason) no('Write a reason for paying anyway.')
    enter(g, s, 'payout', -c.payKobo); if (c.owedKobo) enter(g, s, 'deduction', c.owedKobo)
    s.cashedOutAt = new Date()
    tell([s.user], `Your ${naira(c.payKobo)} cash-out for ${g.name} has been sent.${c.owedKobo ? ` ${naira(c.owedKobo)} you owed was taken out.` : ''}`)
    tell(g.slots.map((x) => x.user).filter((u) => u !== s.user), `${g.name}: slot ${s.number} has been paid.`)
  }],
  ['POST', '/admin_groups/(\\w+)/undo-cash-out', (b, id) => {
    const g = find(id), s = g.slots[g.currentRound - 1], reason = text(b.reason, 'Write a reason. Members will see it.')
    if (!s?.cashedOutAt || g.status !== 'active') no('There is no cash-out to undo in this round.', 409)
    const live = db.ledger.filter((e) => e.slot === s && e.round === g.currentRound && ['payout', 'deduction'].includes(e.type) && !db.ledger.some((x) => x.undoes === e))
    live.forEach((e) => enter(g, s, `${e.type}_undone`, -e.amountKobo, new Date(), { undoes: e }))
    s.cashedOutAt = null
    tell([s.user], `Your ${naira(-live.find((e) => e.type === 'payout').amountKobo)} cash-out for ${g.name} was recorded by mistake and has been removed. ${reason}`)
    tell(g.slots.map((x) => x.user).filter((u) => u !== s.user), `${g.name}: slot ${s.number} was marked as paid by mistake. That has been corrected.`)
  }],
  ['PUT', '/admin_groups/(\\w+)/slots/(\\d+)', (b, id, n) => give(find(id), +n, db.users.find((u) => u.id === b.userId) ?? null)],
  ['POST', '/admin_groups/(\\w+)/slots/(\\d+)/date', (b, id, n) => {
    const g = find(id), s = g.slots[n - 1], before = g.slots[n - 2], reason = text(b.reason, 'Write a reason. Members will see it.')
    if (before && b.date <= before.date) no(`The date must be after slot ${before.number}'s, ${ajor.niceDate(before.date)}.`)
    const days = Math.round((Date.parse(b.date) - Date.parse(s.date)) / 86400000)
    g.slots.slice(n - 1).forEach((x) => { x.date = ajor.addDays(x.date, days) })
    tell(g.slots.map((x) => x.user), `${g.name}: slot ${n} now cashes out on ${ajor.niceDate(b.date)}, and later dates moved too. ${reason}`)
  }],
  ['POST', '/admin_groups/(\\w+)/slots/(\\d+)/fee', (b, id, n) => {
    const g = find(id), s = g.slots[n - 1], amount = kobo(b.amount), reason = text(b.reason, 'Write a reason.')
    if (b.waive && amount > -db.ledger.filter((e) => e.slot === s && e.type.startsWith('fee')).reduce((x, e) => x + e.amountKobo, 0)) no('That is more than the fees on this slot.')
    enter(g, s, b.waive ? 'fee_waived' : 'fee', b.waive ? amount : -amount); tell([s.user], `${g.name}: a ${naira(amount)} late fee was ${b.waive ? 'removed' : 'added'}. ${reason}`)
  }],

  ['GET', '/admin_members/rank', () => ({ board: board() })],
  ['GET', '/admin_members', () => ({ members: [...db.users].sort((a, b) => a.name.localeCompare(b.name)).map((u) => ({ ...open(u), joined: u.joined, noApp: u.noApp, alerts: u === db.ada ? phone.alerts : u.alerts })) })],
  ['POST', '/admin_members', (b) => {
    const number = phoneNo(b.phone), noApp = b.app === 'no' && b.role !== 'admin'
    if (db.users.some((u) => u.phone === number)) no('That phone number is already added.', 409)
    const u = user(text(b.name, 'Enter a name.'), '', { phone: number, role: b.role === 'admin' ? 'admin' : 'member', noApp, joined: false, verified: false, alerts: false })
    return { member: open(u), code: noApp ? null : code() }
  }],
  ['POST', '/admin_members/(\\w+)/verify', (b, id) => { db.users.find((u) => u.id === id).verified = b.verified !== false }],
  ['POST', '/admin_members/(\\w+)/remove', (b, id) => {
    const u = db.users.find((x) => x.id === id), held = db.groups.filter((g) => g.status !== 'completed').flatMap((g) => g.slots.filter((s) => s.user === u).map((s) => `slot ${s.number} in ${g.name}`))
    if (held.length) no(`${u.name} still has ${held.join(', ')}. Give it to someone else, or wait until that ajor ends.`, 409)
    db.users = db.users.filter((x) => x !== u)
  }],
  ['POST', '/admin_members/(\\w+)/code', (b, id) => ({ code: code(), slots: db.groups.filter((g) => g.status !== 'completed').flatMap((g) => g.slots.filter((s) => s.user?.id === id).map((s) => `slot ${s.number} in ${g.name}`)) })],
  ['GET', '/admin_messages', () => ({ choices: choices().map(({ who: _, start: __, ...c }) => c), sent: db.sent, remindersRan: new Date() })],
  ['POST', '/admin_messages', (b) => {
    const c = choices().find((x) => x.to === b.to) ?? no('Choose who to send this to.'), message = `${c.start ?? ''}${text(b.text, 'Write your message.')}`
    if (!c.people) no('Nobody here can get it.', 409)
    if (db.sent.some((m) => m.text === message && m.label === c.label && Date.now() - m.at < 600000)) no('This same message was sent to them a few minutes ago.', 409)
    tell(c.who, message); db.sent.unshift({ id: newId(), at: new Date(), by: me.name, text: message, label: c.label, people: c.people })
    return { people: c.people, phones: c.alertsOn }
  }],
  ['GET', '/admin_record', () => ({ record: record(), past: db.past })],
  ['PUT', '/admin_record', (b) => { db.past = { paidOutKobo: Math.max(0, Math.round(+b.paidOut * 100) || 0), cashOuts: +b.cashOuts || 0, ajors: +b.ajors || 0 } }],
]
export function handle(method, path, body) {
  for (const [m, pattern, work] of routes) {
    const hit = m === method && path.match(new RegExp(`^${pattern}$`))
    if (!hit) continue
    if (!me && !/^\/(auth|public)/.test(path)) no('Please sign in.', 401)
    return work(body, ...hit.slice(1))
  }
  no(`Not in the prototype: ${path}`, 404)
}
export const sample = (id) => { const p = db.payments.find((x) => x.id === id); return p && { name: p.user.name, amount: naira(p.amountKobo), at: p.transferredAt, reference: p.reference } }
reset()

/*
 * The ajor rules. Pure functions only: no database, no requests.
 * Money is always whole kobo. Dates are 'YYYY-MM-DD' in Lagos.
 *
 * Round n is the round in which slot n cashes out.
 */

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const roundDue = (g) => g.contributionKobo * g.paymentsPerRound;
const potPerRound = (g) => roundDue(g) * g.slotsCount;
const marginPerRound = (g) => potPerRound(g) - g.payoutKobo;

// Payments close at 6 PM Lagos time. Nigeria has no daylight saving.
const deadline = (date) => new Date(`${date}T18:00:00+01:00`);
const lagosToday = (now = new Date()) => new Date(now.getTime() + HOUR).toISOString().slice(0, 10);

function addDays(date, n) {
    return new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
}

function addMonths(date, n) {
    const [y, m, d] = date.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, m - 1 + n, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

// Cash-out day is the last day of the round: a 10-day round from 1 Jan ends 10 Jan.
function cashOutDate(g, slotNumber) {
    if (g.frequency === 'daily') return addDays(g.startDate, slotNumber * g.paymentsPerRound - 1);
    if (g.frequency === 'weekly') return addDays(g.startDate, slotNumber * g.paymentsPerRound * 7 - 1);
    return addDays(addMonths(g.startDate, slotNumber * g.paymentsPerRound), -1);
}

/*
 * Where one slot stands. `entries` are that slot's ledger entries.
 * Positive amounts are money in the slot's favour, negative amounts are owed.
 * A payment clears old debt first, then this round, then late fees, then becomes credit.
 * Fees are last and kept apart, so a fee never makes a paid round look unpaid.
 */
function slotStanding(g, entries) {
    const due = roundDue(g);
    const balance = entries.reduce((sum, e) => (e.type === 'payout' || e.type === 'payout_undone' ? sum : sum + e.amountKobo), 0);
    if (g.currentRound < 1) {
        return { balance, paidThisRound: 0, leftThisRound: 0, oldDebt: 0, feeOwed: 0, credit: Math.max(0, balance), status: 'not_started' };
    }
    const fees = -entries.reduce((sum, e) => (e.type === 'fee' || e.type === 'fee_waived' ? sum + e.amountKobo : sum), 0);
    const rounds = balance + fees; // the balance without any fees
    const roundsOwed = Math.max(0, -rounds);
    const feeOwed = Math.max(0, fees - Math.max(0, rounds));
    const leftThisRound = Math.min(roundsOwed, due);
    const paidThisRound = due - leftThisRound;
    return {
        balance,
        owed: roundsOwed + feeOwed,
        leftThisRound,
        paidThisRound,
        oldDebt: roundsOwed - leftThisRound,
        feeOwed,
        credit: Math.max(0, balance),
        status: roundsOwed === 0 ? 'paid' : paidThisRound > 0 ? 'part' : 'none',
    };
}

/*
 * How punctual a slot has been, from confirmed payments only.
 * payments: [{ amountKobo, transferredAt, deducted }]. "deducted" is a debt taken out of a
 * cash-out: it settles the round, so later rounds count again, but it is never "on time".
 * dueDates[i] is the date of round i+1.
 * Only rounds that are finished (paid, or past the deadline) are returned.
 * Before an ajor starts, round 1 counts once it is paid in full, but nobody can be late yet.
 */
function roundResults(g, payments, dueDates, fromRound = 1, now = new Date()) {
    const due = roundDue(g);
    const sorted = [...payments].sort((a, b) => new Date(a.transferredAt) - new Date(b.transferredAt));
    const results = [];
    for (let round = fromRound; round <= countedRound(g); round++) {
        const need = due * (round - fromRound + 1);
        const limit = deadline(dueDates[round - 1]);
        let sum = 0;
        let paidAt = null;
        let settled = false;
        for (const p of sorted) {
            sum += p.amountKobo;
            if (sum >= need) { settled = true; if (!p.deducted) paidAt = new Date(p.transferredAt); break; }
        }
        if (!settled && (now <= limit || g.currentRound < 1)) continue;
        const lead = paidAt ? limit - paidAt : null;
        results.push({
            round,
            date: dueDates[round - 1],
            onTime: lead !== null && lead >= 0,
            early: lead !== null && lead >= DAY,
            justLate: lead !== null && lead < 0 && lead >= -DAY,
            daysEarly: lead === null ? 0 : Math.max(0, lead / DAY),
        });
    }
    return results;
}

// The last round that can earn points. Money for later rounds waits for its turn, so paying far ahead buys nothing extra.
const countedRound = (g) => Math.max(1, g.currentRound);

/*
 * Points so far for the round being paid now: its 10 points build up with each payment,
 * so a 10-day round earns 1 point a day. Once the round is paid in full or closes, roundResults takes over.
 */
function roundProgress(g, payments, dueDates, fromRound = 1, now = new Date()) {
    const round = countedRound(g);
    if (fromRound > round || roundResults(g, payments, dueDates, fromRound, now).some((r) => r.round === round)) return 0;
    const before = roundDue(g) * (round - fromRound);
    const paid = payments.reduce((s, p) => s + p.amountKobo, 0) - before;
    return (10 * Math.max(0, Math.floor(paid / g.contributionKobo))) / g.paymentsPerRound;
}

// Points reward consistency, never the amount paid.
function score(results, slotsCount) {
    let points = 0;
    let streak = 0;
    let best = 0;
    for (const r of results) {
        if (r.onTime) {
            points += 10 + (r.early ? 3 : 0);
            streak += 1;
            best = Math.max(best, streak);
        } else {
            points += r.justLate ? 2 : 0;
            streak = 0;
        }
    }
    if (best >= 3) points += 5;
    if (best >= 5) points += 10;
    const perfect = results.length === slotsCount && results.every((r) => r.onTime);
    if (perfect) points += 30;
    const daysEarly = results.length ? results.reduce((s, r) => s + r.daysEarly, 0) / results.length : 0;
    return { points, streak, best, perfect, daysEarly };
}

/*
 * One leaderboard for everyone. parts: one for each slot someone holds, as
 * { id, name, canWin, ajor, slotsCount, results, progress }.
 * Points from every ajor add up. Two slots in the same ajor are averaged, so buying
 * more slots in an ajor never earns more.
 */
function rankPeople(parts) {
    const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
    const people = new Map();
    for (const p of parts) {
        const person = people.get(p.id) || { id: p.id, name: p.name, icon: p.icon, canWin: p.canWin, ajors: new Map() };
        person.ajors.set(p.ajor, [...(person.ajors.get(p.ajor) || []), p]);
        people.set(p.id, person);
    }
    const board = [...people.values()].map(({ ajors, ...person }) => {
        const slots = [...ajors.values()];
        const points = slots.reduce((sum, own) => sum + avg(own.map((p) => score(p.results, p.slotsCount).points + (p.progress || 0))), 0);
        // A round counts as on time only if every slot they hold in that ajor was on time
        const rounds = slots.flatMap((own) => {
            const seen = new Map();
            for (const r of own.flatMap((p) => p.results)) seen.set(r.round, { date: r.date, onTime: r.onTime && (seen.get(r.round)?.onTime ?? true) });
            return [...seen.values()];
        }).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.onTime - a.onTime));
        const missed = rounds.map((r) => r.onTime).lastIndexOf(false);
        let run = 0;
        const best = rounds.reduce((most, r) => Math.max(most, run = r.onTime ? run + 1 : 0), 0);
        return { ...person, points: Math.round(points * 10) / 10, rounds: rounds.length, onTime: rounds.filter((r) => r.onTime).length, best,
            early: slots.flat().some((p) => p.results.some((r) => r.early)), perfect: slots.flat().some((p) => score(p.results, p.slotsCount).perfect),
            streak: rounds.length - 1 - missed, daysEarly: avg(slots.flat().flatMap((p) => p.results.map((r) => r.daysEarly))) };
    }).sort((a, b) => b.points - a.points || b.daysEarly - a.daysEarly || a.name.localeCompare(b.name));
    // Equal points and equal earliness share a place
    board.forEach((p, i) => {
        const prev = board[i - 1];
        p.place = prev && prev.points === p.points && prev.daysEarly === p.daysEarly ? prev.place : i + 1;
    });
    return board;
}

// Reminders only go out from 8 AM to 9 PM in Lagos
const lagosHour = (now) => new Date(now.getTime() + HOUR).getUTCHours();
const reminderHours = (now) => lagosHour(now) >= 8 && lagosHour(now) < 21;
function reminderStage(date, now = new Date()) {
    if (!reminderHours(now)) return null;
    const today = lagosToday(now);
    if (today === addDays(date, -1)) return 'before';
    if (today === date) return now < deadline(date) ? 'today' : 'late';
    return today === addDays(date, 1) ? 'late' : null;
}

const KEYS = ['', '1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];

// The slot tiers from the January 2027 rules. Slots 1 to 3 are only given out by an admin.
function firstSlotFor(slotsCount, goodRecord) {
    if (slotsCount < 10) return 1; // the tiers are written for ajors of 10 slots or more
    return goodRecord ? 4 : 7;
}

// The WhatsApp marks: 🔟🔟2️⃣ + 400 means 22 payments and ₦400 over. -5.5k is old debt.
function rosterMark(g, standing) {
    if (standing.oldDebt > 0) return `-${standing.oldDebt / 100000}k`;
    const total = standing.paidThisRound + standing.credit;
    const units = Math.floor(total / g.contributionKobo);
    const extra = (total % g.contributionKobo) / 100;
    const keys = '🔟'.repeat(Math.floor(units / 10)) + KEYS[units % 10];
    return [keys, extra ? `+ ${extra.toLocaleString('en-NG')}` : ''].filter(Boolean).join(' ');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function niceDate(date) {
    const [, m, d] = date.split('-').map(Number);
    const end = d % 100 >= 11 && d % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][d % 10] || 'th';
    return `${d}${end} ${MONTHS[m - 1]}`;
}

function rosterText(g, rows, today = lagosToday()) {
    let head = `Payment for Slot ${g.currentRound}`;
    const current = rows.find((r) => r.number === g.currentRound);
    if (g.frequency === 'daily' && current) {
        const left = Math.round((Date.parse(current.date) - Date.parse(today)) / DAY);
        const day = Math.min(g.paymentsPerRound, g.paymentsPerRound - left);
        if (day >= 1) head += ` day ${day}`;
    }
    const lines = rows.map((r) => {
        const bag = r.number <= g.currentRound ? '💰' : '';
        return `${bag}${r.number}) ${r.name} — ${niceDate(r.date)} ${rosterMark(g, r.standing)}`.trim();
    });
    return `${head}\n\n${lines.join('\n')}`;
}

module.exports = {
    roundDue, potPerRound, marginPerRound, deadline, lagosToday, addDays, cashOutDate,
    slotStanding, roundResults, roundProgress, score, rankPeople, reminderHours, reminderStage, firstSlotFor, rosterMark, rosterText, niceDate,
};

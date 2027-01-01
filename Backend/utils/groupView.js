const Group = require('../models/group');
const Slot = require('../models/slot');
const Ledger = require('../models/ledger');
const Payment = require('../models/payment');
const { Problem } = require('./helpers');
const ajor = require('./ajor');

// Loads a group with every slot's standing. Pass a session inside a transaction.
async function loadGroup(id, session = null) {
    const group = await Group.findById(id).session(session);
    if (!group) throw new Problem('Ajor not found.', 404);
    const slots = await Slot.find({ group: id }).sort('number').populate('user', 'name role verifiedAt noApp phone').session(session);
    const entries = await Ledger.find({ group: id }).session(session).lean();
    const bySlot = new Map(slots.map((s) => [String(s._id), []]));
    for (const e of entries) bySlot.get(String(e.slot))?.push(e);

    const rows = slots.map((slot) => ({
        slot,
        number: slot.number,
        date: slot.date,
        name: slot.user?.name || 'Open',
        entries: bySlot.get(String(slot._id)),
        standing: ajor.slotStanding(group, bySlot.get(String(slot._id))),
    }));
    // Advance payments count towards future rounds, so only this round's share is "collected"
    const collectedKobo = group.currentRound ? rows.reduce((s, r) => s + r.standing.paidThisRound, 0) : 0;
    return { group, rows, collectedKobo };
}

const groupInfo = ({ group, collectedKobo }) => ({
    id: group._id, name: group.name, frequency: group.frequency, status: group.status,
    contributionKobo: group.contributionKobo, paymentsPerRound: group.paymentsPerRound, slotsCount: group.slotsCount,
    payoutKobo: group.payoutKobo, startDate: group.startDate, currentRound: group.currentRound,
    announcedAt: group.announcedAt || null,
    roundDueKobo: ajor.roundDue(group), potKobo: ajor.potPerRound(group), marginKobo: ajor.marginPerRound(group), collectedKobo,
});

// Leaderboard for one ajor. Someone with two slots gets the average, not double.
async function leaderboard({ group, rows }) {
    if (!group.currentRound) return [];
    const payments = await Payment.find({ group: group._id, status: 'confirmed' }).lean();
    const dates = rows.map((r) => r.slot.date);
    const people = new Map();
    for (const { slot, entries } of rows) {
        if (!slot.user) continue;
        const own = payments.flatMap((p) => p.split
            .filter((s) => String(s.slot) === String(slot._id) && String(p.user) === String(slot.user._id))
            .map((s) => ({ amountKobo: s.amountKobo, transferredAt: p.transferredAt })));
        const undone = new Set(entries.filter((e) => e.undoes).map((e) => String(e.undoes)));
        for (const e of entries) {
            if (e.type === 'deduction' && !undone.has(String(e._id)) && String(e.user) === String(slot.user._id)) own.push({ amountKobo: e.amountKobo, transferredAt: e.createdAt, deducted: true });
        }
        const result = ajor.score(ajor.roundResults(group, own, dates, slot.fromRound), group.slotsCount);
        const id = String(slot.user._id);
        const person = people.get(id) || { id, name: slot.user.name, canWin: slot.user.role === 'member', scores: [] };
        person.scores.push(result);
        people.set(id, person);
    }
    const avg = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const board = [...people.values()].map(({ scores, ...p }) => ({
        ...p,
        points: Math.round(avg(scores.map((s) => s.points)) * 10) / 10,
        streak: Math.min(...scores.map((s) => s.streak)),
        daysEarly: avg(scores.map((s) => s.daysEarly)),
    })).sort((a, b) => b.points - a.points || b.daysEarly - a.daysEarly || a.name.localeCompare(b.name));
    // Equal points and equal earliness share a place
    board.forEach((p, i) => {
        const prev = board[i - 1];
        p.place = prev && prev.points === p.points && prev.daysEarly === p.daysEarly ? prev.place : i + 1;
    });
    return board;
}

module.exports = { loadGroup, groupInfo, leaderboard };

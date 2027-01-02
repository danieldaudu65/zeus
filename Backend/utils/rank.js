const Group = require('../models/group');
const Slot = require('../models/slot');
const Ledger = require('../models/ledger');
const Payment = require('../models/payment');
const ajor = require('./ajor');

/*
 * The Zeus leaderboard: everyone, across every ajor, from their first confirmed payment.
 * Payments made before an ajor starts count towards its first round.
 * Worked out from confirmed payments, never stored. Kept for half a minute, because
 * every open app asks for it every 20 seconds.
 */
async function workOut() {
    const groups = await Group.find().lean();
    const here = { group: { $in: groups.map((g) => g._id) } };
    const [slots, payments, deductions] = await Promise.all([
        Slot.find(here).sort('number').populate('user', 'name role active icon').lean(),
        Payment.find({ ...here, status: 'confirmed' }).select('user split transferredAt').lean(),
        Ledger.find({ ...here, type: { $in: ['deduction', 'deduction_undone'] } }).lean(),
    ]);
    const undone = new Set(deductions.filter((e) => e.undoes).map((e) => String(e.undoes)));
    const paid = new Map(); // what each person paid into each slot
    const add = (slot, user, entry) => { const key = `${slot} ${user}`; paid.set(key, [...(paid.get(key) || []), entry]); };
    for (const p of payments) for (const s of p.split) add(s.slot, p.user, { amountKobo: s.amountKobo, transferredAt: p.transferredAt });
    for (const e of deductions) if (e.type === 'deduction' && !undone.has(String(e._id))) add(e.slot, e.user, { amountKobo: e.amountKobo, transferredAt: e.createdAt, deducted: true });

    return ajor.rankPeople(groups.flatMap((g) => {
        const own = slots.filter((s) => String(s.group) === String(g._id));
        const dates = own.map((s) => s.date);
        return own.filter((s) => s.user?.active).map((s) => ({
            id: String(s.user._id), name: s.user.name, icon: s.user.icon || '', canWin: s.user.role === 'member', ajor: String(g._id), slotsCount: g.slotsCount,
            results: ajor.roundResults(g, paid.get(`${s._id} ${s.user._id}`) || [], dates, s.fromRound),
            progress: ajor.roundProgress(g, paid.get(`${s._id} ${s.user._id}`) || [], dates, s.fromRound),
        }));
    }));
}

let kept = null;
function leaderboard() {
    if (!kept || Date.now() - kept.at > 30000) {
        const board = workOut();
        const mine = { at: Date.now(), board };
        kept = mine;
        board.catch(() => { if (kept === mine) kept = null; });
    }
    return kept.board;
}
// Called after any change to money, so a confirmed payment shows at once
const rankChanged = () => { kept = null; };

// What a member sees: the first ten and their own place. Names only.
async function rankFor(user) {
    const board = await leaderboard();
    const id = String(user._id);
    const me = board.find((p) => p.id === id);
    return {
        top: board.slice(0, 10).map((p) => ({ name: p.name, icon: p.icon, points: p.points, place: p.place, mine: p.id === id })),
        me: me ? { points: me.points, streak: me.streak, place: me.place } : null,
        people: board.length,
    };
}

module.exports = { leaderboard, rankChanged, rankFor };

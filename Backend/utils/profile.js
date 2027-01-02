const Slot = require('../models/slot');
const Payment = require('../models/payment');
const Ledger = require('../models/ledger');
const User = require('../models/user');
const { leaderboard, rankChanged } = require('./rank');
const { Problem } = require('./helpers');

// Icons anyone can use as their profile picture. The names match web/src/lib/faces.ts.
const FREE = ['zap', 'star', 'heart', 'sun', 'moon', 'leaf', 'shield', 'music', 'cat', 'bird', 'fish', 'anchor', 'car', 'football', 'headphones', 'coffee'];
// Each badge also unlocks its own icon
const BADGES = [
    { key: 'first', icon: 'sprout', name: 'First payment', how: 'Have one payment confirmed', won: (f) => f.payments > 0 },
    { key: 'early', icon: 'sunrise', name: 'Early bird', how: 'Finish paying a round a day early', won: (f) => f.early },
    { key: 'streak3', icon: 'flame', name: 'On fire', how: 'Pay 3 rounds on time in a row', won: (f) => f.best >= 3 },
    { key: 'streak5', icon: 'rocket', name: 'Unstoppable', how: 'Pay 5 rounds on time in a row', won: (f) => f.best >= 5 },
    { key: 'cashout', icon: 'coins', name: 'Cashed out', how: 'Collect a cash-out', won: (f) => f.cashOuts > 0 },
    { key: 'finished', icon: 'medal', name: 'Finisher', how: 'Stay until an ajor is complete', won: (f) => f.finished > 0 },
    { key: 'perfect', icon: 'gem', name: 'Perfect ajor', how: 'Pay every round of an ajor on time', won: (f) => f.perfect },
    { key: 'top3', icon: 'crown', name: 'Top 3', how: 'Be in the top 3 with 30 points or more', won: (f) => f.place > 0 && f.place <= 3 && f.points >= 30 },
];

// A member's own record. Worked out from payments and the ledger, never stored.
async function profileOf(user) {
    const [slots, paid, payouts, board] = await Promise.all([
        Slot.find({ user: user._id }).populate('group', 'status').lean(),
        Payment.find({ user: user._id, status: 'confirmed' }).select('amountKobo').lean(),
        Ledger.find({ user: user._id, type: { $in: ['payout', 'payout_undone'] } }).select('type amountKobo').lean(),
        leaderboard(),
    ]);
    const me = board.find((p) => p.id === String(user._id));
    const ajors = new Map(slots.filter((s) => s.group).map((s) => [String(s.group._id), s.group.status]));
    const facts = {
        ajors: ajors.size,
        finished: [...ajors.values()].filter((s) => s === 'completed').length,
        payments: paid.length,
        paidKobo: paid.reduce((s, p) => s + p.amountKobo, 0),
        cashOuts: payouts.reduce((n, e) => n + (e.type === 'payout' ? 1 : -1), 0),
        collectedKobo: payouts.reduce((s, e) => s - e.amountKobo, 0),
        points: me?.points || 0, place: me?.points ? me.place : 0, streak: me?.streak || 0, best: me?.best || 0,
        onTime: me?.onTime || 0, rounds: me?.rounds || 0, early: !!me?.early, perfect: !!me?.perfect,
    };
    return { since: user.createdAt, icon: user.icon || '', facts, badges: BADGES.map(({ won, ...b }) => ({ ...b, won: won(facts) })) };
}

async function setIcon(user, icon) {
    if (icon && !FREE.includes(icon)) {
        const badge = BADGES.find((b) => b.icon === icon);
        if (!badge) throw new Problem('Choose one of the icons.');
        if (!(await profileOf(user)).badges.find((b) => b.icon === icon).won) throw new Problem(`${badge.how} to unlock this icon.`, 403);
    }
    await User.updateOne({ _id: user._id }, icon ? { icon } : { $unset: { icon: 1 } });
    rankChanged(); // the leaderboard shows it
}

module.exports = { profileOf, setIcon };

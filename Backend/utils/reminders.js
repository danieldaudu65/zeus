const Group = require('../models/group');
const Slot = require('../models/slot');
const Payment = require('../models/payment');
const { withGroup, notify } = require('./money');
const { naira } = require('./helpers');
const ajor = require('./ajor');

/*
 * Payment reminders: the day before a round closes, on the day, and once after 6 PM.
 * A timer on the hosting calls /reminders every 30 minutes. Each reminder is marked on the
 * slot in the same transaction that sends it, so calling this again never repeats one.
 */
const words = {
    before: (owed) => `${owed} left to pay by 6 PM tomorrow.`,
    today: (owed) => `${owed} left to pay by 6 PM today.`,
    late: (owed, date) => `${owed} was due by 6 PM on ${ajor.niceDate(date)}. Please pay as soon as you can.`,
};

const remindGroup = (groupId, now) => withGroup(groupId, async ({ group, rows }, session) => {
    const current = rows[group.currentRound - 1];
    const stage = group.status === 'active' && current ? ajor.reminderStage(current.date, now) : null;
    if (!stage) return 0;
    const mark = `${group.currentRound} ${current.date} ${stage}`;
    const late = rows.filter((r) => r.slot.user && r.standing.owed > 0 && r.slot.reminded !== mark);
    if (!late.length) return 0;

    // Someone whose receipt is still being checked has done their part
    const waiting = await Payment.find({ group: group._id, status: 'submitted' }).session(session).lean();
    const sent = (slot) => waiting.flatMap((p) => p.split).filter((s) => String(s.slot) === String(slot._id)).reduce((sum, s) => sum + s.amountKobo, 0);
    const people = new Map();
    for (const { slot, standing } of late) {
        const left = standing.owed - sent(slot);
        if (left <= 0) continue;
        const id = String(slot.user._id);
        people.set(id, (people.get(id) || 0) + left); // two slots, one message
        await Slot.updateOne({ _id: slot._id }, { reminded: mark }, { session });
    }
    for (const [user, left] of people) await notify(session, [user], `${group.name}: ${words[stage](naira(left), current.date)}`);
    return people.size;
});

async function remind(now = new Date()) {
    if (!ajor.reminderHours(now)) return 0;
    const near = [-1, 0, 1].map((n) => ajor.addDays(ajor.lagosToday(now), n));
    const active = await Group.find({ status: 'active' }).select('currentRound').lean();
    let sent = 0;
    for (const g of active) {
        // A quick look first, so ajors with nothing due are left alone
        if (!(await Slot.exists({ group: g._id, number: g.currentRound, date: { $in: near } }))) continue;
        // One ajor with a problem must not stop the others
        try { sent += await remindGroup(g._id, now); } catch (err) { console.error('Reminders failed for', String(g._id), err.message); }
    }
    return sent;
}

module.exports = { remind };

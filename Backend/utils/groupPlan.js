const mongoose = require('mongoose');
const Group = require('../models/group');
const Slot = require('../models/slot');
const Audit = require('../models/audit');
const JoinRequest = require('../models/joinRequest');
const ajor = require('./ajor');
const { withGroup, log, notify } = require('./money');
const { Problem, naira, toKobo, cleanDate, needText } = require('./helpers');

function whole(v, label, min, max) {
    const n = Number(v);
    if (!Number.isInteger(n) || n < min || n > max) throw new Problem(`${label} must be a whole number from ${min} to ${max}.`);
    return n;
}

// Checks what an admin typed and turns it into an ajor's plan
function readPlan(b = {}) {
    if (!['daily', 'weekly', 'monthly'].includes(b.frequency)) throw new Problem('Choose daily, weekly or monthly.');
    const plan = {
        name: needText(b.name, 'Give the ajor a name.').slice(0, 80),
        frequency: b.frequency,
        contributionKobo: toKobo(b.contribution, 'Contribution'),
        paymentsPerRound: whole(b.paymentsPerRound, 'Payments per round', 1, 60),
        slotsCount: whole(b.slotsCount, 'Slots', 2, 50),
        payoutKobo: toKobo(b.payout, 'Payout'),
        startDate: cleanDate(b.startDate),
    };
    if (ajor.marginPerRound(plan) < 0) throw new Problem('The contributions do not cover the payout.');
    return plan;
}

const newSlots = (group, plan, from = 1, shift = 0) => Array.from({ length: plan.slotsCount - from + 1 }, (_, i) => {
    const date = ajor.cashOutDate(plan, from + i);
    return { group, number: from + i, originalDate: date, date: ajor.addDays(date, shift) };
});

const createGroup = (plan, admin) => mongoose.connection.transaction(async (session) => {
    const [group] = await Group.create([plan], { session });
    await Slot.insertMany(newSlots(group._id, plan), { session });
    await Audit.create([{ by: admin._id, action: 'group.create', group: group._id, details: plan }], { session });
    return group._id;
});

/*
 * Before an ajor starts, everything about it can change. Once it has started, people have
 * already paid on those terms, so only the name can.
 */
const editGroup = (groupId, admin, body = {}) => withGroup(groupId, async ({ group, rows }, session) => {
    const before = Object.fromEntries(['name', 'frequency', 'contributionKobo', 'paymentsPerRound', 'slotsCount', 'payoutKobo', 'startDate'].map((k) => [k, group[k]]));
    const filling = group.status === 'filling';
    const plan = filling ? readPlan(body) : { ...before, name: needText(body.name, 'Give the ajor a name.').slice(0, 80) };
    const changed = Object.keys(before).filter((k) => before[k] !== plan[k]);
    if (!changed.length) return;

    if (filling) {
        const extra = rows.filter((r) => r.number > plan.slotsCount);
        const held = extra.find((r) => r.slot.user || r.entries.length);
        if (held) throw new Problem(`Slot ${held.number} is already taken, so there can't be fewer than ${Math.max(...extra.filter((r) => r.slot.user || r.entries.length).map((r) => r.number))} slots.`, 409);
        if (await JoinRequest.exists({ group: group._id, status: 'waiting', slotNumber: { $gt: plan.slotsCount } }).session(session)) {
            throw new Problem('Someone has asked for a slot you are removing. Answer their request first.', 409);
        }
        await Slot.deleteMany({ _id: { $in: extra.map((r) => r.slot._id) } }, { session });

        // New dates only when the timetable changes, so a date moved by hand is kept otherwise
        const kept = rows.filter((r) => r.number <= plan.slotsCount);
        const last = kept[kept.length - 1];
        let shift = Math.round((Date.parse(last.date) - Date.parse(last.slot.originalDate)) / 86400000);
        if (['frequency', 'paymentsPerRound', 'startDate'].some((k) => changed.includes(k))) {
            shift = 0;
            for (const r of kept) {
                const date = ajor.cashOutDate(plan, r.number);
                await Slot.updateOne({ _id: r.slot._id }, { $set: { originalDate: date, date }, $unset: { reminded: 1 } }, { session });
            }
        }
        if (plan.slotsCount > rows.length) await Slot.insertMany(newSlots(group._id, plan, rows.length + 1, shift), { session });
    }
    await Group.updateOne({ _id: group._id }, plan, { session });
    if (changed.some((k) => k !== 'name')) {
        const n = plan.paymentsPerRound;
        const unit = { daily: 'day', weekly: 'week', monthly: 'month' }[plan.frequency];
        await notify(session, rows.map((r) => r.slot.user), `${plan.name} has changed: pay ${naira(plan.contributionKobo)} ${plan.frequency}, collect ${naira(plan.payoutKobo)} every ${n === 1 ? unit : `${n} ${unit}s`}, ${plan.slotsCount} slots, starting ${ajor.niceDate(plan.startDate)}. Check your cash-out date in the app.`);
    }
    await log(session, admin, 'group.edit', group._id, { from: before, to: plan });
});

module.exports = { readPlan, createGroup, editGroup };

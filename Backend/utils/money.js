const Group = require('../models/group');
const Slot = require('../models/slot');
const Payment = require('../models/payment');
const Ledger = require('../models/ledger');
const Notification = require('../models/notification');
const Audit = require('../models/audit');
const { loadGroup } = require('./groupView');
const { Problem, naira } = require('./helpers');
const ajor = require('./ajor');
const { transact } = require('./push');
const { rankChanged } = require('./rank');

/*
 * Every change to money goes through here, inside one database transaction,
 * so a payment and its ledger entries are saved together or not at all.
 */
async function withGroup(groupId, work) {
    const done = await transact(async (session) => {
        const locked = await Group.findByIdAndUpdate(groupId, { $inc: { rev: 1 } }, { session });
        if (!locked) throw new Problem('Ajor not found.', 404);
        return work(await loadGroup(groupId, session), session);
    });
    rankChanged();
    return done;
}

const log = (session, by, action, group, details) => Audit.create([{ by: by._id, action, group, details }], { session });

const notify = (session, users, text) => {
    const ids = [...new Set(users.filter(Boolean).map((u) => String(u._id || u)))];
    session.outbox?.push(...ids.map((user) => ({ user, text }))); // sent to their phones once this is saved
    return ids.length ? Notification.insertMany(ids.map((user) => ({ user, text })), { session }) : null;
};

// Checks that the split adds up and that every slot belongs to this member and this ajor
function checkSplit(rows, userId, split, amountKobo) {
    if (!Array.isArray(split) || !split.length) throw new Problem('Choose the slot this payment is for.');
    const seen = new Set();
    for (const part of split) {
        const row = rows.find((r) => String(r.slot._id) === String(part.slot));
        if (!row || String(row.slot.user?._id) !== String(userId)) throw new Problem('That slot does not belong to this member.');
        if (seen.has(String(part.slot))) throw new Problem('Each slot can only appear once.');
        if (!Number.isInteger(part.amountKobo) || part.amountKobo < 1) throw new Problem('Enter an amount for each slot.');
        seen.add(String(part.slot));
    }
    if (split.reduce((s, p) => s + p.amountKobo, 0) !== amountKobo) throw new Problem('The amounts for each slot must add up to the total sent.');
}

async function confirmPayment(paymentId, admin, { transferredAt, reference } = {}) {
    const found = await Payment.findById(paymentId);
    if (!found) throw new Problem('Payment not found.', 404);
    return withGroup(found.group, async ({ group, rows }, session) => {
        const payment = await Payment.findOne({ _id: paymentId, status: 'submitted' }).session(session);
        if (!payment) throw new Problem('This payment has already been handled.', 409);
        checkSplit(rows, payment.user, payment.split, payment.amountKobo);
        Object.assign(payment, { status: 'confirmed', handledBy: admin._id, handledAt: new Date() });
        if (transferredAt) payment.transferredAt = transferredAt;
        if (reference) payment.reference = reference;
        await payment.save({ session });
        await Ledger.insertMany(payment.split.map((p) => ({
            group: group._id, slot: p.slot, user: payment.user, round: group.currentRound,
            type: 'payment', amountKobo: p.amountKobo, payment: payment._id, by: admin._id,
        })), { session });
        await notify(session, [payment.user], `Your ${naira(payment.amountKobo)} for ${group.name} is confirmed.`);
        await log(session, admin, 'payment.confirm', group._id, { payment: payment._id });
        return payment;
    });
}

async function rejectPayment(paymentId, admin, reason) {
    return transact(async (session) => {
        const payment = await Payment.findOneAndUpdate(
            { _id: paymentId, status: 'submitted' },
            { $set: { status: 'rejected', reason, handledBy: admin._id, handledAt: new Date() }, $unset: { reference: 1 } },
            { returnDocument: 'after', session },
        );
        if (!payment) throw new Problem('This payment has already been handled.', 409);
        await notify(session, [payment.user], `Your ${naira(payment.amountKobo)} payment was not confirmed: ${reason}`);
        await log(session, admin, 'payment.reject', payment.group, { payment: payment._id, reason });
    });
}

async function reversePayment(paymentId, admin, reason) {
    const found = await Payment.findById(paymentId);
    if (!found) throw new Problem('Payment not found.', 404);
    return withGroup(found.group, async ({ group }, session) => {
        const payment = await Payment.findOneAndUpdate(
            { _id: paymentId, status: 'confirmed' },
            { $set: { status: 'reversed', reason }, $unset: { reference: 1 } }, { session },
        );
        if (!payment) throw new Problem('Only a confirmed payment can be reversed.', 409);
        await Ledger.insertMany(payment.split.map((p) => ({
            group: group._id, slot: p.slot, user: payment.user, round: group.currentRound,
            type: 'reversal', amountKobo: -p.amountKobo, payment: payment._id, note: reason, by: admin._id,
        })), { session });
        await notify(session, [payment.user], `Your ${naira(payment.amountKobo)} payment for ${group.name} was reversed: ${reason}`);
        await log(session, admin, 'payment.reverse', group._id, { payment: payment._id, reason });
    });
}

// Opens a round: every slot now owes one more round
async function openRound({ group, rows }, admin, session) {
    group.currentRound += 1;
    group.status = 'active';
    await group.save({ session });
    await Ledger.insertMany(rows.map((r) => ({
        group: group._id, slot: r.slot._id, user: r.slot.user._id, round: group.currentRound,
        type: 'due', amountKobo: -ajor.roundDue(group), by: admin._id,
    })), { session });
    const payee = rows[group.currentRound - 1];
    await notify(session, rows.map((r) => r.slot.user), `${group.name}: round ${group.currentRound} has started. Slot ${payee.number} cashes out on ${ajor.niceDate(payee.date)}.`);
    await log(session, admin, 'round.open', group._id, { round: group.currentRound });
}

const startGroup = (groupId, admin) => withGroup(groupId, async (view, session) => {
    if (view.group.status !== 'filling') throw new Problem('This ajor has already started.', 409);
    const open = view.rows.filter((r) => !r.slot.user).map((r) => r.number);
    if (open.length) throw new Problem(`Fill every slot first. Still open: ${open.join(', ')}.`);
    await openRound(view, admin, session);
});

const nextRound = (groupId, admin) => withGroup(groupId, async (view, session) => {
    const { group, rows } = view;
    if (group.status !== 'active') throw new Problem('This ajor is not running.', 409);
    if (!rows[group.currentRound - 1].slot.cashedOutAt) throw new Problem(`Record the cash-out for slot ${group.currentRound} first.`);
    if (group.currentRound === group.slotsCount) {
        group.status = 'completed';
        await group.save({ session });
        await notify(session, rows.map((r) => r.slot.user), `${group.name} is complete. Well done!`);
        await log(session, admin, 'group.complete', group._id);
        return;
    }
    await openRound(view, admin, session);
});

// What must be true before slot n is paid. Used by the screen and again when paying.
function cashOutCheck({ group, rows, collectedKobo }) {
    const row = rows[group.currentRound - 1];
    if (!row) return null;
    const owedKobo = row.standing.owed;
    const payKobo = group.payoutKobo - owedKobo; // a debt is taken out of the payout
    const problems = [];
    if (!row.slot.user?.verifiedAt) problems.push('The member is not verified yet.');
    if (collectedKobo < payKobo) problems.push(`${naira(payKobo - collectedKobo)} more is needed for this payout.`);
    if (payKobo < 0) problems.push('The debt is bigger than the payout.');
    return { number: row.number, name: row.name, date: row.date, done: !!row.slot.cashedOutAt, payoutKobo: group.payoutKobo, owedKobo, payKobo, problems };
}

const cashOut = (groupId, admin, { expectedKobo, reference, overrideReason }) => withGroup(groupId, async (view, session) => {
    const { group, rows } = view;
    if (group.status !== 'active') throw new Problem('This ajor is not running.', 409);
    const check = cashOutCheck(view);
    if (check.done) throw new Problem('This slot has already cashed out.', 409);
    if (check.payKobo < 0) throw new Problem('The debt is bigger than the payout. Settle it first.');
    if (check.payKobo !== expectedKobo) throw new Problem('The amount has changed. Check it again before paying.', 409);
    if (check.problems.length) {
        if (admin.role !== 'super_admin') throw new Problem(`${check.problems.join(' ')} Only a super admin can pay anyway.`, 403);
        if (!overrideReason) throw new Problem('Write a reason for paying anyway.');
    }
    const { slot } = rows[group.currentRound - 1];
    const base = { group: group._id, slot: slot._id, user: slot.user._id, round: group.currentRound, by: admin._id };
    const undone = rows[group.currentRound - 1].entries.filter((e) => e.type === 'payout_undone' && e.round === group.currentRound).length;
    const entries = [{ ...base, type: 'payout', amountKobo: -check.payKobo, note: reference, ...(undone ? { take: undone } : {}) }];
    if (check.owedKobo) entries.push({ ...base, type: 'deduction', amountKobo: check.owedKobo, note: 'Taken from the payout' });
    await Ledger.insertMany(entries, { session });
    await Slot.updateOne({ _id: slot._id }, { cashedOutAt: new Date() }, { session });
    await notify(session, [slot.user], `Your ${naira(check.payKobo)} cash-out for ${group.name} has been sent.${check.owedKobo ? ` ${naira(check.owedKobo)} you owed was taken out.` : ''}`);
    await notify(session, rows.map((r) => r.slot.user).filter((u) => String(u._id) !== String(slot.user._id)), `${group.name}: slot ${slot.number} has been paid.`);
    await log(session, admin, 'cashout', group._id, { slot: slot.number, payKobo: check.payKobo, owedKobo: check.owedKobo, overrideReason });
});

// For a cash-out recorded by mistake. Only possible until the next round starts.
const undoCashOut = (groupId, admin, reason) => withGroup(groupId, async ({ group, rows }, session) => {
    if (admin.role !== 'super_admin') throw new Problem('Only a super admin can undo a cash-out.', 403);
    const row = rows[group.currentRound - 1];
    if (group.status !== 'active' || !row?.slot.cashedOutAt) throw new Problem('There is no cash-out to undo in this round.', 409);
    const cancelled = new Set(row.entries.filter((e) => e.undoes).map((e) => String(e.undoes)));
    const live = row.entries.filter((e) => e.round === group.currentRound && ['payout', 'deduction'].includes(e.type) && !cancelled.has(String(e._id)));
    await Ledger.insertMany(live.map((e) => ({
        group: group._id, slot: row.slot._id, user: e.user, round: group.currentRound,
        type: `${e.type}_undone`, amountKobo: -e.amountKobo, undoes: e._id, note: reason, by: admin._id,
    })), { session });
    await Slot.updateOne({ _id: row.slot._id }, { $unset: { cashedOutAt: 1 } }, { session });
    const paid = live.find((e) => e.type === 'payout');
    await notify(session, [row.slot.user], `Your ${naira(-paid.amountKobo)} cash-out for ${group.name} was recorded by mistake and has been removed. ${reason}`);
    await notify(session, rows.map((r) => r.slot.user).filter((u) => String(u._id) !== String(row.slot.user._id)), `${group.name}: slot ${row.number} was marked as paid by mistake. That has been corrected.`);
    await log(session, admin, 'cashout.undo', group._id, { slot: row.number, payKobo: -paid.amountKobo, reason });
});

const addFee = (groupId, admin, { slotNumber, amountKobo, waive, reason }) => withGroup(groupId, async ({ group, rows }, session) => {
    const row = rows.find((r) => r.number === slotNumber);
    if (!row?.slot.user) throw new Problem('Choose a slot with a member.');
    if (group.status !== 'active') throw new Problem('This ajor is not running.', 409);
    if (waive) {
        const fees = row.entries.filter((e) => e.type === 'fee' || e.type === 'fee_waived').reduce((s, e) => s - e.amountKobo, 0);
        if (amountKobo > fees) throw new Problem('That is more than the fees on this slot.');
    }
    await Ledger.create([{
        group: group._id, slot: row.slot._id, user: row.slot.user._id, round: group.currentRound,
        type: waive ? 'fee_waived' : 'fee', amountKobo: waive ? amountKobo : -amountKobo, note: reason, by: admin._id,
    }], { session });
    await notify(session, [row.slot.user], `${group.name}: a ${naira(amountKobo)} late fee was ${waive ? 'removed' : 'added'}. ${reason}`);
    await log(session, admin, waive ? 'fee.waive' : 'fee.add', group._id, { slot: slotNumber, amountKobo, reason });
});

// Gives a slot to someone, or hands it over mid-cycle. The slot keeps its balance.
async function assignIn({ group, rows }, session, admin, slotNumber, user) {
    const row = rows.find((r) => r.number === slotNumber);
    if (!row) throw new Problem('Slot not found.', 404);
    const { slot } = row;
    if (group.status === 'completed' || slot.cashedOutAt) throw new Problem('A slot that has cashed out cannot change hands.');
    if (!user && (group.status !== 'filling' || row.entries.length)) throw new Problem('Choose a replacement for this slot.');
    const old = slot.user;
    if (old && user && String(old._id) === String(user._id)) return;
    if (await Payment.exists({ 'split.slot': slot._id, status: 'submitted' }).session(session)) {
        throw new Problem('Confirm or reject the waiting payment on this slot first.');
    }
    const fromRound = group.currentRound === 0 ? 1 : group.currentRound + (row.standing.status === 'paid' ? 1 : 0);
    const change = { $set: { user: user?._id || null, fromRound } };
    if (old) {
        const paidKobo = row.entries.filter((e) => String(e.user) === String(old._id) && ['payment', 'reversal'].includes(e.type)).reduce((s, e) => s + e.amountKobo, 0);
        change.$push = { pastHolders: { user: old._id, fromRound: slot.fromRound, toRound: group.currentRound, paidKobo, leftAt: new Date() } };
    }
    await Slot.updateOne({ _id: slot._id }, change, { session });
    if (user) await notify(session, [user], `You have slot ${slot.number} in ${group.name}. Cash-out date: ${ajor.niceDate(slot.date)}.`);
    if (old) await notify(session, [old], `Slot ${slot.number} in ${group.name} is no longer yours. Talk to an admin if you have a question.`);
    await log(session, admin, 'slot.assign', group._id, { slot: slotNumber, from: old?._id, to: user?._id });
}
const assignSlot = (groupId, admin, slotNumber, user) => withGroup(groupId, (view, session) => assignIn(view, session, admin, slotNumber, user));

// Moves a cash-out date and every later one by the same number of days
const moveDate = (groupId, admin, slotNumber, date, reason) => withGroup(groupId, async ({ group, rows }, session) => {
    const row = rows.find((r) => r.number === slotNumber);
    if (!row || row.slot.cashedOutAt || group.status === 'completed') throw new Problem('That date can no longer change.');
    const previous = rows.find((r) => r.number === slotNumber - 1);
    if (previous && date <= previous.date) throw new Problem(`The date must be after slot ${previous.number}'s, ${ajor.niceDate(previous.date)}.`);
    const days = Math.round((Date.parse(date) - Date.parse(row.date)) / 86400000);
    if (!days) return;
    for (const r of rows.filter((x) => x.number >= slotNumber)) {
        await Slot.updateOne({ _id: r.slot._id }, { date: ajor.addDays(r.date, days) }, { session });
    }
    await notify(session, rows.map((r) => r.slot.user), `${group.name}: slot ${slotNumber} now cashes out on ${ajor.niceDate(date)}, and later dates moved too. ${reason}`);
    await log(session, admin, 'date.move', group._id, { slot: slotNumber, from: row.date, to: date, reason });
});

module.exports = { withGroup, assignIn, log, notify, checkSplit, confirmPayment, rejectPayment, reversePayment, startGroup, nextRound, cashOutCheck, cashOut, undoCashOut, addFee, assignSlot, moveDate };

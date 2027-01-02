const Group = require('../models/group');
const Slot = require('../models/slot');
const User = require('../models/user');
const JoinRequest = require('../models/joinRequest');
const { loadGroup } = require('./groupView');
const { withGroup, assignIn, log, notify } = require('./money');
const { Problem, naira, newSetupCode, cleanPhone, needText } = require('./helpers');
const { firstSlotFor } = require('./ajor');
const { transact } = require('./push');
const { tellAdmins } = require('./tell');

const MAX_WAITING = 3; // per phone number

// Members who finished an ajor and owe nothing can ask for earlier slots
async function hasGoodRecord(userId) {
    const groups = await Slot.distinct('group', { user: userId });
    const views = await Promise.all((await Group.find({ _id: { $in: groups }, status: { $ne: 'filling' } }).select('_id')).map((g) => loadGroup(g._id)));
    const mine = (v) => v.rows.filter((r) => String(r.slot.user?._id) === String(userId));
    return views.some((v) => v.group.status === 'completed') && views.every((v) => mine(v).every((r) => r.standing.oldDebt === 0 && r.standing.feeOwed === 0));
}

// Every ajor that is not finished, for the website: terms, dates and which slots are free. No names, phones or payments.
async function currentGroups() {
    const groups = await Group.find({ status: { $ne: 'completed' } }).sort('contributionKobo createdAt').lean();
    const slots = await Slot.find({ group: { $in: groups.map((g) => g._id) } }).sort('number').lean();
    return groups.map((g) => {
        const mine = slots.filter((s) => String(s.group) === String(g._id));
        const openSlots = g.status === 'filling' ? mine.filter((s) => !s.user).map((s) => s.number) : [];
        const firstSlot = firstSlotFor(g.slotsCount, false);
        return {
            id: g._id, name: g.name, status: g.status, currentRound: g.currentRound, frequency: g.frequency, contributionKobo: g.contributionKobo,
            paymentsPerRound: g.paymentsPerRound, slotsCount: g.slotsCount, payoutKobo: g.payoutKobo, startDate: g.startDate,
            dates: mine.map((s) => s.date), openSlots, firstSlot, joinSlots: openSlots.filter((n) => n >= firstSlot),
        };
    });
}

// Ajors that still have room. Slots this person may ask for are in joinSlots.
async function openGroups(user = null) {
    const good = user ? await hasGoodRecord(user._id) : false;
    const groups = await Group.find({ status: 'filling' }).sort('contributionKobo').lean();
    const slots = await Slot.find({ group: { $in: groups.map((g) => g._id) } }).sort('number').lean();
    return groups.map((g) => {
        const mine = slots.filter((s) => String(s.group) === String(g._id));
        const openSlots = mine.filter((s) => !s.user).map((s) => s.number);
        const firstSlot = firstSlotFor(g.slotsCount, good);
        return {
            id: g._id, name: g.name, frequency: g.frequency, contributionKobo: g.contributionKobo, paymentsPerRound: g.paymentsPerRound,
            slotsCount: g.slotsCount, payoutKobo: g.payoutKobo, startDate: g.startDate, dates: mine.map((s) => s.date), openSlots, firstSlot, joinSlots: openSlots.filter((n) => n >= firstSlot),
        };
    }).filter((g) => g.openSlots.length);
}

async function askToJoin({ groupId, slotNumber, name, phone, user = null }) {
    const group = (await openGroups(user)).find((g) => String(g.id) === String(groupId));
    if (!group) throw new Problem('This ajor is no longer open.', 409);
    if (!group.openSlots.includes(slotNumber)) throw new Problem('That slot has just been taken. Pick another one.', 409);
    if (!group.joinSlots.includes(slotNumber)) throw new Problem(`You can ask for slot ${group.firstSlot} or later.`);
    if (await JoinRequest.countDocuments({ phone, status: 'waiting' }) >= MAX_WAITING) throw new Problem('You already have requests waiting. An admin will reply soon.', 409);
    try {
        await JoinRequest.create({ group: group.id, slotNumber, name, phone, fromApp: !!user });
    } catch (err) {
        if (err.code === 11000) throw new Problem('You have already asked to join this ajor. An admin will reply soon.', 409);
        throw err;
    }
    await tellAdmins(`${name} wants slot ${slotNumber} in ${group.name}. Open Today to answer.`, user);
}

// Gives out the slot. A new person also gets an account and a one-time code.
async function approveJoin(requestId, admin, slotNumber) {
    const found = await JoinRequest.findById(requestId);
    if (!found) throw new Problem('Request not found.', 404);
    const setup = await newSetupCode();
    return withGroup(found.group, async (view, session) => {
        const request = await JoinRequest.findOneAndUpdate(
            { _id: requestId, status: 'waiting' },
            { status: 'approved', slotNumber, handledBy: admin._id, handledAt: new Date() },
            { returnDocument: 'after', session },
        );
        if (!request) throw new Problem('This request has already been handled.', 409);
        if (view.group.status !== 'filling') throw new Problem('This ajor has already started.', 409);
        const row = view.rows.find((r) => r.number === slotNumber);
        if (!row || row.slot.user) throw new Problem(`Slot ${slotNumber} is taken. Choose another one.`, 409);

        let user = await User.findOne({ phone: request.phone }).select('+pinHash').session(session);
        if (user && !user.active) throw new Problem('This phone number belongs to a member who was removed.', 409);
        let code = null;
        if (!user?.pinHash) {
            const { code: fresh, ...secret } = setup;
            code = fresh;
            if (user) await User.updateOne({ _id: user._id }, secret, { session });
            else [user] = await User.create([{ name: request.name, phone: request.phone, ...secret }], { session });
        }
        await assignIn(view, session, admin, slotNumber, user);
        await log(session, admin, 'join.approve', view.group._id, { request: request._id, slot: slotNumber, user: user._id });
        return { name: user.name, code, slotNumber, group: view.group.name, dueText: naira(view.group.contributionKobo) };
    });
}

// Puts a whole list into an ajor that hasn't started, for people who already had their slots.
// Everyone is added or nobody is. No codes are made here: each person's is made when it is sent.
async function addPeople(groupId, admin, list) {
    if (!Array.isArray(list) || !list.length || list.length > 50) throw new Problem('Add at least one person.');
    const people = list.map((p) => {
        const slotNumber = Number(p?.slot);
        if (!Number.isInteger(slotNumber)) throw new Problem('Every line needs a slot number.');
        const name = needText(p?.name, `Slot ${slotNumber} has no name.`).slice(0, 60);
        try { return { slotNumber, name, phone: cleanPhone(p?.phone) }; } catch { throw new Problem(`The phone number for slot ${slotNumber}, ${name}, is not right.`); }
    });
    const twice = people.find((p, i) => people.findIndex((x) => x.slotNumber === p.slotNumber) !== i);
    if (twice) throw new Problem(`Slot ${twice.slotNumber} is in the list twice.`);
    return withGroup(groupId, async (view, session) => {
        if (view.group.status !== 'filling') throw new Problem('This ajor has already started.', 409);
        const added = [];
        for (const { slotNumber, name, phone } of people) {
            const row = view.rows.find((r) => r.number === slotNumber);
            if (!row) throw new Problem(`There is no slot ${slotNumber} in this ajor.`);
            let user = await User.findOne({ phone }).select('+pinHash').session(session);
            if (row.slot.user && String(row.slot.user._id) !== String(user?._id)) throw new Problem(`Slot ${slotNumber} already belongs to ${row.slot.user.name}.`, 409);
            if (!user) [user] = await User.create([{ name, phone }], { session });
            else if (!user.active) { // removed before, so they come back to the same account
                user = await User.findOneAndUpdate({ _id: user._id }, { $set: { name, role: 'member', noApp: false, active: true, failedLogins: 0 }, $unset: { verifiedAt: 1, verifiedBy: 1, lockedUntil: 1 } }, { returnDocument: 'after', session });
            }
            await assignIn(view, session, admin, slotNumber, user);
            added.push({ id: user._id, slotNumber, name: user.name, phone, joined: !!user.pinHash });
        }
        await log(session, admin, 'group.add_people', view.group._id, { slots: people.map((p) => p.slotNumber) });
        return added;
    });
}

async function rejectJoin(requestId, admin) {
    return transact(async (session) => {
        const request = await JoinRequest.findOneAndUpdate(
            { _id: requestId, status: 'waiting' }, { status: 'rejected', handledBy: admin._id, handledAt: new Date() }, { session },
        ).populate('group', 'name');
        if (!request) throw new Problem('This request has already been handled.', 409);
        const user = await User.findOne({ phone: request.phone }).session(session);
        await notify(session, [user], `Your request for slot ${request.slotNumber} in ${request.group.name} was not approved. You can ask for another slot.`);
        await log(session, admin, 'join.reject', request.group._id, { request: request._id });
    });
}

// For the admin's Today screen
async function waitingRequests() {
    const requests = await JoinRequest.find({ status: 'waiting' }).sort('createdAt').populate('group', 'name status').lean();
    const users = await User.find({ phone: { $in: requests.map((r) => r.phone) } }).select('name phone').lean();
    const open = await Slot.find({ group: { $in: requests.map((r) => r.group?._id) }, user: null }).sort('number').lean();
    return requests.filter((r) => r.group).map((r) => ({
        id: r._id, name: r.name, phone: r.phone, slotNumber: r.slotNumber, group: r.group.name, at: r.createdAt,
        member: users.find((u) => u.phone === r.phone)?.name || null, // already has an account under this name
        openSlots: r.group.status === 'filling' ? open.filter((s) => String(s.group) === String(r.group._id)).map((s) => s.number) : [],
    }));
}

module.exports = { currentGroups, openGroups, askToJoin, approveJoin, addPeople, rejectJoin, waitingRequests };

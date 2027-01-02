const Group = require('../models/group');
const Slot = require('../models/slot');
const Ledger = require('../models/ledger');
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

module.exports = { loadGroup, groupInfo };

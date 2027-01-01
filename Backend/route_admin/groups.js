const router = require('express').Router();
const mongoose = require('mongoose');
const Group = require('../models/group');
const Slot = require('../models/slot');
const User = require('../models/user');
const Payment = require('../models/payment');
const Audit = require('../models/audit');
const ajor = require('../utils/ajor');
const money = require('../utils/money');
const { announce } = require('../utils/announce');
const { loadGroup, groupInfo, leaderboard } = require('../utils/groupView');
const { Problem, toKobo, cleanDate, cleanId, needText } = require('../utils/helpers');

const slotNo = (req) => Number(req.params.number);

router.get('/', async (req, res) => {
    const groups = await Group.find().sort('-createdAt').select('_id');
    const views = await Promise.all(groups.map((g) => loadGroup(g._id)));
    res.json({ success: true, groups: views.map((v) => ({ ...groupInfo(v), openSlots: v.rows.filter((r) => !r.slot.user).length, payee: v.rows[v.group.currentRound - 1]?.name, payeeDate: v.rows[v.group.currentRound - 1]?.date })) });
});

router.post('/', async (req, res) => {
    const b = req.body || {};
    const whole = (v, label, min, max) => {
        const n = Number(v);
        if (!Number.isInteger(n) || n < min || n > max) throw new Problem(`${label} must be a whole number from ${min} to ${max}.`);
        return n;
    };
    if (!['daily', 'weekly', 'monthly'].includes(b.frequency)) throw new Problem('Choose daily, weekly or monthly.');
    const data = {
        name: needText(b.name, 'Give the ajor a name.').slice(0, 80),
        frequency: b.frequency,
        contributionKobo: toKobo(b.contribution, 'Contribution'),
        paymentsPerRound: whole(b.paymentsPerRound, 'Payments per round', 1, 60),
        slotsCount: whole(b.slotsCount, 'Slots', 2, 50),
        payoutKobo: toKobo(b.payout, 'Payout'),
        startDate: cleanDate(b.startDate),
    };
    if (ajor.marginPerRound(data) < 0) throw new Problem('The contributions do not cover the payout.');
    const id = await mongoose.connection.transaction(async (session) => {
        const [group] = await Group.create([data], { session });
        await Slot.insertMany(Array.from({ length: data.slotsCount }, (_, i) => {
            const date = ajor.cashOutDate(data, i + 1);
            return { group: group._id, number: i + 1, originalDate: date, date };
        }), { session });
        await Audit.create([{ by: req.user._id, action: 'group.create', group: group._id, details: data }], { session });
        return group._id;
    });
    // The ajor is saved by now, so a problem here must not look like a failed save
    const phones = b.tell === 'yes' ? await announce(id, req.user).catch((err) => { console.error(err); return 0; }) : null;
    res.status(201).json({ success: true, id, phones });
});

router.get('/:id', async (req, res) => {
    const view = await loadGroup(cleanId(req.params.id));
    const payments = await Payment.find({ group: view.group._id, status: { $in: ['confirmed', 'reversed'] } }).sort('-handledAt').limit(30).populate('user', 'name').lean();
    res.json({
        success: true,
        group: groupInfo(view),
        slots: view.rows.map((r) => ({
            id: r.slot._id, number: r.number, date: r.date, originalDate: r.slot.originalDate, name: r.name, userId: r.slot.user?._id || null,
            verified: !!r.slot.user?.verifiedAt, noApp: !!r.slot.user?.noApp, phone: r.slot.user?.phone || null, cashedOut: !!r.slot.cashedOutAt, ...r.standing,
        })),
        cashOut: view.group.status === 'active' ? money.cashOutCheck(view) : null,
        roster: view.group.currentRound ? ajor.rosterText(view.group, view.rows) : '',
        board: await leaderboard(view),
        payments: payments.map((p) => ({ id: p._id, name: p.user?.name, amountKobo: p.amountKobo, status: p.status, at: p.transferredAt, receipt: p.receipt })),
    });
});

router.post('/:id/announce', async (req, res) => {
    res.json({ success: true, phones: await announce(cleanId(req.params.id), req.user) });
});

router.post('/:id/start', async (req, res) => {
    await money.startGroup(cleanId(req.params.id), req.user);
    res.json({ success: true });
});

router.post('/:id/next-round', async (req, res) => {
    await money.nextRound(cleanId(req.params.id), req.user);
    res.json({ success: true });
});

router.post('/:id/cash-out', async (req, res) => {
    await money.cashOut(cleanId(req.params.id), req.user, {
        expectedKobo: Number(req.body?.expectedKobo),
        reference: needText(req.body?.reference, 'Enter the transfer reference.'),
        overrideReason: String(req.body?.overrideReason || '').trim().slice(0, 200),
    });
    res.json({ success: true });
});

router.post('/:id/undo-cash-out', async (req, res) => {
    await money.undoCashOut(cleanId(req.params.id), req.user, needText(req.body?.reason, 'Write a reason. Members will see it.'));
    res.json({ success: true });
});

router.put('/:id/slots/:number', async (req, res) => {
    let user = null;
    if (req.body?.userId) {
        user = await User.findOne({ _id: cleanId(req.body.userId), active: true });
        if (!user) throw new Problem('Member not found.', 404);
    }
    await money.assignSlot(cleanId(req.params.id), req.user, slotNo(req), user);
    res.json({ success: true });
});

router.post('/:id/slots/:number/date', async (req, res) => {
    await money.moveDate(cleanId(req.params.id), req.user, slotNo(req), cleanDate(req.body?.date), needText(req.body?.reason, 'Write a reason. Members will see it.'));
    res.json({ success: true });
});

router.post('/:id/slots/:number/fee', async (req, res) => {
    await money.addFee(cleanId(req.params.id), req.user, {
        slotNumber: slotNo(req), amountKobo: toKobo(req.body?.amount), waive: req.body?.waive === true, reason: needText(req.body?.reason, 'Write a reason.'),
    });
    res.json({ success: true });
});

module.exports = router;

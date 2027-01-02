const router = require('express').Router();
const Slot = require('../models/slot');
const Payment = require('../models/payment');
const Receipt = require('../models/receipt');
const Notification = require('../models/notification');
const Ledger = require('../models/ledger');
const { auth, isAdmin } = require('../middlewave/auth');
const rateLimit = require('../middlewave/rateLimit');
const { upload, saveReceipt } = require('../utils/receiptUpload');
const { loadGroup, groupInfo } = require('../utils/groupView');
const { rankFor } = require('../utils/rank');
const { checkSplit } = require('../utils/money');
const { openGroups, askToJoin } = require('../utils/joining');
const { profileOf, setIcon } = require('../utils/profile');
const { tellAdmins } = require('../utils/tell');
const { sameReceipt } = require('../utils/duplicates');
const JoinRequest = require('../models/joinRequest');
const { Problem, toKobo, cleanId, naira } = require('../utils/helpers');

router.use(auth);

async function memberView(groupId, user, rank) {
    const view = await loadGroup(groupId);
    const mine = view.rows.filter((r) => String(r.slot.user?._id) === String(user._id));
    if (!mine.length) throw new Problem('Ajor not found.', 404);
    const payee = view.rows[view.group.currentRound - 1];
    return {
        ...groupInfo(view),
        payee: payee && { number: payee.number, name: payee.name, date: payee.date },
        mySlots: mine.map((r) => ({ id: r.slot._id, number: r.number, date: r.date, cashedOut: !!r.slot.cashedOutAt, sentKobo: r.entries.filter((e) => e.type === 'payout' || e.type === 'payout_undone').reduce((s, e) => s - e.amountKobo, 0), ...r.standing })),
        // Others' debts stay private: only paid, part paid or not yet
        slots: view.rows.map((r) => ({ number: r.number, name: r.name, date: r.date, cashedOut: !!r.slot.cashedOutAt, status: r.standing.status, mine: mine.includes(r) })),
        rank, // the same for every ajor. Apps opened before the one leaderboard look for it here
    };
}

router.get('/home', async (req, res) => {
    const ids = await Slot.distinct('group', { user: req.user._id });
    const rank = await rankFor(req.user);
    const groups = await Promise.all(ids.map((id) => memberView(id, req.user, rank)));
    const order = { active: 0, filling: 1, completed: 2 };
    groups.sort((a, b) => order[a.status] - order[b.status] || a.name.localeCompare(b.name));
    const unread = await Notification.countDocuments({ user: req.user._id, readAt: null });
    const latest = await Notification.findOne({ user: req.user._id, readAt: null }).sort('-createdAt').lean();
    res.json({
        success: true, groups, rank, unread, latest: latest && { id: latest._id, text: latest.text },
        account: { bank: process.env.PAY_BANK || '', name: process.env.PAY_ACCOUNT_NAME || '', number: process.env.PAY_ACCOUNT_NUMBER || '' },
    });
});

router.get('/profile', async (req, res) => res.json({ success: true, ...(await profileOf(req.user)) }));

router.put('/icon', async (req, res) => {
    await setIcon(req.user, String(req.body?.icon || ''));
    res.json({ success: true });
});

router.get('/history', async (req, res) => {
    const payments = await Payment.find({ user: req.user._id }).sort('-createdAt').limit(100).populate('group', 'name').lean();
    const other = await Ledger.find({ user: req.user._id, type: { $in: ['payout', 'fee', 'fee_waived', 'deduction', 'payout_undone', 'deduction_undone'] } }).sort('-createdAt').limit(100).populate('group', 'name').lean();
    res.json({
        success: true,
        items: [
            ...payments.map((p) => ({ id: p._id, kind: 'payment', amountKobo: p.amountKobo, status: p.status, reason: p.reason, at: p.transferredAt, group: p.group?.name })),
            ...other.map((e) => ({ id: e._id, kind: e.type, amountKobo: Math.abs(e.amountKobo), at: e.createdAt, group: e.group?.name })),
        ].sort((a, b) => new Date(b.at) - new Date(a.at)),
    });
});

router.post('/payments', rateLimit({ max: 100, windowMinutes: 15 }), upload, async (req, res) => {
    const view = await loadGroup(cleanId(req.body?.group));
    const amountKobo = toKobo(req.body.amount);
    let parts;
    try { parts = JSON.parse(req.body.split); } catch { throw new Problem('Choose the slot this payment is for.'); }
    if (!Array.isArray(parts)) throw new Problem('Choose the slot this payment is for.');
    const split = parts.map((p) => ({ slot: cleanId(p?.slot), amountKobo: toKobo(p?.amount) }));
    checkSplit(view.rows, req.user._id, split, amountKobo);

    const transferredAt = new Date(req.body.transferredAt);
    if (Number.isNaN(+transferredAt) || transferredAt > Date.now() + 5 * 60000) throw new Problem('Check the date and time of the transfer.');
    const reference = String(req.body.reference || '').trim().slice(0, 80) || undefined;
    const receipt = await saveReceipt(req.file, req.user._id);
    try {
        if ((await sameReceipt(receipt)).some((p) => String(p.group) === String(view.group._id))) {
            throw new Problem('This receipt has already been sent. Check your history.', 409);
        }
        await Payment.create({ group: view.group._id, user: req.user._id, amountKobo, split, transferredAt, reference, receipt: receipt._id });
    } catch (err) {
        await Receipt.deleteOne({ _id: receipt._id });
        throw err;
    }
    await tellAdmins(`${req.user.name} sent a ${naira(amountKobo)} receipt for ${view.group.name}. Check the bank, then confirm it.`, req.user);
    res.status(201).json({ success: true });
});

router.get('/join', async (req, res) => {
    const waiting = await JoinRequest.find({ phone: req.user.phone, status: 'waiting' }).populate('group', 'name').lean();
    res.json({
        success: true, groups: await openGroups(req.user),
        waiting: waiting.map((r) => ({ id: r._id, group: r.group?.name, groupId: r.group?._id, slotNumber: r.slotNumber })),
    });
});

router.post('/join', async (req, res) => {
    await askToJoin({ groupId: cleanId(req.body?.group), slotNumber: Number(req.body?.slotNumber), name: req.user.name, phone: req.user.phone, user: req.user });
    res.status(201).json({ success: true });
});

router.get('/receipts/:id', async (req, res) => {
    const receipt = await Receipt.findById(cleanId(req.params.id));
    if (!receipt || (!isAdmin(req.user) && String(receipt.user) !== String(req.user._id))) throw new Problem('Receipt not found.', 404);
    res.set({ 'Content-Type': receipt.mime, 'Cache-Control': 'private, no-store' }).send(receipt.data);
});

router.get('/notifications', async (req, res) => {
    const items = await Notification.find({ user: req.user._id }).sort('-createdAt').limit(50).lean();
    await Notification.updateMany({ user: req.user._id, readAt: null }, { readAt: new Date() });
    res.json({ success: true, items: items.map((n) => ({ id: n._id, text: n.text, at: n.createdAt, isNew: !n.readAt })) });
});

module.exports = router;

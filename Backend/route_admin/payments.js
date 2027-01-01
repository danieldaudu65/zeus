const router = require('express').Router();
const Payment = require('../models/payment');
const Group = require('../models/group');
const money = require('../utils/money');
const { loadGroup, groupInfo } = require('../utils/groupView');
const { waitingRequests } = require('../utils/joining');
const { sameReceipt, lookAlikes } = require('../utils/duplicates');
const { Problem, cleanId, needText, toKobo } = require('../utils/helpers');

function transferTime(value) {
    const at = new Date(value);
    if (Number.isNaN(+at) || at > Date.now() + 5 * 60000) throw new Problem('Check the date and time of the transfer.');
    return at;
}

// Something an admin should look at before confirming, or null
async function warningFor(p) {
    if ((await sameReceipt(p.receipt, p._id)).length) return 'This same receipt was also sent for another payment.';
    const alike = await lookAlikes({ _id: p._id, group: p.group?._id, user: p.user?._id, amountKobo: p.amountKobo, transferredAt: p.transferredAt });
    return alike.length ? 'There is another payment of the same amount on the same day.' : null;
}

// Everything that needs attention now
router.get('/today', async (req, res) => {
    const waiting = await Payment.find({ status: 'submitted' }).sort('createdAt').populate('user', 'name').populate('group', 'name').populate('receipt', 'hash').lean();
    const warnings = await Promise.all(waiting.map(warningFor));
    const active = await Group.find({ status: 'active' }).select('_id');
    const views = await Promise.all(active.map((g) => loadGroup(g._id)));
    res.json({
        success: true,
        requests: await waitingRequests(),
        waiting: waiting.map((p, i) => ({ id: p._id, name: p.user?.name, group: p.group?.name, amountKobo: p.amountKobo, at: p.transferredAt, sentAt: p.createdAt, reference: p.reference, receipt: p.receipt?._id, warning: warnings[i] })),
        groups: views.map((v) => ({
            ...groupInfo(v),
            cashOut: money.cashOutCheck(v),
            behind: v.rows.filter((r) => r.standing.owed > 0).map((r) => ({ number: r.number, name: r.name, owedKobo: r.standing.owed, oldDebtKobo: r.standing.oldDebt, noApp: !!r.slot.user?.noApp })),
        })).sort((a, b) => a.cashOut.date.localeCompare(b.cashOut.date)),
    });
});

router.post('/:id/confirm', async (req, res) => {
    await money.confirmPayment(cleanId(req.params.id), req.user, {
        transferredAt: req.body?.transferredAt ? transferTime(req.body.transferredAt) : undefined,
        reference: String(req.body?.reference || '').trim().slice(0, 80) || undefined,
    });
    res.json({ success: true });
});

router.post('/:id/reject', async (req, res) => {
    await money.rejectPayment(cleanId(req.params.id), req.user, needText(req.body?.reason, 'Tell the member why.'));
    res.json({ success: true });
});

router.post('/:id/reverse', async (req, res) => {
    await money.reversePayment(cleanId(req.params.id), req.user, needText(req.body?.reason, 'Write a reason.'));
    res.json({ success: true });
});

// A payment that was sent on WhatsApp. The admin has already seen it in the bank.
router.post('/', async (req, res) => {
    const b = req.body || {};
    const view = await loadGroup(cleanId(b.group));
    const row = view.rows.find((r) => r.number === Number(b.slotNumber));
    if (!row?.slot.user) throw new Problem('Choose a slot with a member.');
    const amountKobo = toKobo(b.amount);
    const transferredAt = transferTime(b.transferredAt);
    // With two admins it is easy to add the same payment twice, so ask first
    if (b.sure !== true && (await lookAlikes({ group: view.group._id, user: row.slot.user._id, amountKobo, transferredAt })).length) {
        throw new Problem(`${row.name} already has a payment of this amount on that day. Add it again only if they really paid twice.`, 428);
    }
    const payment = await Payment.create({
        group: view.group._id, user: row.slot.user._id, amountKobo, split: [{ slot: row.slot._id, amountKobo }],
        transferredAt, reference: String(b.reference || '').trim().slice(0, 80) || undefined,
    });
    await money.confirmPayment(payment._id, req.user);
    res.status(201).json({ success: true });
});

module.exports = router;

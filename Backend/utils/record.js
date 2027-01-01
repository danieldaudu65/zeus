const Ledger = require('../models/ledger');
const Group = require('../models/group');
const Setting = require('../models/setting');

/*
 * The public track record: real cash-outs recorded in the app, plus finished
 * ajors from before the app, which the super admin types in and vouches for.
 */
const NONE = { paidOutKobo: 0, cashOuts: 0, ajors: 0 };

async function pastRecord() {
    const saved = await Setting.findOne({ key: 'past_record' }).lean();
    return saved ? saved.value : null;
}

async function trackRecord() {
    const [sums] = await Ledger.aggregate([{ $match: { type: { $in: ['payout', 'payout_undone'] } } }, { $group: { _id: null, kobo: { $sum: '$amountKobo' }, count: { $sum: { $cond: [{ $eq: ['$type', 'payout'] }, 1, -1] } } } }]);
    const finished = await Group.countDocuments({ status: 'completed' });
    const past = (await pastRecord()) || NONE;
    return {
        paidOutKobo: past.paidOutKobo - (sums?.kobo || 0), // payouts are stored as negative amounts
        cashOuts: past.cashOuts + (sums?.count || 0),
        ajors: past.ajors + finished,
    };
}

module.exports = { trackRecord, pastRecord };

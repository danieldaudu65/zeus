const Payment = require('../models/payment');
const Receipt = require('../models/receipt');
const { lagosToday } = require('./ajor');

const COUNTS = { $in: ['submitted', 'confirmed'] }; // rejected and reversed payments don't count

// Other payments that used exactly the same receipt file
async function sameReceipt(receipt, exceptPayment = null) {
    if (!receipt?.hash) return [];
    const copies = await Receipt.find({ hash: receipt.hash }).distinct('_id');
    return Payment.find({ receipt: { $in: copies }, status: COUNTS, _id: { $ne: exceptPayment } }).lean();
}

// Same person, ajor, amount and day. It can be a real second payment, so this is only a warning.
async function lookAlikes({ _id = null, group, user, amountKobo, transferredAt }) {
    const day = lagosToday(new Date(transferredAt));
    const from = new Date(`${day}T00:00:00+01:00`);
    const to = new Date(+from + 24 * 60 * 60 * 1000);
    return Payment.find({ _id: { $ne: _id }, group, user, amountKobo, status: COUNTS, transferredAt: { $gte: from, $lt: to } }).lean();
}

module.exports = { sameReceipt, lookAlikes };

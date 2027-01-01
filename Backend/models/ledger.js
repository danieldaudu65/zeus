const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema.Types;

/*
 * The official money record. Entries are only ever added.
 * A mistake is fixed with a reversal entry, never an edit.
 */
const ledgerSchema = new mongoose.Schema({
    group: { type: ObjectId, ref: 'Group', required: true },
    slot: { type: ObjectId, ref: 'Slot', required: true },
    user: { type: ObjectId, ref: 'User', required: true },
    round: { type: Number, required: true },
    type: { type: String, enum: ['due', 'payment', 'fee', 'fee_waived', 'deduction', 'payout', 'reversal', 'payout_undone', 'deduction_undone'], required: true },
    amountKobo: { type: Number, required: true, validate: Number.isInteger },
    payment: { type: ObjectId, ref: 'Payment' },
    undoes: { type: ObjectId, ref: 'Ledger' }, // the entry this one cancels
    take: { type: Number }, // only set when a cash-out is recorded again after being undone
    note: { type: String, maxlength: 200 },
    by: { type: ObjectId, ref: 'User' },
}, { timestamps: { createdAt: true, updatedAt: false } });

ledgerSchema.index({ group: 1, slot: 1 });
for (const op of ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'deleteOne', 'deleteMany', 'findOneAndDelete']) {
    ledgerSchema.pre(op, () => { throw new Error('Ledger entries cannot be changed or deleted'); });
}
// Money can never be asked for, or paid out, twice for the same round, unless the first was undone
ledgerSchema.index({ slot: 1, round: 1, type: 1, take: 1 }, { unique: true, partialFilterExpression: { type: { $in: ['due', 'payout'] } } });

module.exports = mongoose.model('Ledger', ledgerSchema);

const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema.Types;

const paymentSchema = new mongoose.Schema({
    group: { type: ObjectId, ref: 'Group', required: true },
    user: { type: ObjectId, ref: 'User', required: true },
    amountKobo: { type: Number, required: true, min: 1 },
    // One transfer can cover two slots, so it is split here. Parts must add up to amountKobo.
    split: [{ _id: false, slot: { type: ObjectId, ref: 'Slot' }, amountKobo: Number }],
    transferredAt: { type: Date, required: true },
    reference: { type: String, trim: true },
    receipt: { type: ObjectId, ref: 'Receipt' },
    status: { type: String, enum: ['submitted', 'confirmed', 'rejected', 'reversed'], default: 'submitted' },
    reason: { type: String, maxlength: 200 },
    handledBy: { type: ObjectId, ref: 'User' },
    handledAt: { type: Date },
}, { timestamps: true });

// The same bank reference can't be used twice. It is removed when a payment is rejected or reversed.
paymentSchema.index({ reference: 1 }, { unique: true, partialFilterExpression: { reference: { $type: 'string' } } });
paymentSchema.index({ status: 1, createdAt: 1 });

module.exports = mongoose.model('Payment', paymentSchema);

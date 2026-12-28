const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema.Types;

const joinRequestSchema = new mongoose.Schema({
    group: { type: ObjectId, ref: 'Group', required: true },
    slotNumber: { type: Number, required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    phone: { type: String, required: true }, // 234XXXXXXXXXX
    fromApp: { type: Boolean, default: false }, // true when a signed-in member asked
    status: { type: String, enum: ['waiting', 'approved', 'rejected'], default: 'waiting' },
    handledBy: { type: ObjectId, ref: 'User' },
    handledAt: { type: Date },
}, { timestamps: true });

// One waiting request per person per ajor
joinRequestSchema.index({ group: 1, phone: 1 }, { unique: true, partialFilterExpression: { status: 'waiting' } });

module.exports = mongoose.model('JoinRequest', joinRequestSchema);

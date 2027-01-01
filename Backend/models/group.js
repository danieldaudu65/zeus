const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 80 },
    frequency: { type: String, enum: ['daily', 'weekly', 'monthly'], required: true },
    contributionKobo: { type: Number, required: true, min: 1 },
    paymentsPerRound: { type: Number, required: true, min: 1 }, // 10 for "every 10 days", 1 for weekly or monthly
    slotsCount: { type: Number, required: true, min: 2, max: 50 },
    payoutKobo: { type: Number, required: true, min: 1 },
    startDate: { type: String, required: true },
    status: { type: String, enum: ['filling', 'active', 'completed'], default: 'filling' },
    currentRound: { type: Number, default: 0 },
    announcedAt: { type: Date }, // when everyone was last told about this ajor
    rev: { type: Number, default: 0 }, // raised by every money action so two at once can't clash
}, { timestamps: true });

module.exports = mongoose.model('Group', groupSchema);

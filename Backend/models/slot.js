const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema.Types;

const slotSchema = new mongoose.Schema({
    group: { type: ObjectId, ref: 'Group', required: true },
    number: { type: Number, required: true },
    user: { type: ObjectId, ref: 'User', default: null },
    fromRound: { type: Number, default: 1 }, // first round the current holder is responsible for
    originalDate: { type: String, required: true },
    date: { type: String, required: true },
    cashedOutAt: { type: Date },
    reminded: { type: String }, // the last reminder sent: round, date and stage
    pastHolders: [{ _id: false, user: { type: ObjectId, ref: 'User' }, fromRound: Number, toRound: Number, paidKobo: Number, leftAt: Date }],
}, { timestamps: true });

slotSchema.index({ group: 1, number: 1 }, { unique: true });
slotSchema.index({ user: 1 });

module.exports = mongoose.model('Slot', slotSchema);

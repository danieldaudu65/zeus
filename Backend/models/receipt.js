const mongoose = require('mongoose');

// Kept in the database, not a public folder, so only the member and admins can open it.
const receiptSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    mime: { type: String, required: true },
    data: { type: Buffer, required: true },
}, { timestamps: true });

module.exports = mongoose.model('Receipt', receiptSchema);

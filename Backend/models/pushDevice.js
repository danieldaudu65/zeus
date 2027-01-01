const mongoose = require('mongoose');

// A phone or laptop that said yes to notifications. No user means it isn't signed in,
// so it only hears about new ajors.
const pushDeviceSchema = new mongoose.Schema({
    endpoint: { type: String, required: true, unique: true, maxlength: 1000 },
    keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
}, { timestamps: true });

module.exports = mongoose.model('PushDevice', pushDeviceSchema);

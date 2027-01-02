const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 60 },
    phone: { type: String, required: true, unique: true }, // 234XXXXXXXXXX
    role: { type: String, enum: ['member', 'admin', 'super_admin'], default: 'member' },
    active: { type: Boolean, default: true },
    noApp: { type: Boolean, default: false }, // admins add this person's payments. Cleared when they set a PIN

    icon: { type: String, maxlength: 20 }, // the profile picture they chose, by name

    // PIN is empty until the member opens the app with their one-time setup code
    pinHash: { type: String, select: false },
    setupCodeHash: { type: String, select: false },
    setupCodeExpires: { type: Date, select: false },
    failedLogins: { type: Number, default: 0 },
    lockedUntil: { type: Date },
    tokenVersion: { type: Number, default: 0 }, // raised when a PIN is reset, to end old logins

    // Only the fact of verification is stored. No NIN, ID or address in version 1.
    verifiedAt: { type: Date },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

// Throw this anywhere in a route to send a clear message to the user
class Problem extends Error {
    constructor(message, status = 400) { super(message); this.status = status; }
}

// 0803..., +234803... and 234803... all become 234803...
function cleanPhone(input) {
    const digits = String(input || '').replace(/\D/g, '');
    const phone = digits.startsWith('0') && digits.length === 11 ? `234${digits.slice(1)}` : digits;
    if (!/^234\d{10}$/.test(phone)) throw new Problem('Enter a valid Nigerian phone number.');
    return phone;
}

function toKobo(naira, label = 'Amount') {
    const n = Number(naira);
    const kobo = Math.round(n * 100);
    if (!Number.isFinite(n) || kobo < 1 || kobo > 1e11 || Math.abs(n * 100 - kobo) > 1e-6) throw new Problem(`${label} is not valid.`);
    return kobo;
}

const naira = (kobo) => `₦${(kobo / 100).toLocaleString('en-NG')}`;

function cleanDate(input) {
    const d = String(input || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || new Date(`${d}T00:00:00Z`).toString() === 'Invalid Date'
        || new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) !== d) throw new Problem('Enter a valid date.');
    return d;
}

function cleanId(id) {
    if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) throw new Problem('Not found.', 404);
    return id;
}

function needText(value, message) {
    const text = typeof value === 'string' ? value.trim() : '';
    if (!text) throw new Problem(message);
    return text.slice(0, 200);
}

async function newSetupCode() {
    const code = String(crypto.randomInt(0, 1e8)).padStart(8, '0');
    return { code, setupCodeHash: await bcrypt.hash(code, 10), setupCodeExpires: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) };
}

const live = () => process.env.NODE_ENV === 'production';
// The website passes calls on to this server, so the cookie always belongs to the website's own address
const cookieOptions = () => ({ httpOnly: true, secure: live(), sameSite: 'lax' });

function setAuthCookie(res, user) {
    const token = jwt.sign({ id: user._id, v: user.tokenVersion }, process.env.JWT_SECRET, { expiresIn: '30d' });
    res.cookie('token', token, { ...cookieOptions(), maxAge: 30 * 24 * 60 * 60 * 1000 });
}

const publicUser = (u) => ({ id: u._id, name: u.name, phone: u.phone, role: u.role, verified: !!u.verifiedAt, icon: u.icon || '' });

module.exports = { Problem, cleanPhone, toKobo, naira, cleanDate, cleanId, needText, newSetupCode, setAuthCookie, cookieOptions, publicUser };

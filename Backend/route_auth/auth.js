const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('../models/user');
const { auth } = require('../middlewave/auth');
const rateLimit = require('../middlewave/rateLimit');
const { tellAdmins } = require('../utils/tell');
const { Problem, cleanPhone, setAuthCookie, cookieOptions, publicUser } = require('../utils/helpers');

const FIVE_WRONG = 5;
const LOCK_MINUTES = 15;
// Many phones share one address on mobile networks, so this is generous. Each account has its own lock.
const limit = rateLimit({ max: 100, windowMinutes: 15 });
const spareHash = bcrypt.hashSync('no such person', 10); // keeps timing the same when a phone is unknown

// Compares a secret and locks the account for a while after five wrong tries
async function checkSecret(user, secret, hash) {
    if (user?.lockedUntil > new Date()) throw new Problem('Too many wrong tries. Wait 15 minutes, then try again.', 429);
    const ok = await bcrypt.compare(String(secret || ''), hash || spareHash);
    if (user && hash && !ok) {
        const after = await User.findByIdAndUpdate(user._id, { $inc: { failedLogins: 1 } }, { returnDocument: 'after' });
        if (after.failedLogins >= FIVE_WRONG) {
            await User.updateOne({ _id: user._id }, { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60000) });
        }
    }
    return ok && !!hash;
}

router.post('/login', limit, async (req, res) => {
    const user = await User.findOne({ phone: cleanPhone(req.body?.phone), active: true }).select('+pinHash');
    if (!(await checkSecret(user, req.body?.pin, user?.pinHash))) throw new Problem('Wrong phone number or PIN.', 401);
    await User.updateOne({ _id: user._id }, { failedLogins: 0, $unset: { lockedUntil: 1 } });
    setAuthCookie(res, user);
    res.json({ success: true, user: publicUser(user) });
});

// First visit, or a forgotten PIN: phone + the one-time code an admin sent + a new PIN
router.post('/setup', limit, async (req, res) => {
    const pin = String(req.body?.pin || '');
    if (!/^\d{6}$/.test(pin)) throw new Problem('Choose a 6-digit PIN.');
    if (/^(\d)\1+$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin)) throw new Problem('That PIN is too easy to guess.');
    const user = await User.findOne({ phone: cleanPhone(req.body?.phone), active: true }).select('+setupCodeHash +setupCodeExpires +pinHash');
    const hash = user?.setupCodeExpires > new Date() ? user.setupCodeHash : null;
    if (!(await checkSecret(user, req.body?.code, hash))) throw new Problem('Wrong or expired code. Ask an admin for a new one.', 401);
    const saved = await User.findOneAndUpdate(
        { _id: user._id, setupCodeHash: hash }, // works once only
        { $set: { pinHash: await bcrypt.hash(pin, 10), failedLogins: 0, noApp: false }, $unset: { setupCodeHash: 1, setupCodeExpires: 1, lockedUntil: 1 }, $inc: { tokenVersion: 1 } },
        { returnDocument: 'after' },
    );
    if (!saved) throw new Problem('This code has been used. Ask an admin for a new one.', 401);
    if (!user.pinHash) await tellAdmins(`${saved.name} has signed up.`, saved); // not for a forgotten PIN
    setAuthCookie(res, saved);
    res.json({ success: true, user: publicUser(saved) });
});

router.post('/logout', (req, res) => {
    res.clearCookie('token', cookieOptions());
    res.json({ success: true });
});

router.get('/me', auth, (req, res) => res.json({ success: true, user: publicUser(req.user) }));

module.exports = router;

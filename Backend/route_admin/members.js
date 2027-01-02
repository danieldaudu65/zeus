const router = require('express').Router();
const { leaderboard } = require('../utils/rank');
const User = require('../models/user');
const PushDevice = require('../models/pushDevice');
const Audit = require('../models/audit');
const Slot = require('../models/slot');
const Payment = require('../models/payment');
const JoinRequest = require('../models/joinRequest');
const { transact } = require('../utils/push');
const { tell } = require('../utils/tell');
const { Problem, cleanPhone, cleanId, needText, newSetupCode, publicUser } = require('../utils/helpers');

const log = (req, action, user, details) => Audit.create({ by: req.user._id, action, details: { user: user._id, ...details } });

async function findMember(req) {
    const user = await User.findById(cleanId(req.params.id));
    if (!user) throw new Problem('Member not found.', 404);
    if (user.role !== 'member' && req.user.role !== 'super_admin') throw new Problem('Only a super admin can change an admin.', 403);
    return user;
}

router.get('/', async (req, res) => {
    const users = await User.find({ active: true }).select('+pinHash').sort('name');
    const withAlerts = new Set((await PushDevice.distinct('user')).map(String));
    res.json({ success: true, members: users.map((u) => ({ ...publicUser(u), joined: !!u.pinHash, noApp: u.noApp, alerts: withAlerts.has(String(u._id)) })) });
});

// The whole leaderboard. Admins are on it but can't win a gift
router.get('/rank', async (req, res) => {
    res.json({ success: true, board: (await leaderboard()).map(({ id, name, icon, canWin, points, streak, rounds, place }) => ({ id, name, icon, canWin, points, streak, rounds, place })) });
});

// Returns a one-time setup code for the admin to send on WhatsApp.
// Someone who won't use the app gets no code, and admins add their payments.
router.post('/', async (req, res) => {
    const role = req.body?.role === 'admin' ? 'admin' : 'member';
    if (role === 'admin' && req.user.role !== 'super_admin') throw new Problem('Only a super admin can add an admin.', 403);
    const noApp = role === 'member' && req.body?.app === 'no';
    const { code, ...secret } = noApp ? { code: null } : await newSetupCode();
    const phone = cleanPhone(req.body?.phone);
    const name = needText(req.body?.name, 'Enter a name.').slice(0, 60);
    const old = await User.findOne({ phone });
    if (old?.active) throw new Problem('That phone number is already added.', 409);
    // Someone who was removed comes back to the same account, so their history stays together
    const user = old
        ? await User.findOneAndUpdate({ _id: old._id, active: false }, { $set: { name, role, noApp, active: true, failedLogins: 0, ...secret }, $unset: { verifiedAt: 1, verifiedBy: 1, lockedUntil: 1 } }, { returnDocument: 'after' })
        : await User.create({ name, phone, role, noApp, ...secret });
    if (!user) throw new Problem('That phone number is already added.', 409);
    await log(req, old ? 'member.return' : 'member.add', user, { role, noApp });
    res.status(201).json({ success: true, member: publicUser(user), code });
});

router.post('/:id/code', async (req, res) => {
    const user = await findMember(req);
    const { code, ...secret } = await newSetupCode();
    await User.updateOne({ _id: user._id }, { ...secret, failedLogins: 0, $unset: { lockedUntil: 1 } });
    await log(req, 'member.new_code', user);
    // Their slots go in the message, so they know which ajor they will see
    const slots = (await Slot.find({ user: user._id }).sort('number').populate('group', 'name status').lean())
        .filter((s) => s.group && s.group.status !== 'completed').map((s) => `slot ${s.number} in ${s.group.name}`);
    res.json({ success: true, code, slots });
});

router.post('/:id/verify', async (req, res) => {
    const user = await findMember(req);
    const verified = req.body?.verified !== false;
    await User.updateOne({ _id: user._id }, verified ? { verifiedAt: new Date(), verifiedBy: req.user._id } : { $unset: { verifiedAt: 1, verifiedBy: 1 } });
    await log(req, verified ? 'member.verify' : 'member.unverify', user);
    if (verified !== !!user.verifiedAt) await tell([user], verified ? 'You are verified. You can cash out when it is your turn.' : 'Your verification was removed. Please talk to an admin before your cash-out.');
    res.json({ success: true });
});

// Closes an account. Past payments and ajors stay on record.
router.post('/:id/remove', async (req, res) => {
    const user = await findMember(req);
    if (String(user._id) === String(req.user._id)) throw new Problem('You cannot remove yourself.');
    if (user.role === 'super_admin') throw new Problem('A super admin cannot be removed here.', 403);
    await transact(async (session) => {
        const slots = await Slot.find({ user: user._id }).populate('group', 'name status').session(session);
        const held = slots.filter((s) => s.group && s.group.status !== 'completed').map((s) => `slot ${s.number} in ${s.group.name}`);
        if (held.length) throw new Problem(`${user.name} still has ${held.join(', ')}. Give it to someone else, or wait until that ajor ends.`, 409);
        if (await Payment.exists({ user: user._id, status: 'submitted' }).session(session)) throw new Problem('Confirm or reject their waiting payment first.', 409);
        // The raised version signs them out everywhere
        await User.updateOne({ _id: user._id }, { $set: { active: false }, $unset: { pinHash: 1, setupCodeHash: 1, setupCodeExpires: 1 }, $inc: { tokenVersion: 1 } }, { session });
        await PushDevice.deleteMany({ user: user._id }, { session });
        await JoinRequest.updateMany({ phone: user.phone, status: 'waiting' }, { status: 'rejected', handledBy: req.user._id, handledAt: new Date() }, { session });
        await Audit.create([{ by: req.user._id, action: 'member.remove', details: { user: user._id } }], { session });
    });
    res.json({ success: true });
});

module.exports = router;

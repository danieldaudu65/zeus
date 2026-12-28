const router = require('express').Router();
const User = require('../models/user');
const Audit = require('../models/audit');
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
    res.json({ success: true, members: users.map((u) => ({ ...publicUser(u), joined: !!u.pinHash })) });
});

// Returns a one-time setup code for the admin to send on WhatsApp
router.post('/', async (req, res) => {
    const role = req.body?.role === 'admin' ? 'admin' : 'member';
    if (role === 'admin' && req.user.role !== 'super_admin') throw new Problem('Only a super admin can add an admin.', 403);
    const { code, ...secret } = await newSetupCode();
    const phone = cleanPhone(req.body?.phone);
    if (await User.exists({ phone })) throw new Problem('That phone number is already added.', 409);
    const user = await User.create({ name: needText(req.body?.name, 'Enter a name.').slice(0, 60), phone, role, ...secret });
    await log(req, 'member.add', user, { role });
    res.status(201).json({ success: true, member: publicUser(user), code });
});

router.post('/:id/code', async (req, res) => {
    const user = await findMember(req);
    const { code, ...secret } = await newSetupCode();
    await User.updateOne({ _id: user._id }, { ...secret, failedLogins: 0, $unset: { lockedUntil: 1 } });
    await log(req, 'member.new_code', user);
    res.json({ success: true, code });
});

router.post('/:id/verify', async (req, res) => {
    const user = await findMember(req);
    const verified = req.body?.verified !== false;
    await User.updateOne({ _id: user._id }, verified ? { verifiedAt: new Date(), verifiedBy: req.user._id } : { $unset: { verifiedAt: 1, verifiedBy: 1 } });
    await log(req, verified ? 'member.verify' : 'member.unverify', user);
    res.json({ success: true });
});

module.exports = router;

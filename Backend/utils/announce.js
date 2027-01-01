const Group = require('../models/group');
const Slot = require('../models/slot');
const User = require('../models/user');
const Notification = require('../models/notification');
const PushDevice = require('../models/pushDevice');
const Audit = require('../models/audit');
const { sendToDevices } = require('./push');
const { Problem, naira } = require('./helpers');

const HOURS_BETWEEN = 12;
const UNIT = { daily: 'day', weekly: 'week', monthly: 'month' };

// Tells everyone about an ajor that still has room: an alert for every member, and a
// notification on every phone that allowed them, signed in or not.
async function announce(groupId, admin) {
    const before = new Date(Date.now() - HOURS_BETWEEN * 60 * 60 * 1000);
    const group = await Group.findById(groupId);
    if (!group) throw new Problem('Ajor not found.', 404);
    if (group.status !== 'filling') throw new Problem('This ajor has already started.', 409);
    const open = await Slot.countDocuments({ group: group._id, user: null });
    if (!open) throw new Problem('Every slot is already taken.', 409);
    // Claimed in one step, so two admins pressing at once send it once
    const claimed = await Group.updateOne({ _id: group._id, $or: [{ announcedAt: null }, { announcedAt: { $lt: before } }] }, { announcedAt: new Date() });
    if (!claimed.modifiedCount) throw new Problem(`Everyone was told less than ${HOURS_BETWEEN} hours ago. Wait a little before sending it again.`, 409);

    const n = group.paymentsPerRound;
    const every = n === 1 ? `every ${UNIT[group.frequency]}` : `every ${n} ${UNIT[group.frequency]}s`;
    const text = `New ajor: pay ${naira(group.contributionKobo)} ${group.frequency}, one member collects ${naira(group.payoutKobo)} ${every}. ${open} ${open === 1 ? 'slot is' : 'slots are'} open.`;

    const users = await User.find({ active: true }).select('_id').lean();
    await Notification.insertMany(users.map((u) => ({ user: u._id, text })));
    await Audit.create({ by: admin._id, action: 'group.announce', group: group._id });
    const active = new Set(users.map((u) => String(u._id)));
    const devices = (await PushDevice.find().lean()).filter((d) => !d.user || active.has(String(d.user)));
    try {
        return await sendToDevices(devices.map((device) => ({ device, message: { title: 'A new ajor is open', body: text, url: device.user ? '/app?tab=join' : '/join' } })));
    } catch (err) {
        console.error('Notifications failed:', err.message);
        return 0;
    }
}

module.exports = { announce };

const User = require('../models/user');
const Notification = require('../models/notification');
const { pushTo } = require('./push');

/*
 * For news that is not part of a money change: an alert in the app and a notification on the phone.
 * Call it after saving. It never throws, so a failed notification can't undo or hide what was saved.
 */
async function tell(users, text, { title, url } = {}) {
    try {
        const ids = [...new Set(users.filter(Boolean).map((u) => String(u._id || u)))];
        if (!ids.length) return 0;
        await Notification.insertMany(ids.map((user) => ({ user, text })));
        return await pushTo(ids.map((user) => ({ user, text, title, url })));
    } catch (err) {
        console.error('Could not tell people:', err.message);
        return 0;
    }
}

// Something an admin needs to act on. The admin who did it is left out.
async function tellAdmins(text, except) {
    const admins = await User.find({ role: { $in: ['admin', 'super_admin'] }, active: true }).select('_id').lean().catch(() => []);
    return tell(admins.filter((a) => String(a._id) !== String(except?._id)), text, { title: 'Zeus Admin', url: '/admin' });
}

module.exports = { tell, tellAdmins };

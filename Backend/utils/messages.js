const Group = require('../models/group');
const User = require('../models/user');
const Payment = require('../models/payment');
const PushDevice = require('../models/pushDevice');
const Audit = require('../models/audit');
const Setting = require('../models/setting');
const { loadGroup } = require('./groupView');
const { tell } = require('./tell');
const { Problem, needText } = require('./helpers');

// Messages an admin writes. They go only to people who have signed up, because nobody else can read them.
const MAX = 300;
const AGAIN_MINUTES = 10;

const holders = (view, only = () => true) => view.rows.filter((r) => r.slot.user && only(r)).map((r) => String(r.slot.user._id));

// Everyone who can be chosen, with who is in each choice
async function choices() {
    const users = await User.find({ active: true, pinHash: { $exists: true, $ne: null } }).select('name').sort('name').lean();
    const phones = new Set((await PushDevice.distinct('user')).map(String));
    const groups = await Group.find({ status: { $ne: 'completed' } }).sort('contributionKobo createdAt').select('_id').lean();
    const views = await Promise.all(groups.map((g) => loadGroup(g._id)));
    // A receipt that is waiting for an admin is not a debt to chase
    const waiting = new Set((await Payment.find({ status: 'submitted' }).select('user group').lean()).map((p) => `${p.user} ${p.group}`));
    const owing = views.filter((v) => v.group.status === 'active')
        .flatMap((v) => holders(v, (r) => r.standing.owed > 0).filter((id) => !waiting.has(`${id} ${v.group._id}`)));
    const joined = new Set(users.map((u) => String(u._id)));
    const list = [
        { to: 'all', label: 'Everyone', ids: [...joined] },
        { to: 'owing', label: 'People who still have to pay', ids: owing },
        ...views.map((v) => ({ to: `ajor:${v.group._id}`, label: v.group.name, start: `${v.group.name}: `, ids: holders(v) })),
        ...users.map((u) => ({ to: `member:${u._id}`, label: u.name, one: true, ids: [String(u._id)] })),
    ];
    return list.map((c) => {
        const all = [...new Set(c.ids)];
        const ids = all.filter((id) => joined.has(id));
        return { ...c, ids, people: ids.length, notJoined: all.length - ids.length, alertsOn: ids.filter((id) => phones.has(id)).length };
    });
}

async function messageScreen() {
    const [list, sent, timer] = await Promise.all([
        choices(),
        Audit.find({ action: 'message.send' }).sort('-createdAt').limit(20).populate('by', 'name').lean(),
        Setting.findOne({ key: 'reminders_ran' }).lean(),
    ]);
    return {
        choices: list.map(({ to, label, one, people, notJoined, alertsOn }) => ({ to, label, one: !!one, people, notJoined, alertsOn })),
        sent: sent.map((a) => ({ id: a._id, at: a.createdAt, by: a.by?.name, text: a.details.text, label: a.details.label, people: a.details.people })),
        remindersRan: timer?.value || null,
    };
}

async function sendMessage(admin, body = {}) {
    const words = needText(body.text, 'Write your message.');
    if (words.length > MAX) throw new Problem(`Keep the message under ${MAX} letters.`);
    const chosen = (await choices()).find((c) => c.to === String(body.to || ''));
    if (!chosen) throw new Problem('Choose who to send this to.');
    if (!chosen.people) throw new Problem(chosen.to === 'owing' ? 'Nobody who has signed up has anything to pay right now.' : 'Nobody here has signed up yet, so nobody can read it.', 409);
    const text = `${chosen.start || ''}${words}`;
    const since = new Date(Date.now() - AGAIN_MINUTES * 60000);
    if (await Audit.exists({ action: 'message.send', 'details.to': chosen.to, 'details.text': text, createdAt: { $gt: since } })) {
        throw new Problem('This same message was sent to them a few minutes ago.', 409);
    }
    await Audit.create({ by: admin._id, action: 'message.send', details: { to: chosen.to, label: chosen.label, text, people: chosen.people } });
    const phones = await tell(chosen.ids, text, { url: '/app?tab=alerts' });
    return { people: chosen.people, phones, alertsOn: chosen.alertsOn };
}

module.exports = { messageScreen, sendMessage };

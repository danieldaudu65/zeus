const mongoose = require('mongoose');
const webpush = require('web-push');
const PushDevice = require('../models/pushDevice');
const Setting = require('../models/setting');

/*
 * Notifications that show even when the app is closed.
 * The keys are made once and kept in the database, so there is nothing to set up.
 * Changing them would switch notifications off on every phone.
 */
const KEY = 'push_keys';
const CONTACT = 'https://zeusajor.name.ng'; // who the phone companies can contact
let keys = null;

async function pushKeys() {
    if (keys) return keys;
    let saved = await Setting.findOne({ key: KEY }).lean();
    if (!saved) {
        try {
            await Setting.create({ key: KEY, value: webpush.generateVAPIDKeys() });
        } catch (err) {
            if (err.code !== 11000) throw err; // another copy of the server made them first
        }
        saved = await Setting.findOne({ key: KEY }).lean();
    }
    keys = saved.value;
    return keys;
}

async function sendOne(device, body, vapidDetails) {
    try {
        await webpush.sendNotification({ endpoint: device.endpoint, keys: device.keys }, body, { vapidDetails, TTL: 24 * 60 * 60, urgency: 'high', timeout: 8000 });
        return true;
    } catch (err) {
        // 404 and 410 mean the app was removed or notifications were turned off
        if (err.statusCode === 404 || err.statusCode === 410) await PushDevice.deleteOne({ _id: device._id });
        else console.warn('A notification was not delivered:', err.statusCode || err.message);
        return false;
    }
}

async function sendToDevices(jobs) {
    const { publicKey, privateKey } = await pushKeys();
    const details = { subject: CONTACT, publicKey, privateKey };
    let sent = 0;
    for (let i = 0; i < jobs.length; i += 50) {
        const done = await Promise.all(jobs.slice(i, i + 50).map((j) => sendOne(j.device, JSON.stringify(j.message), details)));
        sent += done.filter(Boolean).length;
    }
    return sent;
}

// messages: [{ user, text, title, url }]. Never throws: a failed notification must not undo a saved payment.
async function pushTo(messages) {
    try {
        if (!messages.length) return 0;
        const devices = await PushDevice.find({ user: { $in: messages.map((m) => m.user) } }).lean();
        return await sendToDevices(messages.flatMap((m) => devices
            .filter((d) => String(d.user) === String(m.user))
            .map((device) => ({ device, message: { title: m.title || 'Zeus Ajor', body: m.text, url: m.url || '/app' } }))));
    } catch (err) {
        console.error('Notifications failed:', err.message);
        return 0;
    }
}

// A database transaction that sends its notifications only after everything is saved
async function transact(work) {
    let outbox = [];
    const result = await mongoose.connection.transaction(async (session) => {
        outbox = []; // the work can run again after a clash, so start clean
        session.outbox = outbox;
        return work(session);
    });
    await pushTo(outbox);
    return result;
}

module.exports = { pushKeys, pushTo, sendToDevices, transact };

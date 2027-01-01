const router = require('express').Router();
const PushDevice = require('../models/pushDevice');
const { whoIs } = require('../middlewave/auth');
const rateLimit = require('../middlewave/rateLimit');
const { pushKeys } = require('../utils/push');
const { Problem } = require('../utils/helpers');

// Only the phone and browser companies' own addresses, so this server can't be told to call anything else
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.apple\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

function cleanDevice(body) {
    const { endpoint, keys } = body || {};
    let url;
    try { url = new URL(endpoint); } catch { throw new Problem('This phone could not be added.'); }
    const good = (v, bytes) => typeof v === 'string' && /^[\w-]+=*$/.test(v) && Buffer.from(v, 'base64url').length === bytes;
    if (url.protocol !== 'https:' || url.port || endpoint.length > 1000 || !PUSH_HOSTS.some((h) => h.test(url.hostname))
        || !good(keys?.p256dh, 65) || !good(keys?.auth, 16)) throw new Problem('This phone could not be added.');
    return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}

router.get('/key', async (req, res) => res.json({ success: true, key: (await pushKeys()).publicKey }));

// Called when someone turns notifications on, signs in or signs out. The phone always
// belongs to whoever is signed in on it now, so private messages stop after signing out.
router.post('/', rateLimit({ max: 200, windowMinutes: 60 }), async (req, res) => {
    const device = cleanDevice(req.body);
    const user = await whoIs(req);
    await PushDevice.updateOne({ endpoint: device.endpoint }, { ...device, user: user?._id || null }, { upsert: true });
    res.json({ success: true });
});

module.exports = router;

const router = require('express').Router();
const rateLimit = require('../middlewave/rateLimit');
const { openGroups, askToJoin } = require('../utils/joining');
const { trackRecord } = require('../utils/record');
const { cleanId, cleanPhone, needText } = require('../utils/helpers');

// Open slots only. No member details leave this route.
router.get('/packages', async (req, res) => {
    res.json({ success: true, groups: await openGroups() });
});

// Totals only, kept for a minute so a busy website doesn't keep asking the database
let kept = { at: 0, record: null };
router.get('/record', async (req, res) => {
    if (Date.now() - kept.at > 60000) kept = { at: Date.now(), record: await trackRecord() };
    res.json({ success: true, record: kept.record });
});

router.post('/join', rateLimit({ max: 30, windowMinutes: 60 }), async (req, res) => {
    await askToJoin({
        groupId: cleanId(req.body?.group),
        slotNumber: Number(req.body?.slotNumber),
        name: needText(req.body?.name, 'Enter your name.').slice(0, 60),
        phone: cleanPhone(req.body?.phone),
    });
    res.status(201).json({ success: true });
});

module.exports = router;

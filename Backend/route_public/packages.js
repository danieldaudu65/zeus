const router = require('express').Router();
const rateLimit = require('../middlewave/rateLimit');
const { openGroups, askToJoin } = require('../utils/joining');
const { cleanId, cleanPhone, needText } = require('../utils/helpers');

// Open slots only. No member details leave this route.
router.get('/packages', async (req, res) => {
    res.json({ success: true, groups: await openGroups() });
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

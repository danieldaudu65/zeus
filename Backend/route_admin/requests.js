const router = require('express').Router();
const { approveJoin, rejectJoin } = require('../utils/joining');
const { Problem, cleanId } = require('../utils/helpers');

router.post('/:id/approve', async (req, res) => {
    const slotNumber = Number(req.body?.slotNumber);
    if (!Number.isInteger(slotNumber)) throw new Problem('Choose a slot.');
    res.json({ success: true, ...(await approveJoin(cleanId(req.params.id), req.user, slotNumber)) });
});

router.post('/:id/reject', async (req, res) => {
    await rejectJoin(cleanId(req.params.id), req.user);
    res.json({ success: true });
});

module.exports = router;

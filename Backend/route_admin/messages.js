const router = require('express').Router();
const { messageScreen, sendMessage } = require('../utils/messages');

router.get('/', async (req, res) => res.json({ success: true, ...(await messageScreen()) }));
router.post('/', async (req, res) => res.status(201).json({ success: true, ...(await sendMessage(req.user, req.body)) }));

module.exports = router;

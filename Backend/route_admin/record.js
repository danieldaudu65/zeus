const router = require('express').Router();
const Setting = require('../models/setting');
const Audit = require('../models/audit');
const { trackRecord, pastRecord } = require('../utils/record');
const { Problem } = require('../utils/helpers');

router.get('/', async (req, res) => res.json({ success: true, record: await trackRecord(), past: await pastRecord() }));

router.put('/', async (req, res) => {
    if (req.user.role !== 'super_admin') throw new Problem('Only a super admin can change the public record.', 403);
    const whole = (value, label, max) => {
        const n = Number(value);
        if (value === '' || value == null || !Number.isInteger(n) || n < 0 || n > max) throw new Problem(`${label} must be a whole number.`);
        return n;
    };
    const value = {
        paidOutKobo: whole(req.body?.paidOut, 'Total paid out', 1e10) * 100,
        cashOuts: whole(req.body?.cashOuts, 'Cash-outs', 1e5),
        ajors: whole(req.body?.ajors, 'Finished ajors', 1e4),
    };
    await Setting.findOneAndUpdate({ key: 'past_record' }, { value, by: req.user._id }, { upsert: true });
    await Audit.create({ by: req.user._id, action: 'record.past', details: value });
    res.json({ success: true, record: await trackRecord() });
});

module.exports = router;

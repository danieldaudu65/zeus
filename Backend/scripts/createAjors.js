/*
 * Creates the January 2027 ajors in one go:
 *   npm run create-ajors
 * Safe to run again: an ajor that is already there is left alone. Nobody is notified.
 * Names and slots are given out afterwards, in the admin screen.
 */
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const Group = require('../models/group');
const User = require('../models/user');
const { naira } = require('../utils/helpers');
const { cashOutDate, niceDate } = require('../utils/ajor');
const { readPlan, createGroup } = require('../utils/groupPlan');

// frequency, contribution, payout, payments in one round, slots, start date
const ajors = [
    ['daily', 550, 50000, 10, 10, '2027-01-05'],
    ['daily', 1100, 100000, 10, 10, '2027-01-05'],
    ['daily', 700, 100000, 15, 10, '2027-01-05'],
    ['daily', 1650, 225000, 12, 12, '2027-01-03'],
    ['monthly', 5500, 50000, 1, 10, '2027-01-01'],
    ['monthly', 11000, 100000, 1, 10, '2027-01-01'],
    ['monthly', 55000, 500000, 1, 10, '2027-01-01'],
];

async function main() {
    await mongoose.connect(process.env.MONGODB_URI);
    const admin = await User.findOne({ role: 'super_admin', active: true });
    if (!admin) throw new Error('Run create-admin first, with the same database address.');
    console.log(`\nAdmin on this database: ${admin.name}\n`);
    let made = 0;
    for (const [frequency, contribution, payout, paymentsPerRound, slotsCount, startDate] of ajors) {
        const plan = readPlan({ name: `${naira(contribution * 100)} ${frequency}, January`, frequency, contribution, payout, paymentsPerRound, slotsCount, startDate });
        const line = `${plan.name}: ${slotsCount} slots, collect ${naira(plan.payoutKobo)}, first cash-out ${niceDate(cashOutDate(plan, 1))}`;
        const there = await Group.findOne({ frequency, contributionKobo: plan.contributionKobo, payoutKobo: plan.payoutKobo, status: { $ne: 'completed' } });
        if (there) { console.log(`Already there  ${line}`); continue; }
        await createGroup(plan, admin);
        made++;
        console.log(`Created        ${line}`);
    }
    console.log(`\n${made} created. Nobody was notified.\n`);
}

main().catch((err) => { console.error(err.message); process.exitCode = 1; }).finally(() => mongoose.disconnect());

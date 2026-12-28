/*
 * Makes the first super admin (Daniel). Run once:
 *   npm run create-admin -- "Daniel" 0803xxxxxxx
 * It prints a one-time code. Open the app, choose "First time here?" and set a PIN.
 */
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const User = require('../models/user');
const connect = require('../utils/connect');
const { cleanPhone, newSetupCode } = require('../utils/helpers');

async function main() {
    const [name, phoneInput] = process.argv.slice(2);
    if (!name || !phoneInput) throw new Error('Use: npm run create-admin -- "Daniel" 0803xxxxxxx');
    const phone = cleanPhone(phoneInput);
    await connect();
    const { code, ...secret } = await newSetupCode();
    await User.findOneAndUpdate({ phone }, { $set: { name, role: 'super_admin', active: true, ...secret } }, { upsert: true });
    console.log(`\nSuper admin ready: ${name} (${phone})\nOne-time setup code: ${code}\nIt works for 3 days.\n`);
}

main().catch((err) => { console.error(err.message); process.exitCode = 1; }).finally(() => mongoose.disconnect());

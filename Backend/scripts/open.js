const readline = require('readline/promises');
const mongoose = require('mongoose');
const connect = require('../utils/connect');
const Group = require('../models/group');

// Opens the database for a script run by hand, and checks with the person if it isn't the live one
module.exports = async function open() {
    if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI first. See step 6 in DEPLOY.md.');
    await connect();
    const { name } = mongoose.connection;
    const there = await Group.find().sort('createdAt').select('name').lean();
    console.log(`\nDatabase: ${name}`);
    console.log(there.length ? `Ajors in it now:\n${there.map((g) => `  - ${g.name}`).join('\n')}\n` : 'It has no ajor yet.\n');
    if (name === 'zeus_live') return;
    const ask = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await ask.question('Is this the same list you see in the live app? Type yes to go on, or no to stop: ');
    ask.close();
    if (answer.trim().toLowerCase() !== 'yes') throw new Error('Stopped. Nothing was changed.');
};

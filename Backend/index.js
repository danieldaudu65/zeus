// ===============================
// Zeus Ajor server
// ===============================
require('dotenv').config({ quiet: true });

for (const key of ['MONGODB_URI', 'JWT_SECRET']) {
    if (!process.env[key]) {
        console.error(`Missing ${key}. Copy .env.example to .env and fill it in.`);
        process.exit(1);
    }
}
if (process.env.JWT_SECRET.length < 32) {
    console.error('JWT_SECRET is too short. Use at least 32 characters.');
    process.exit(1);
}

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { allowedOrigins } = require('./confiq/origins');
const { auth, adminOnly } = require('./middlewave/auth');
const connect = require('./utils/connect');
const rateLimit = require('./middlewave/rateLimit');
const { remind } = require('./utils/reminders');
const Setting = require('./models/setting');

const app = express();
// How many servers stand between the visitor and this one. Behind Next on Vercel and then Render, use 2.
app.set('trust proxy', Number(process.env.TRUST_PROXY || 1));
app.disable('x-powered-by');
app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' });
    next();
});
app.use(cors({ origin: allowedOrigins, credentials: true }));

// Another website must not be able to act with a signed-in person's cookie
app.use((req, res, next) => {
    const { origin } = req.headers;
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && origin && !allowedOrigins.includes(origin)) {
        return res.status(403).json({ success: false, message: 'This website is not allowed.' });
    }
    next();
});
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// ===============================
// Routes
// ===============================
app.get('/health', (req, res) => res.json({ success: true, database: mongoose.connection.readyState === 1 }));
app.use('/public', require('./route_public/packages'));
// Called by a timer on the hosting. It needs no password: it only sends reminders that are due, and each one once.
app.get('/reminders', rateLimit({ max: 30, windowMinutes: 15 }), async (req, res) => {
    await remind();
    // Shown to admins, so they can see that the timer is working
    await Setting.updateOne({ key: 'reminders_ran' }, { value: new Date() }, { upsert: true });
    res.json({ success: true });
});
app.use('/push', require('./route_push/push'));
app.use('/auth', require('./route_auth/auth'));
app.use('/member', require('./route_member/member'));
app.use('/admin_members', auth, adminOnly, require('./route_admin/members'));
app.use('/admin_groups', auth, adminOnly, require('./route_admin/groups'));
app.use('/admin_requests', auth, adminOnly, require('./route_admin/requests'));
app.use('/admin_record', auth, adminOnly, require('./route_admin/record'));
app.use('/admin_messages', auth, adminOnly, require('./route_admin/messages'));
app.use('/admin_payments', auth, adminOnly, require('./route_admin/payments'));

app.use((req, res) => res.status(404).json({ success: false, message: 'Not found.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    if (err.code === 11000) {
        const message = err.keyPattern?.reference ? 'That transfer reference has already been used.' : 'That has already been saved.';
        return res.status(409).json({ success: false, message });
    }
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ success: false, message: 'The receipt must be smaller than 8 MB.' });
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ success: false, message: status >= 500 ? 'Something went wrong. Please try again.' : err.message });
});

// ===============================
// Start
// ===============================
const port = process.env.PORT || 8080;
connect()
    .then(async () => {
        // The unique indexes stop double payments, so wait for them before serving
        await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
        // Replaced on 1 January 2027 by the same rule with "take", so an undone cash-out can be recorded again
        await mongoose.models.Ledger.collection.dropIndex('slot_1_round_1_type_1').catch((err) => { if (err.code !== 27) throw err; });
        app.listen(port, () => console.log(`Zeus server is running on http://localhost:${port}`));
    })
    .catch((err) => {
        console.error('Could not connect to MongoDB:', err.message);
        process.exit(1);
    });

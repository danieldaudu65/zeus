/*
 * Runs a whole ajor through the real server, with made-up members.
 *   TEST_MONGODB_URI=mongodb://.../zeus_test npm run test:flow
 * It WIPES the database it is given, so the name must end in _test.
 */
const test = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const path = require('node:path');
const mongoose = require('mongoose');

const uri = process.env.TEST_MONGODB_URI || '';
const base = 'http://localhost:8099';

function client() {
    let cookie = '';
    const call = async (method, url, body) => {
        const form = body instanceof FormData;
        const res = await fetch(base + url, { method, body: form ? body : body && JSON.stringify(body), headers: { cookie, ...(body && !form ? { 'Content-Type': 'application/json' } : {}) } });
        const set = res.headers.getSetCookie().find((c) => c.startsWith('token='));
        if (set) cookie = set.split(';')[0];
        return { status: res.status, ...(await res.json()) };
    };
    return { get: (u) => call('GET', u), post: (u, b = {}) => call('POST', u, b), put: (u, b) => call('PUT', u, b) };
}

test('a whole ajor', { skip: !uri && 'Set TEST_MONGODB_URI to run this' }, async (t) => {
    assert.match(new URL(uri).pathname, /_test$/, 'The test database name must end in _test');
    await mongoose.connect(uri);
    await mongoose.connection.dropDatabase();
    const User = require('../models/user');
    const { newSetupCode } = require('../utils/helpers');
    const { code, ...secret } = await newSetupCode();
    await User.create({ name: 'Boss', phone: '2348000000000', role: 'super_admin', ...secret });
    const server = spawn(process.execPath, ['index.js'], { cwd: path.join(__dirname, '..'), stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, MONGODB_URI: uri, PORT: '8099', JWT_SECRET: 'x'.repeat(40), NODE_ENV: 'development' } });
    t.after(async () => { server.kill(); await mongoose.disconnect(); });
    await new Promise((ok, no) => { server.stdout.on('data', ok); server.on('exit', () => no(new Error('The server stopped'))); });

    const boss = client();
    assert.equal((await boss.post('/auth/setup', { phone: '08000000000', code, pin: '482913' })).status, 200);

    // Two slots: Ada uses the app, Bola does not
    const ada = await boss.post('/admin_members', { name: 'Ada', phone: '08000000001', app: 'yes' });
    const bola = await boss.post('/admin_members', { name: 'Bola', phone: '08000000002', app: 'no' });
    assert.equal(ada.code.length, 8);
    assert.equal(bola.code, null);
    const adaApp = client();
    assert.equal((await adaApp.post('/auth/setup', { phone: '08000000001', code: ada.code, pin: '739155' })).status, 200);

    const made = await boss.post('/admin_groups', { name: 'Test', frequency: 'daily', contribution: 550, paymentsPerRound: 10, slotsCount: 2, payout: 10000, startDate: '2026-01-01', tell: 'yes' });
    assert.equal(made.status, 201);
    assert.match((await adaApp.get('/member/notifications')).items[0].text, /^New ajor: pay ₦550 daily/);
    const url = `/admin_groups/${made.id}`;
    assert.equal((await boss.post(`${url}/announce`)).status, 409, 'everyone is not told twice in a row');

    // Editing: everything can change before the start, but not a slot someone holds
    const plan = { name: 'Test', frequency: 'daily', contribution: 550, paymentsPerRound: 10, slotsCount: 2, payout: 10000, startDate: '2026-01-01' };
    assert.equal((await boss.put(url, { ...plan, slotsCount: 4, contribution: 600, startDate: '2026-02-01' })).status, 200);
    let edited = await boss.get(url);
    assert.deepEqual(edited.slots.map((s) => s.date), ['2026-02-10', '2026-02-20', '2026-03-02', '2026-03-12']);
    assert.equal(edited.group.contributionKobo, 60000);
    assert.equal((await boss.put(url, { ...plan, payout: 999999 })).status, 400, 'the contributions must cover the payout');
    await boss.put(`${url}/slots/4`, { userId: ada.member.id });
    assert.equal((await boss.put(url, plan)).status, 409, 'slot 4 is held');
    await boss.put(`${url}/slots/4`, { userId: '' });
    assert.equal((await adaApp.put(url, plan)).status, 403, 'members cannot edit');
    assert.equal((await boss.put(url, plan)).status, 200);
    edited = await boss.get(url);
    assert.deepEqual(edited.slots.map((s) => s.date), ['2026-01-10', '2026-01-20']);

    await boss.put(`${url}/slots/1`, { userId: ada.member.id });
    await boss.put(`${url}/slots/2`, { userId: bola.member.id });
    for (const m of [ada, bola]) await boss.post(`/admin_members/${m.member.id}/verify`, { verified: true });
    assert.equal((await boss.post(`${url}/start`)).status, 200);
    await boss.put(url, { ...plan, name: 'Renamed', contribution: 900 });
    edited = await boss.get(url);
    assert.deepEqual([edited.group.name, edited.group.contributionKobo], ['Renamed', 55000], 'only the name changes after the start');
    await boss.put(url, { name: 'Test' });

    // Bola: an admin adds the payment. The same one again needs a second look.
    const byAdmin = { group: made.id, slotNumber: 2, amount: 5500, transferredAt: '2026-01-05T10:00:00+01:00' };
    assert.equal((await boss.post('/admin_payments', byAdmin)).status, 201);
    assert.equal((await boss.post('/admin_payments', byAdmin)).status, 428);

    // Ada: sends a receipt. The same file is refused the second time.
    const mine = (await adaApp.get('/member/home')).groups[0].mySlots[0];
    const receipt = (byte) => {
        const f = new FormData();
        f.set('group', made.id); f.set('amount', '5500'); f.set('split', JSON.stringify([{ slot: mine.id, amount: 5500 }]));
        f.set('transferredAt', '2026-01-01T08:00:00+01:00');
        f.set('receipt', new Blob([Uint8Array.from([0xff, 0xd8, 0xff, byte])]), 'r.jpg');
        return f;
    };
    assert.equal((await adaApp.post('/member/payments', receipt(1))).status, 201);
    assert.equal((await adaApp.post('/member/payments', receipt(1))).status, 409);
    assert.equal((await adaApp.post('/member/payments', receipt(2))).status, 201);
    const { waiting } = await boss.get('/admin_payments/today');
    assert.equal(waiting.length, 2);
    assert.ok(waiting.every((w) => w.warning), 'same amount on the same day is pointed out');
    await boss.post(`/admin_payments/${waiting[1].id}/reject`, { reason: 'Sent twice' });
    // The admin corrects the time to what the bank shows
    assert.equal((await boss.post(`/admin_payments/${waiting[0].id}/confirm`, { transferredAt: '2026-01-10T17:00:00+01:00', reference: 'ABC1' })).status, 200);
    assert.equal((await adaApp.get('/member/history')).items.find((i) => i.status === 'confirmed').at, '2026-01-10T16:00:00.000Z');

    // A fee does not make the paid round look unpaid, and comes out of the cash-out
    await boss.post(`${url}/slots/1/fee`, { amount: 1000, reason: 'Late' });
    let view = await boss.get(url);
    assert.equal(view.slots[0].status, 'paid');
    assert.equal(view.group.collectedKobo, 1100000);
    assert.equal(view.cashOut.payKobo, 900000);
    const out = { expectedKobo: 900000, reference: 'OUT1' };
    assert.equal((await boss.post(`${url}/cash-out`, out)).status, 200);
    const points = (await boss.get('/admin_members/rank')).board;
    assert.ok(points.length > 0);

    // Recorded by mistake: undo it, then record it again. Money, record and rank all follow.
    assert.equal((await boss.get('/admin_record')).record.paidOutKobo, 900000);
    assert.equal((await boss.post(`${url}/undo-cash-out`)).status, 400, 'needs a reason');
    assert.equal((await boss.post(`${url}/undo-cash-out`, { reason: 'Wrong person' })).status, 200);
    assert.equal((await boss.post(`${url}/undo-cash-out`, { reason: 'Again' })).status, 409);
    view = await boss.get(url);
    assert.equal(view.slots[0].cashedOut, false);
    assert.equal(view.slots[0].feeOwed, 100000);
    assert.equal(view.cashOut.payKobo, 900000);
    assert.deepEqual((await boss.get('/admin_record')).record, { paidOutKobo: 0, cashOuts: 0, ajors: 0 });
    assert.match((await adaApp.get('/member/notifications')).items[0].text, /recorded by mistake/);
    assert.equal((await boss.post(`${url}/cash-out`, out)).status, 200);
    assert.equal((await boss.post(`${url}/cash-out`, out)).status, 409);
    assert.equal((await boss.get('/admin_record')).record.cashOuts, 1);
    assert.equal((await adaApp.get('/member/home')).groups[0].mySlots[0].sentKobo, 900000);
    assert.deepEqual((await boss.get('/admin_members/rank')).board, points);
    assert.equal((await adaApp.get('/admin_members/rank')).status, 403);
    const seen = (await adaApp.get('/member/home')).rank;
    assert.equal(seen.people, points.length);
    assert.equal(seen.top.find((p) => p.mine).name, 'Ada');
    assert.doesNotMatch(JSON.stringify(seen), /234800/, 'names only');
    assert.equal((await boss.post(`${url}/next-round`)).status, 200);
    view = await boss.get(url);
    assert.equal(view.slots[0].owed, 550000);
    assert.equal(view.slots[1].noApp, true);
    assert.equal((await boss.post(`${url}/undo-cash-out`, { reason: 'Too late' })).status, 409, 'not after the next round starts');

    // Reminders: round 2 closes on 20 January. Each one goes out once, only to people who owe.
    const { remind } = require('../utils/reminders');
    const alerts = async () => (await adaApp.get('/member/notifications')).items.map((i) => i.text);
    assert.equal(await remind(new Date('2026-01-18T10:00:00+01:00')), 0);
    assert.equal(await remind(new Date('2026-01-19T09:00:00+01:00')), 2);
    assert.equal((await alerts())[0], 'Test: ₦5,500 left to pay by 6 PM tomorrow.');
    assert.equal(await remind(new Date('2026-01-19T09:30:00+01:00')), 0);
    await boss.post('/admin_payments', { group: made.id, slotNumber: 2, amount: 5500, transferredAt: '2026-01-19T10:00:00+01:00' });
    assert.equal(await remind(new Date('2026-01-20T09:00:00+01:00')), 1, 'Bola has paid');
    assert.equal((await alerts())[0], 'Test: ₦5,500 left to pay by 6 PM today.');
    assert.equal((await adaApp.post('/member/payments', receipt(3))).status, 201);
    assert.equal(await remind(new Date('2026-01-20T19:00:00+01:00')), 0, 'Ada has sent a receipt that is not checked yet');
    const [late] = (await boss.get('/admin_payments/today')).waiting;
    await boss.post(`/admin_payments/${late.id}/reject`, { reason: 'Not in the bank' });
    assert.equal(await remind(new Date('2026-01-21T09:00:00+01:00')), 1);
    assert.match((await alerts())[0], /was due by 6 PM on 20th Jan/);
    assert.equal((await boss.get('/reminders')).success, true);

    // A whole list at once, for people who already had their slots
    const old = await boss.post('/admin_groups', { ...plan, name: 'Old list', slotsCount: 4, tell: 'no' });
    const listUrl = `/admin_groups/${old.id}/people`;
    const list = [{ slot: 1, name: 'Dayo', phone: '0800 000 0011' }, { slot: 2, name: 'Ada again', phone: '08000000001' }, { slot: 4, name: 'Dayo', phone: '+2348000000011' }];
    assert.equal((await adaApp.post(listUrl, { people: list })).status, 403);
    assert.match((await boss.post(listUrl, { people: [...list, { slot: 3, name: 'Efe', phone: '0800' }] })).message, /slot 3, Efe/);
    assert.equal((await boss.get('/admin_members')).members.some((m) => m.name === 'Dayo'), false, 'one bad line adds nobody');
    const put = await boss.post(listUrl, { people: list });
    assert.deepEqual(put.people.map((p) => [p.slotNumber, p.name, p.joined]), [[1, 'Dayo', false], [2, 'Ada', true], [4, 'Dayo', false]]);
    assert.equal((await boss.post(listUrl, { people: list })).status, 200, 'the same list again changes nothing');
    assert.match((await boss.post(listUrl, { people: [{ slot: 1, name: 'Efe', phone: '08000000012' }] })).message, /already belongs to Dayo/);
    const invite = await boss.post(`/admin_members/${put.people[0].id}/code`);
    assert.deepEqual(invite.slots, ['slot 1 in Old list', 'slot 4 in Old list']);
    const site = (await client().get('/public/packages')).groups;
    assert.deepEqual(site.map((g) => [g.name, g.status, g.openSlots]), [['Test', 'active', []], ['Old list', 'filling', [3]]]);
    assert.equal(site[1].dates.length, 4);
    assert.doesNotMatch(JSON.stringify(site), /Dayo|Ada|234800/, 'no member details on the website');
    const dayo = client();
    assert.equal((await dayo.post('/auth/setup', { phone: '08000000011', code: invite.code, pin: '739157' })).status, 200);
    assert.deepEqual((await dayo.get('/member/home')).groups[0].mySlots.map((s) => s.number), [1, 4], 'their ajor is there when they sign in');

    // Messages, and who is told about what
    const news = async (app) => (await app.get('/member/notifications')).items.map((i) => i.text);
    const told = await news(boss);
    for (const want of [/^Ada has signed up\.$/, /^Dayo has signed up\.$/, /^Ada sent a ₦5,500 receipt for Test\./]) assert.ok(told.some((x) => want.test(x)), String(want));
    assert.equal(told.filter((x) => x.startsWith('Ada sent')).length, 3, 'one for each receipt that was accepted');
    assert.ok((await news(adaApp)).includes('You are verified. You can cash out when it is your turn.'));
    assert.equal((await adaApp.get('/admin_messages')).status, 403);
    assert.equal((await adaApp.post('/admin_messages', { to: 'all', text: 'Hi' })).status, 403);
    const desk = await boss.get('/admin_messages');
    assert.ok(desk.remindersRan, 'the timer was seen');
    const choice = (label) => desk.choices.find((c) => c.label === label);
    assert.equal(choice('Everyone').people, 3, 'Bola does not use the app');
    assert.deepEqual([choice('Test').people, choice('Test').notJoined], [1, 1]);
    assert.equal(choice('People who still have to pay').people, 1);
    assert.equal(choice('Bola'), undefined);
    assert.equal((await boss.post('/admin_messages', { to: 'all', text: ' ' })).status, 400);
    assert.equal((await boss.post('/admin_messages', { to: 'nobody', text: 'Hi' })).status, 400);
    assert.equal((await boss.post('/admin_messages', { to: choice('Old list').to, text: 'We start soon' })).people, 2);
    assert.equal((await boss.post('/admin_messages', { to: choice('Old list').to, text: 'We start soon' })).status, 409, 'not twice by mistake');
    assert.equal((await boss.post('/admin_messages', { to: choice('Dayo').to, text: 'Only you' })).people, 1);
    assert.deepEqual((await news(dayo)).slice(0, 2), ['Only you', 'Old list: We start soon']);
    assert.equal((await news(adaApp)).includes('Only you'), false);
    assert.equal((await boss.get('/admin_messages')).sent.length, 2);
    assert.equal((await client().post('/public/join', { group: old.id, slotNumber: 3, name: 'Gbenga', phone: '08000000015' })).status, 201);
    assert.match((await news(boss))[0], /^Gbenga wants slot 3 in Old list/);
    // Paying ahead counts before the ajor starts: 1 point for each day paid
    const place = async () => (await boss.get('/admin_members/rank')).board.find((p) => p.name === 'Dayo');
    assert.equal((await place()).points, 0);
    await boss.post('/admin_payments', { group: old.id, slotNumber: 1, amount: 1650, transferredAt: '2026-01-01T10:00:00+01:00' });
    await boss.post('/admin_payments', { group: old.id, slotNumber: 4, amount: 1650, transferredAt: '2026-01-01T11:00:00+01:00', sure: true });
    assert.equal((await place()).points, 3, 'two slots in one ajor are averaged');
    await boss.put(`/admin_groups/${old.id}/slots/2`, { userId: '' });
    assert.match((await news(adaApp))[0], /^Slot 2 in Old list is no longer yours/);

    // Profile: their own record, badges, and an icon that shows on the leaderboard
    const record = await adaApp.get('/member/profile');
    const won = (r) => r.badges.filter((x) => x.won).map((x) => x.key);
    assert.deepEqual([record.facts.ajors, record.facts.payments, record.facts.paidKobo, record.facts.cashOuts, record.facts.collectedKobo], [1, 1, 550000, 1, 900000]);
    assert.deepEqual(won(record), ['first', 'cashout']);
    assert.equal((await adaApp.put('/member/icon', { icon: 'cat' })).status, 200);
    assert.equal((await adaApp.get('/auth/me')).user.icon, 'cat');
    assert.equal((await adaApp.get('/member/home')).rank.top.find((p) => p.mine).icon, 'cat');
    assert.equal((await adaApp.put('/member/icon', { icon: 'rocket' })).status, 403, 'not won yet');
    assert.equal((await adaApp.put('/member/icon', { icon: '<svg>' })).status, 400);
    assert.equal((await adaApp.put('/member/icon', { icon: 'coins' })).status, 200, 'won with a cash-out');
    assert.equal((await adaApp.put('/member/icon', { icon: '' })).status, 200);

    // Removing a member: not while they hold a slot, and they can come back
    assert.equal((await boss.post(`/admin_members/${ada.member.id}/remove`)).status, 409);
    const cy = await boss.post('/admin_members', { name: 'Cy', phone: '08000000003', app: 'yes' });
    const cyApp = client();
    await cyApp.post('/auth/setup', { phone: '08000000003', code: cy.code, pin: '739155' });
    assert.equal((await cyApp.post(`/admin_members/${ada.member.id}/remove`)).status, 403);
    assert.equal((await boss.post(`/admin_members/${cy.member.id}/remove`)).status, 200);
    assert.equal((await cyApp.get('/member/home')).status, 401, 'signed out at once');
    assert.equal((await cyApp.post('/auth/login', { phone: '08000000003', pin: '739155' })).status, 401);
    const back = await boss.post('/admin_members', { name: 'Cyril', phone: '08000000003', app: 'yes' });
    assert.equal(back.member.id, cy.member.id);
    assert.equal((await cyApp.post('/auth/login', { phone: '08000000003', pin: '739155' })).status, 401, 'the old PIN is gone');
    assert.equal((await cyApp.post('/auth/setup', { phone: '08000000003', code: back.code, pin: '739156' })).status, 200);
    const all = (await boss.get('/admin_members')).members;
    assert.equal((await boss.post(`/admin_members/${all.find((m) => m.name === 'Boss').id}/remove`)).status, 400);
});

const test = require('node:test');
const assert = require('node:assert');
const a = require('../utils/ajor');

const g = { contributionKobo: 55000, paymentsPerRound: 10, slotsCount: 10, payoutKobo: 5000000, frequency: 'daily', startDate: '2027-01-01', currentRound: 1 };
const due = (n) => Array.from({ length: n }, () => ({ type: 'due', amountKobo: -550000 }));
const pay = (naira) => ({ type: 'payment', amountKobo: naira * 100 });
const mark = (group, entries) => a.rosterMark(group, a.slotStanding(group, entries));

test('margin of the 550 package is 5,000 a round', () => assert.equal(a.marginPerRound(g), 500000));

test('cash-out dates', () => {
    assert.equal(a.cashOutDate(g, 1), '2027-01-10');
    assert.equal(a.cashOutDate(g, 6), '2027-03-01');
    const m = { ...g, frequency: 'monthly', paymentsPerRound: 1 };
    assert.equal(a.cashOutDate(m, 1), '2027-01-31');
    assert.equal(a.cashOutDate(m, 2), '2027-02-28');
    assert.equal(a.cashOutDate({ ...g, frequency: 'weekly', paymentsPerRound: 1 }, 1), '2027-01-07');
});

test('real case: 12,500 on one slot reads 🔟🔟2️⃣ + 400', () => {
    assert.equal(mark(g, [...due(1), pay(12500)]), '🔟🔟2️⃣ + 400');
});

test('real cases: part paid with extra, and one round owed', () => {
    assert.equal(mark(g, [...due(1), pay(2800)]), '5️⃣ + 50');
    assert.equal(mark({ ...g, currentRound: 2 }, due(2)), '-5.5k');
});

test('a payment clears old debt before this round', () => {
    const s = a.slotStanding({ ...g, currentRound: 2 }, [...due(2), pay(6600)]);
    assert.equal(s.oldDebt, 0);
    assert.equal(s.paidThisRound, 110000);
});

test('a payout never changes what a slot owes', () => {
    const s = a.slotStanding(g, [...due(1), pay(5500), { type: 'payout', amountKobo: -5000000 }]);
    assert.equal(s.status, 'paid');
});

test('a late fee never makes a paid round look unpaid', () => {
    const fee = { type: 'fee', amountKobo: -100000 };
    const s = a.slotStanding(g, [...due(1), pay(5500), fee]);
    assert.equal(s.status, 'paid');
    assert.equal(s.paidThisRound, 550000);
    assert.equal(s.oldDebt, 0);
    assert.equal(s.feeOwed, 100000);
    assert.equal(s.owed, 100000);
    assert.equal(mark(g, [...due(1), pay(5500), fee]), '🔟');
    const settled = a.slotStanding(g, [...due(1), pay(6500), fee]);
    assert.equal(settled.owed, 0);
    assert.equal(settled.credit, 0);
    assert.equal(a.slotStanding(g, [...due(1), pay(5500), fee, { type: 'fee_waived', amountKobo: 100000 }]).owed, 0);
});

test('a round goes in before a fee does', () => {
    const s = a.slotStanding({ ...g, currentRound: 2 }, [...due(2), pay(11000), { type: 'fee', amountKobo: -100000 }]);
    assert.equal(s.status, 'paid');
    assert.equal(s.feeOwed, 100000);
});

test('a debt taken from a cash-out does not spoil later rounds', () => {
    const dates = Array.from({ length: 10 }, (_, i) => a.cashOutDate(g, i + 1));
    const paid = [1, 2, 4, 5, 6, 7, 8, 9, 10].map((r) => ({ amountKobo: 550000, transferredAt: `${dates[r - 1]}T10:00:00+01:00` }));
    const taken = { amountKobo: 550000, transferredAt: `${dates[3]}T15:00:00+01:00`, deducted: true }; // slot 4 cashes out in round 4
    const results = a.roundResults({ ...g, currentRound: 10 }, [...paid, taken], dates, 1, new Date('2027-05-01'));
    assert.deepEqual(results.map((r) => r.onTime), [true, true, false, false, true, true, true, true, true, true]);
});

test('6 PM exactly is on time, a second later is not', () => {
    const at = (t) => a.roundResults(g, [{ amountKobo: 550000, transferredAt: t }], ['2027-01-10'], 1, new Date('2027-01-20'))[0];
    assert.equal(at('2027-01-10T18:00:00+01:00').onTime, true);
    assert.equal(at('2027-01-10T18:00:01+01:00').onTime, false);
    assert.equal(at('2027-01-10T18:00:01+01:00').justLate, true);
    assert.equal(at('2027-01-09T18:00:00+01:00').early, true);
});

test('an open round is not counted until it is paid or late', () => {
    assert.deepEqual(a.roundResults(g, [], ['2027-01-10'], 1, new Date('2027-01-05')), []);
});

test('a perfect early 10-round cycle is 175 points', () => {
    const r = Array.from({ length: 10 }, (_, i) => ({ round: i + 1, onTime: true, early: true, daysEarly: 1 }));
    assert.equal(a.score(r, 10).points, 175);
});

test('a missed round resets the streak but keeps points', () => {
    const ok = { onTime: true, early: false, daysEarly: 0 };
    const s = a.score([ok, ok, ok, { onTime: false }, ok], 10);
    assert.equal(s.points, 45);
    assert.equal(s.streak, 1);
});

test('reminders go out at the right times', () => {
    const at = (t) => a.reminderStage('2027-01-10', new Date(`${t}:00+01:00`));
    assert.equal(at('2027-01-08T12:00'), null);
    assert.equal(at('2027-01-09T07:59'), null, 'not before 8 AM');
    assert.equal(at('2027-01-09T08:00'), 'before');
    assert.equal(at('2027-01-10T17:59'), 'today');
    assert.equal(at('2027-01-10T18:00'), 'late');
    assert.equal(at('2027-01-10T21:00'), null, 'not at night');
    assert.equal(at('2027-01-11T08:00'), 'late');
    assert.equal(at('2027-01-12T08:00'), null);
});

test('an undone cash-out leaves the balance as it was', () => {
    const before = [...due(1), pay(5000)];
    const undone = [...before, { type: 'payout', amountKobo: -4950000 }, { type: 'deduction', amountKobo: 50000 }, { type: 'payout_undone', amountKobo: 4950000 }, { type: 'deduction_undone', amountKobo: -50000 }];
    assert.deepEqual(a.slotStanding(g, undone), a.slotStanding(g, before));
});

test('new people start at slot 7, proven members at slot 4', () => {
    assert.equal(a.firstSlotFor(10, false), 7);
    assert.equal(a.firstSlotFor(12, true), 4);
    assert.equal(a.firstSlotFor(5, false), 1);
});

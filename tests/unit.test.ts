import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../server/auth.ts';
import { computeStreaks } from '../server/workspace.ts';
import { formatCurrency, isOverdue, pastNDaysIso } from '../src/utils/format.ts';

test('hashPassword and verifyPassword use salted scrypt hashes and verify accurately', () => {
  const pw = 'SmartLife!2026';
  const hash1 = hashPassword(pw);
  const hash2 = hashPassword(pw);

  assert.notEqual(hash1, hash2, 'Salted hashes for identical passwords must differ');
  assert.ok(hash1.includes(':'), 'Stored hash must include salt:digest delimiter');
  assert.equal(verifyPassword(pw, hash1), true);
  assert.equal(verifyPassword('WrongPassword!', hash1), false);
  assert.equal(verifyPassword(pw, 'malformed-hash'), false);
});

test('computeStreaks calculates current and best streaks across consecutive days', () => {
  const today = new Date();
  const isoOffset = (daysAgo: number) => {
    const d = new Date(today.getTime() - daysAgo * 86400000);
    return d.toISOString().slice(0, 10);
  };

  assert.deepEqual(computeStreaks([]), { currentStreak: 0, bestStreak: 0 });

  // Active 3-day streak ending today, plus older 5-day streak
  const dates = [
    isoOffset(20),
    isoOffset(19),
    isoOffset(18),
    isoOffset(17),
    isoOffset(16),
    isoOffset(2),
    isoOffset(1),
    isoOffset(0),
    isoOffset(0), // duplicate day should deduplicate
  ];

  const res = computeStreaks(dates);
  assert.equal(res.currentStreak, 3);
  assert.equal(res.bestStreak, 5);
});

test('computeStreaks keeps current streak alive when completed yesterday', () => {
  const today = new Date();
  const isoOffset = (daysAgo: number) => {
    const d = new Date(today.getTime() - daysAgo * 86400000);
    return d.toISOString().slice(0, 10);
  };

  const res = computeStreaks([isoOffset(2), isoOffset(1)]);
  assert.equal(res.currentStreak, 2);
  assert.equal(res.bestStreak, 2);
});

test('formatCurrency converts integer cents accurately across currencies', () => {
  assert.equal(formatCurrency(123456, 'USD'), '$1,234.56');
  assert.equal(formatCurrency(-500, 'EUR'), '-€5.00');
  assert.equal(formatCurrency(0, 'GBP'), '£0.00');
  assert.equal(formatCurrency(99900, 'INR'), '₹999.00');
  assert.equal(formatCurrency(4250, 'CAD'), 'CA$42.50');
});

test('isOverdue flags only active tasks with due dates strictly before today', () => {
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  assert.equal(isOverdue(yesterday, 'pending'), true);
  assert.equal(isOverdue(yesterday, 'in_progress'), true);
  assert.equal(isOverdue(yesterday, 'completed'), false);
  assert.equal(isOverdue(yesterday, 'archived'), false);
  assert.equal(isOverdue(tomorrow, 'pending'), false);
  assert.equal(isOverdue(null, 'pending'), false);
});

test('pastNDaysIso returns ascending N calendar ISO date strings ending today', () => {
  const list = pastNDaysIso(7);
  assert.equal(list.length, 7);
  assert.equal(list[6], new Date().toISOString().slice(0, 10));
  for (let i = 1; i < list.length; i++) {
    assert.ok(list[i - 1] < list[i], 'Dates must be strictly ascending');
  }
});

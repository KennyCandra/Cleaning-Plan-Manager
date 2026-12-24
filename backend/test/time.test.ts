import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatFrequency } from '../../shared/cleaning';
import { addDays, EVERY_DAY, localClock, localDay, toInstant } from '../../shared/time';

// Cairo changes its clocks on the last Friday of April (00:00 → 01:00) and at the end of the last
// Thursday of October (24:00 → 23:00).
test('toInstant uses winter and summer time', () => {
  assert.equal(toInstant('2026-01-15', '08:00').toISOString(), '2026-01-15T06:00:00.000Z');
  assert.equal(toInstant('2026-07-15', '08:00').toISOString(), '2026-07-15T05:00:00.000Z');
});

test('the days the clocks change have 23 and 25 hours', () => {
  const hours = (day: string) => (toInstant(addDays(day, 1), '00:00').getTime() - toInstant(day, '00:00').getTime()) / 3_600_000;
  assert.equal(hours('2026-04-23') + hours('2026-04-24'), 47);
  assert.equal(hours('2026-10-29'), 25);
  assert.equal(hours('2026-10-30'), 24);
});

test('a clock time on a day the clocks change reads back the same', () => {
  for (const day of ['2026-04-24', '2026-10-29', '2026-10-30']) {
    const instant = toInstant(day, '08:30');
    assert.deepEqual([localDay(instant), localClock(instant)], [day, '08:30']);
  }
});

test('localDay follows Cairo, not UTC', () => {
  assert.equal(localDay('2026-01-15T22:30:00Z'), '2026-01-16');
  assert.equal(localDay('2026-01-15T21:30:00Z'), '2026-01-15');
});

test('addDays crosses months, years and clock changes', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2026-04-23', 2), '2026-04-25');
});

test('all seven days read as daily', () => {
  assert.equal(formatFrequency(EVERY_DAY), 'Daily');
  assert.equal(formatFrequency([2, 4]), 'Every Tue, Thu');
});

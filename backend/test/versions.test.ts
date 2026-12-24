import assert from 'node:assert/strict';
import { test } from 'node:test';
import { firstOpenDay, planVersion, resolveWeekdays } from '../src/modules/schedules/versions';

const TODAY = '2026-01-15';
const TOMORROW = '2026-01-16';
const NOON = new Date('2026-01-15T10:00:00Z'); // 12:00 in Cairo
const live = { wasActive: true, activeFrom: '2026-01-01', isTodaySettled: false, isActive: true, windowEnd: '14:00' };

test('firstOpenDay is tomorrow once the window has closed', () => {
  assert.equal(firstOpenDay('14:00', NOON), TODAY);
  assert.equal(firstOpenDay('12:00', NOON), TOMORROW);
  assert.equal(firstOpenDay('14:00:00', NOON), TODAY); // as Postgres sends it
});

test('a change applies today while today is still open, and keeps the past', () => {
  assert.deepEqual(planVersion(live, NOON), { startsOn: TODAY, keepsPast: true });
});

test('a change starts tomorrow when today is done or overdue', () => {
  assert.deepEqual(planVersion({ ...live, isTodaySettled: true }, NOON), { startsOn: TOMORROW, keepsPast: true });
});

test('a change to a window that has already closed starts tomorrow', () => {
  assert.deepEqual(planVersion({ ...live, windowEnd: '09:00' }, NOON), { startsOn: TOMORROW, keepsPast: true });
});

test('pausing drops today unless it is settled, whatever the window', () => {
  const pause = { ...live, isActive: false, windowEnd: '09:00' };
  assert.equal(planVersion(pause, NOON).startsOn, TODAY);
  assert.equal(planVersion({ ...pause, isTodaySettled: true }, NOON).startsOn, TOMORROW);
});

test('a second change on the same day has no past to keep', () => {
  assert.deepEqual(planVersion({ ...live, activeFrom: TODAY }, NOON), { startsOn: TODAY, keepsPast: false });
});

test('a change never starts before the version it replaces', () => {
  assert.deepEqual(planVersion({ ...live, activeFrom: TOMORROW }, NOON), { startsOn: TOMORROW, keepsPast: false });
});

test('resuming a paused schedule leaves the pause empty', () => {
  assert.deepEqual(planVersion({ ...live, wasActive: false }, NOON), { startsOn: TODAY, keepsPast: false });
});

test('frequency and weekdays always agree', () => {
  const all = [0, 1, 2, 3, 4, 5, 6];
  assert.deepEqual(resolveWeekdays({ frequency: 'daily' }), all);
  assert.deepEqual(resolveWeekdays({ frequency: 'weekly', weekdays: [2, 4] }), [2, 4]);
  assert.deepEqual(resolveWeekdays({ frequency: 'daily' }, [2, 4]), all);
  assert.deepEqual(resolveWeekdays({ frequency: 'weekly' }, [2, 4]), [2, 4]);
  assert.deepEqual(resolveWeekdays({}, [2, 4]), [2, 4]);
  assert.throws(() => resolveWeekdays({ frequency: 'weekly' }), { statusCode: 400 });
  assert.throws(() => resolveWeekdays({ frequency: 'weekly' }, all), { statusCode: 400 });
  assert.throws(() => resolveWeekdays({ frequency: 'daily', weekdays: [1] }), { statusCode: 400 });
});

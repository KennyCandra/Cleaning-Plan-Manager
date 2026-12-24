import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyResults, finishPhoto, isPending, isPendingFor, isSendable, isUnfinished, release, restoreQueue, setChecklist, setPhoto, startScan,
  type PhotoScan, type QueuedScan,
} from '../../mobile/src/sync/transitions';
import type { Scan, SyncResult } from '../../shared/api/types';

const start = (scanId: string) => startScan({ scanId, userId: 'u', qrToken: 'qr', scannedAt: '2026-01-15T08:00:00Z', room: null });
const ready = (scanId: string, photo: string | null = null) => release(setPhoto(start(scanId), photo));
const serverScan = (id: string) => ({ id, state: 'done' }) as Scan;
const created = (scanId: string): SyncResult => ({ scanId, status: 'created', scan: serverScan(scanId) });
const rejected = (scanId: string): SyncResult => ({ scanId, status: 'rejected', error: { statusCode: 404, error: 'Not Found', message: 'Unknown QR code' } });
const uploading = applyResults([ready('p', 'p.jpg')], [created('p')]).queue[0] as PhotoScan;

test('details can change until the scan is confirmed, the photo until it is sent', () => {
  const ticked = [{ label: 'Floor cleaned', done: true }];
  assert.deepEqual(setChecklist(start('a'), ticked).checklist, ticked);
  assert.deepEqual(setChecklist(ready('a'), ticked).checklist, []);
  assert.equal(setPhoto(ready('a'), 'late.jpg').photo, 'late.jpg');
  assert.equal(setPhoto(uploading, 'other.jpg').photo, 'p.jpg');
  assert.equal(release(uploading), uploading);
});

test('a batch is sorted by the answer to each scan', () => {
  const queue: QueuedScan[] = [ready('plain'), ready('photo', 'x.jpg'), ready('bad'), ready('unanswered'), start('open')];
  const next = applyResults(queue, [created('plain'), created('photo'), rejected('bad'), created('open')]);
  assert.deepEqual(next.queue.map((s) => [s.scanId, s.step]), [['photo', 'photo'], ['bad', 'rejected'], ['unanswered', 'scan'], ['open', 'details']]);
  assert.deepEqual(next.sent.map((s) => [s.scanId, s.photo]), [['plain', 'none']]);
  const bad = next.queue[1]!;
  assert.equal(bad.step === 'rejected' && bad.error, 'Unknown QR code');
});

test('only an accepted photo counts as attached', () => {
  assert.equal(finishPhoto(uploading, 'attached', serverScan('p')).photo, 'attached');
  const refused = finishPhoto(uploading, 'refused');
  assert.deepEqual([refused.step, refused.photo, refused.confirmed], ['sent', 'refused', uploading.confirmed]);
});

test('what each step waits for', () => {
  const steps = [start('a'), ready('a'), uploading, applyResults([ready('a')], [rejected('a')]).queue[0]!];
  assert.deepEqual(steps.map(isPending), [true, true, false, false]);
  assert.deepEqual(steps.map(isSendable), [false, true, true, false]);
  assert.deepEqual(steps.map(isUnfinished), [true, true, true, false]);
});

test('a queue saved by an older version loads without losing a scan', () => {
  const base = { userId: 'u', qrToken: 'qr', scannedAt: '2026-01-15T08:00:00Z', room: null, checklist: [], photo: null, error: null, confirmed: null };
  const old = [
    { ...base, scanId: 'details', step: 'details', photo: 'a.jpg' },
    { ...base, scanId: 'scan', step: 'scan' },
    { ...base, scanId: 'photo', step: 'photo', photo: 'b.jpg', confirmed: serverScan('photo') },
    { ...base, scanId: 'unconfirmed', step: 'photo', photo: 'c.jpg' },
    { ...base, scanId: 'rejected', step: 'rejected', error: 'Unknown QR code' },
    { ...base, scanId: 'unknown', step: 'something-else' },
  ];
  const restored = restoreQueue(old);
  assert.deepEqual(restored.map((s) => [s.scanId, s.step, s.photo]), [
    ['details', 'scan', 'a.jpg'],
    ['scan', 'scan', null],
    ['photo', 'photo', 'b.jpg'],
    ['unconfirmed', 'scan', 'c.jpg'],
    ['rejected', 'rejected', null],
    ['unknown', 'scan', null],
  ]);
  assert.deepEqual(restoreQueue(restored), restored);
});

test("yesterday's waiting scan does not count for today", () => {
  const room = (windowStart: string) => ({ scheduleId: 's', roomId: 'r', name: 'Kitchen', floor: 1, windowStart, windowEnd: windowStart });
  const waiting = { ...ready('a'), room: room('2026-01-15T06:00:00Z') };
  assert.equal(isPendingFor(waiting, room('2026-01-15T06:00:00Z')), true);
  assert.equal(isPendingFor(waiting, room('2026-01-16T06:00:00Z')), false);
  assert.equal(isPendingFor(waiting, { ...room('2026-01-15T06:00:00Z'), scheduleId: 'other' }), false);
  assert.equal(isPendingFor(ready('b'), room('2026-01-15T06:00:00Z')), false);
});

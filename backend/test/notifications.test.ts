import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DataSource } from 'typeorm';
import { localDay } from '../src/lib/time';
import { NotificationService } from '../src/modules/notifications/service';

const NOW = new Date('2026-12-23T12:00:00Z');
type Answer = 'ok' | 'down' | 'DeviceNotRegistered' | 'MessageRateExceeded';

/** Each phone's token is also its owner. Expo answers with whatever `answers` says at that moment. */
function setup(answers: Record<string, Answer>) {
  const claims = new Set<string>();
  const phones = new Set(Object.keys(answers));
  const sent: string[] = [];
  const state = { cleanupFails: false, closed: [] as unknown[] };
  const people = [...new Set([...phones].map((token) => token.split('-')[0]!))];

  const db = {
    async query(sql: string, params: unknown[]) {
      if (sql.includes('cleaning_occurrences')) {
        state.closed = params.slice(6);
        return people.map((staffId) => ({
          scheduleId: staffId, staffId, day: localDay(NOW), roomName: staffId, floor: 1, windowEnd: new Date(NOW.getTime() - 60_000),
        }));
      }
      if (sql.includes('from push_tokens where user_id')) return [...phones].map((token) => ({ token, userId: token.split('-')[0] }));
      if (sql.startsWith('insert into overdue_notices')) {
        const id = params[0] as string;
        if (claims.has(id)) return [];
        claims.add(id);
        return [{ schedule_id: id }];
      }
      if (sql.startsWith('delete from overdue_notices')) return void claims.delete(params[0] as string);
      if (sql.startsWith('delete from push_tokens')) {
        if (state.cleanupFails) throw new Error('database is down');
        return (params[0] as string[]).forEach((token) => phones.delete(token));
      }
      throw new Error(`Unexpected query: ${sql}`);
    },
  };
  const request = async (_url: unknown, init?: RequestInit) => {
    const tokens = (JSON.parse(String(init?.body)) as { to: string }[]).map((message) => message.to);
    if (tokens.some((token) => answers[token] === 'down')) return new Response('', { status: 503 });
    sent.push(...tokens.filter((token) => answers[token] === 'ok'));
    return Response.json({
      data: tokens.map((token) => (answers[token] === 'ok' ? { status: 'ok' } : { status: 'error', details: { error: answers[token] } })),
    });
  };
  const service = new NotificationService(db as unknown as DataSource, request as typeof fetch);
  /** Resolves to the problems that were reported. */
  const run = () => service.notifyOverdue(NOW).then(() => [], (err: AggregateError) => err.errors as Error[]);
  return { run, sent, phones, answers, state };
}

test('each cleaning is announced once', async () => {
  const { run, sent } = setup({ omar: 'ok', sara: 'ok' });
  assert.deepEqual([await run(), await run()], [[], []]);
  assert.deepEqual(sent, ['omar', 'sara']);
});

test('a failed push is retried and does not hold up the others', async () => {
  for (const failure of ['down', 'MessageRateExceeded'] as const) {
    const { run, sent, answers } = setup({ omar: failure, sara: 'ok' });
    assert.equal((await run()).length, 1);
    assert.deepEqual(sent, ['sara']);
    answers.omar = 'ok';
    assert.deepEqual(await run(), []);
    assert.deepEqual(sent, ['sara', 'omar']);
  }
});

test('a problem after sending is reported, but nobody is told twice', async () => {
  const cleanup = setup({ 'omar-1': 'ok', 'omar-2': 'DeviceNotRegistered' });
  cleanup.state.cleanupFails = true;
  assert.equal((await cleanup.run()).length, 1);
  assert.deepEqual(await cleanup.run(), []);
  assert.deepEqual(cleanup.sent, ['omar-1']);

  const partial = setup({ 'omar-1': 'ok', 'omar-2': 'MessageRateExceeded' });
  assert.match((await partial.run())[0]!.message, /1 of 2 phones: MessageRateExceeded/);
  assert.deepEqual(await partial.run(), []);
  assert.deepEqual(partial.sent, ['omar-1']);
});

test('a phone without the app is forgotten', async () => {
  const { run, phones } = setup({ 'omar-1': 'ok', 'omar-2': 'DeviceNotRegistered' });
  assert.deepEqual(await run(), []);
  assert.deepEqual([...phones], ['omar-1']);
});

test('only windows that closed in the last hour are looked up', async () => {
  const { run, state } = setup({ omar: 'ok' });
  await run();
  assert.deepEqual(state.closed, [new Date('2026-12-23T11:00:00Z'), NOW]);
});

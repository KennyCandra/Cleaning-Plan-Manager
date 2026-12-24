import type { DataSource } from 'typeorm';
import { query } from '../../lib/db';
import { listOccurrences, type Occurrence } from '../../lib/occurrences';
import { localClock, localDay } from '../../lib/time';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
/** The Android channel the phone app creates. */
const CHANNEL_ID = 'overdue-rooms';
/** After a longer outage, old windows are not announced any more. */
const MAX_AGE_MS = 60 * 60_000;

/** Expo's answer for a phone that no longer has the app. */
const APP_REMOVED = 'DeviceNotRegistered';

interface Ticket {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

interface Refusal {
  token: string;
  reason: string;
}

export class NotificationService {
  constructor(
    private readonly db: DataSource,
    private readonly request: typeof fetch = fetch,
  ) {}

  /** A phone belongs to whoever signed in on it last. */
  async register(userId: string, token: string): Promise<void> {
    await query(
      this.db,
      `insert into push_tokens (token, user_id) values ($1, $2) on conflict (token) do update set user_id = excluded.user_id`,
      [token, userId],
    );
  }

  async unregister(token: string): Promise<void> {
    await query(this.db, `delete from push_tokens where token = $1`, [token]);
  }

  async notifyOverdue(now = new Date()): Promise<void> {
    const today = localDay(now);
    const overdue = await listOccurrences(this.db, {
      from: today,
      to: today,
      states: ['overdue'],
      closed: { after: new Date(now.getTime() - MAX_AGE_MS), until: now },
    });
    if (overdue.length === 0) return;

    const phones = await query<{ userId: string; token: string }>(
      this.db,
      `select user_id as "userId", token from push_tokens where user_id = any ($1::uuid[])`,
      [overdue.map((o) => o.staffId)],
    );
    const problems: unknown[] = [];
    for (const o of overdue) {
      const tokens = phones.filter((p) => p.userId === o.staffId).map((p) => p.token);
      if (tokens.length > 0) await this.announce(o, tokens).catch((err: unknown) => problems.push(err));
    }
    if (problems.length > 0) throw new AggregateError(problems, 'Some overdue notifications had problems');
  }

  private async announce(o: Occurrence, tokens: string[]): Promise<void> {
    // Claimed first, so two API processes can't both announce it.
    const claimed = await query(
      this.db,
      `insert into overdue_notices (schedule_id, day) values ($1, $2) on conflict do nothing returning schedule_id`,
      [o.scheduleId, o.day],
    );
    if (claimed.length === 0) return;

    let refused: Refusal[];
    try {
      refused = await this.push(o, tokens);
    } catch (err) {
      // No phone got it: the next run may try again.
      await query(this.db, `delete from overdue_notices where schedule_id = $1 and day = $2`, [o.scheduleId, o.day]);
      throw err;
    }

    // From here on it counts as sent, so a problem below must not release the claim.
    const gone = refused.filter((r) => r.reason === APP_REMOVED).map((r) => r.token);
    if (gone.length > 0) await query(this.db, `delete from push_tokens where token = any ($1::text[])`, [gone]);
    const failed = refused.filter((r) => r.reason !== APP_REMOVED);
    if (failed.length > 0) throw new Error(`Expo refused ${failed.length} of ${tokens.length} phones: ${failed[0]!.reason}`);
  }

  /** Returns the phones Expo refused. Throws when none of them got it. */
  private async push(o: Occurrence, tokens: string[]): Promise<Refusal[]> {
    const response = await this.request(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(
        tokens.map((to) => ({
          to,
          title: `${o.roomName} is overdue`,
          body: `Floor ${o.floor}. The time window closed at ${localClock(o.windowEnd)}. You can still scan it today.`,
          sound: 'default',
          channelId: CHANNEL_ID,
        })),
      ),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Expo push failed with ${response.status}`);
    const { data } = (await response.json()) as { data: Ticket[] };
    const refused = tokens.flatMap((token, i): Refusal[] => {
      const ticket = data[i];
      return ticket?.status === 'ok' ? [] : [{ token, reason: ticket?.details?.error ?? ticket?.message ?? 'no answer' }];
    });
    const temporary = refused.find((r) => r.reason !== APP_REMOVED);
    if (temporary && refused.length === tokens.length) throw new Error(`Expo refused every phone: ${temporary.reason}`);
    return refused;
  }
}

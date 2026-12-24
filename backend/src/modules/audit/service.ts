import type { DataSource, EntityManager } from 'typeorm';
import { query, queryOne } from '../../lib/db';
import { conflict } from '../../lib/errors';
import { REVIEWABLE, type AuditProblem, type AuditVerifyDto, type ReviewBody, type ScanReview } from './schemas';

const MESSAGES: Record<AuditProblem, string> = {
  hash_mismatch: 'The log entry was changed after it was written',
  broken_link: 'A log entry before this one was removed or reordered',
  scan_missing: 'The scan of this log entry was deleted',
  scan_changed: 'The scan no longer matches its log entry',
  scan_not_logged: 'The scan has no log entry',
};

/** After this long, the whole log is checked again. */
const FULL_CHECK_EVERY_MS = 24 * 60 * 60_000;

interface Problem {
  type: AuditProblem;
  auditId: number | null;
  scanId: string;
}

/** Where the last check stopped. Everything up to `lastId` was checked, and only `brokenIds` and `unloggedScans` had a problem. */
interface Checkpoint {
  lastId: string;
  lastHash: string;
  brokenIds: string[];
  unloggedScans: string[];
  fullCheckAt: Date;
}

export class AuditService {
  constructor(private readonly db: DataSource) {}

  /** Checks the entries added since the last check, or all of them with `full`. */
  async verify({ full = false } = {}): Promise<AuditVerifyDto> {
    const verifiedAt = new Date();
    // One snapshot for all reads, so a scan arriving meanwhile can't look like a problem.
    const { checkpoint, result } = await this.db.transaction('REPEATABLE READ', async (tx) => {
      const last = full ? null : await readCheckpoint(tx);
      const fullCheckAt = last?.fullCheckAt ?? verifiedAt;
      const [broken, unlogged] = [await brokenEntries(tx, last ?? 'all'), await unloggedScans(tx, last)];
      const problems = [...broken.flatMap(({ type, auditId, scanId }) => (type ? [{ type, auditId, scanId }] : [])), ...unlogged].map(
        (problem) => ({ ...problem, message: MESSAGES[problem.type], canBeReviewed: REVIEWABLE.includes(problem.type) }),
      );
      const reviews = await query<ScanReview & { isTrusted: boolean }>(
        tx,
        `select v.scan_id as "scanId", v.is_trusted as "isTrusted", v.reason, p.name as "markedBy", v.marked_at as "markedAt"
           from scan_reviews() v join profiles p on p.id = v.marked_by
          order by v.entry_id`,
      );
      const [log] = await query<{ entries: number }>(tx, `select count(*)::int as entries from audit_log`);
      const head = await queryOne<{ id: string; hash: string }>(tx, `select id, hash from audit_log order by id desc limit 1`);

      return {
        checkpoint: head && {
          lastId: head.id,
          lastHash: head.hash,
          brokenIds: broken.map((entry) => String(entry.auditId)),
          unloggedScans: unlogged.map((scan) => scan.scanId),
          fullCheckAt,
        },
        result: {
          valid: problems.length === 0,
          entries: log!.entries,
          problems,
          distrusted: reviews.filter((review) => !review.isTrusted),
          trusted: reviews.filter((review) => review.isTrusted),
          headHash: head?.hash ?? null,
          verifiedAt,
          fullCheckAt,
        },
      };
    });
    if (checkpoint) await this.saveCheckpoint(checkpoint);
    return result;
  }

  /** Run often: it does nothing until the last full check is a day old. */
  async runDailyFullCheck(now = new Date()): Promise<void> {
    const last = await readCheckpoint(this.db);
    if (!last || now.getTime() - last.fullCheckAt.getTime() >= FULL_CHECK_EVERY_MS) await this.verify({ full: true });
  }

  /** A check that started from an older full check never replaces the result of a newer one. */
  private async saveCheckpoint(c: Checkpoint): Promise<void> {
    await this.db.query(
      `insert into audit_checkpoint as saved (last_id, last_hash, broken_ids, unlogged_scans, full_check_at) values ($1, $2, $3, $4, $5)
       on conflict (id) do update
         set last_id = excluded.last_id, last_hash = excluded.last_hash, broken_ids = excluded.broken_ids,
             unlogged_scans = excluded.unlogged_scans, full_check_at = excluded.full_check_at
       where saved.full_check_at < excluded.full_check_at
          or (saved.full_check_at = excluded.full_check_at and saved.last_id <= excluded.last_id)`,
      [c.lastId, c.lastHash, c.brokenIds, c.unloggedScans, c.fullCheckAt],
    );
  }

  /** The scan stops counting as a cleaning, and the check moves on to the other records. */
  distrust(adminId: string, body: ReviewBody): Promise<AuditVerifyDto> {
    return this.review(adminId, body, false);
  }

  /** Accepts the scan as it is now, for example when the employee showed that the room was cleaned. It counts as a cleaning. */
  trust(adminId: string, body: ReviewBody): Promise<AuditVerifyDto> {
    return this.review(adminId, body, true);
  }

  /** Allowed for a broken record, and to change an earlier decision. */
  private async review(adminId: string, { scanId, reason }: ReviewBody, isTrusted: boolean): Promise<AuditVerifyDto> {
    await this.db.transaction(async (tx) => {
      // Taken first, so the record can't get a new entry between the check and the review.
      await tx.query(`select pg_advisory_xact_lock(hashtext('audit_log'))`);
      const broken = await brokenEntries(tx, { scanId });
      if (!broken.some(({ type }) => type && REVIEWABLE.includes(type)) && !(await isReviewed(tx, scanId, !isTrusted))) {
        throw conflict(`Only a record that fails the audit check can be marked as ${isTrusted ? 'trusted' : 'not trusted'}`);
      }
      await tx.query(
        `select append_audit_entry($1, $2, $4, jsonb_build_object('reason', $3::text, 'fingerprint', scan_fingerprint($1, null)))`,
        [scanId, adminId, reason, isTrusted ? 'scan.trusted' : 'scan.distrusted'],
      );
    });
    return this.verify();
  }
}

/** Whether the review that applies to this scan has the given outcome. */
const isReviewed = async (tx: EntityManager, scanId: string, isTrusted: boolean) =>
  (await queryOne(tx, `select 1 from scan_reviews() where scan_id = $1 and is_trusted = $2`, [scanId, isTrusted])) !== null;

/** Null when there is none, or when its last entry is no longer in the log as it was. Then only a full check will do. */
const readCheckpoint = (db: DataSource | EntityManager) =>
  queryOne<Checkpoint>(
    db,
    `select c.last_id as "lastId", c.last_hash as "lastHash", c.broken_ids as "brokenIds",
            c.unlogged_scans as "unloggedScans", c.full_check_at as "fullCheckAt"
       from audit_checkpoint c join audit_log a on a.id = c.last_id and a.hash = c.last_hash`,
  );

/**
 * Entries that fail a check. `type` is null when an admin reviewed the problem.
 * After a checkpoint it reads the new entries, the ones that were broken, and those of reviewed scans.
 */
function brokenEntries(tx: EntityManager, scope: 'all' | Checkpoint | { scanId: string }) {
  const [where, params] =
    scope === 'all'
      ? ['true', []]
      : 'scanId' in scope
        ? ['a.scan_id = $1', [scope.scanId]]
        : [
            `a.id in (
               select id from audit_log where id > $1
               union select unnest($2::bigint[])
               union select e.id from audit_log e where e.scan_id in (select r.scan_id from audit_log r where r.action in ('scan.distrusted', 'scan.trusted'))
             )`,
            [scope.lastId, scope.brokenIds],
          ];
  return query<Omit<Problem, 'type'> & { type: AuditProblem | null }>(
    tx,
    `with entries as (
       select a.*,
              audit_hash(a.prev_hash, a.scan_id, a.actor_id, a.action, a.data, a.created_at) as expected_hash,
              coalesce((select p.hash from audit_log p where p.id < a.id order by p.id desc limit 1), repeat('0', 64)) as expected_prev,
              a.action not in ('scan.distrusted', 'scan.trusted') and not exists (
                select 1 from audit_log n where n.scan_id = a.scan_id and n.id > a.id and n.action not in ('scan.distrusted', 'scan.trusted')
              ) as is_latest
         from audit_log a
        where ${where}
     ),
     checked as (
       select e.id, e.scan_id,
              e.hash <> e.expected_hash as is_edited,
              e.prev_hash <> e.expected_prev as is_unlinked,
              s.id is null as is_missing,
              coalesce(e.is_latest and e.data <> scan_snapshot(s), false) as is_changed,
              coalesce(e.id < v.entry_id, false) as is_reviewed
         from entries e
         left join scans s on s.id = e.scan_id
         left join scan_reviews() v on v.scan_id = e.scan_id
     )
     select case when is_edited and not is_reviewed then 'hash_mismatch'
                 when is_unlinked then 'broken_link'
                 when is_missing then 'scan_missing'
                 when is_changed and not is_reviewed then 'scan_changed'
            end as type,
            id::int as "auditId", scan_id as "scanId"
       from checked
      where is_edited or is_unlinked or is_missing or is_changed
      order by id`,
    params,
  );
}

/** Scans without a log entry. The trigger logs every scan, so only a full check looks for new ones. */
const unloggedScans = (tx: EntityManager, last: Checkpoint | null) =>
  query<Problem>(
    tx,
    `select 'scan_not_logged' as type, null as "auditId", s.id as "scanId"
       from scans s
      where ($1::uuid[] is null or s.id = any ($1))
        and not exists (select 1 from audit_log a where a.scan_id = s.id)`,
    [last?.unloggedScans ?? null],
  );

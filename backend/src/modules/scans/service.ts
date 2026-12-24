import { IsNull, type DataSource } from 'typeorm';
import { Room, Scan } from '../../entities';
import { dayRange } from '../../lib/dates';
import { query } from '../../lib/db';
import { AppError, badRequest, conflict, errorBody, forbidden, notFound, type ErrorBody } from '../../lib/errors';
import { removeImage, signImages, uploadImage, type ImageFile } from '../../lib/images';
import { pageMeta } from '../../lib/schemas';
import { TIME_ZONE } from '../../lib/time';
import { BUCKETS } from '../../lib/supabase';
import type { AllScansQuery, CreateScanBody, ScanDto, SyncScansResponse } from './schemas';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const CLOCK_TOLERANCE_MS = 5 * 60_000;

type ScanRow = Omit<ScanDto, 'photoUrl' | 'isDelayedSync'> & { photoPath: string | null };

export class ScanService {
  constructor(private readonly db: DataSource) {}

  private get repo() {
    return this.db.getRepository(Scan);
  }

  async confirm(userId: string, body: CreateScanBody): Promise<{ created: boolean; scan: ScanDto }> {
    const status = await this.store(userId, body);
    return { created: status === 'created', scan: await this.get(body.scanId) };
  }

  /**
   * Same rules as a single scan, one result each, so one bad scan can't block the queue.
   * Unexpected errors fail the request: the app keeps its queue and can safely retry.
   */
  async sync(userId: string, bodies: CreateScanBody[]): Promise<SyncScansResponse> {
    type Outcome = { scanId: string } & ({ status: 'created' | 'duplicate' } | { status: 'rejected'; error: ErrorBody });
    const outcomes: Outcome[] = [];
    // One at a time: a batch may hold the same id twice, and the audit log takes one writer anyway.
    for (const body of bodies) {
      const { scanId } = body;
      try {
        outcomes.push({ scanId, status: await this.store(userId, body) });
      } catch (err) {
        if (!(err instanceof AppError) || err.statusCode >= 500) throw err;
        outcomes.push({ scanId, status: 'rejected', error: errorBody(err.statusCode, err.message) });
      }
    }

    // Read once everything is stored, so each state already takes the whole batch into account.
    const stored = [...new Set(outcomes.flatMap((o) => (o.status === 'rejected' ? [] : o.scanId)))];
    const scans = new Map((await this.getMany(stored)).map((scan) => [scan.id, scan]));
    return { results: outcomes.map((o) => (o.status === 'rejected' ? o : { ...o, scan: scans.get(o.scanId)! })) };
  }

  /** Idempotent on `scanId`: storing the same scan again changes nothing. */
  private async store(userId: string, body: CreateScanBody): Promise<'created' | 'duplicate'> {
    // Checked first, so a retry still succeeds if the QR code has changed since.
    if (await this.isAlreadyStored(userId, body.scanId)) return 'duplicate';

    const room = await this.db.getRepository(Room).findOneBy({ qrToken: body.qrToken });
    if (!room) throw notFound('Unknown QR code');
    // The phone's clock is all we have for an offline scan. It may be in the past, never in the future.
    if (body.scannedAt.getTime() > Date.now() + CLOCK_TOLERANCE_MS) throw badRequest('scannedAt is in the future');
    await this.requireAssignment(userId, room, body.scannedAt);

    const inserted = await query(
      this.db,
      `insert into scans (id, room_id, user_id, scanned_at, checklist) values ($1, $2, $3, $4, $5)
       on conflict (id) do nothing returning id`,
      [body.scanId, room.id, userId, body.scannedAt, JSON.stringify(body.checklist)],
    );
    if (inserted.length > 0) return 'created';
    // The same id arrived twice at the same moment. It must still be this person's.
    if (await this.isAlreadyStored(userId, body.scanId)) return 'duplicate';
    throw new Error(`Scan ${body.scanId} was neither inserted nor found`);
  }

  async addPhoto(userId: string, scanId: string, image: ImageFile): Promise<ScanDto> {
    const scan = await this.repo.findOneBy({ id: scanId, userId });
    if (!scan) throw notFound('Scan not found');
    if (scan.photoPath) return this.get(scanId); // retry after a lost response

    const path = await uploadImage(BUCKETS.scanPhotos, `${userId}/${scanId}`, image);
    const { affected } = await this.repo.update({ id: scanId, photoPath: IsNull() }, { photoPath: path });
    if (!affected) await removeImage(BUCKETS.scanPhotos, path); // a parallel upload won
    return this.get(scanId);
  }

  listMine(userId: string, q: { page: number; pageSize: number }) {
    return this.listAll({ ...q, staffId: userId });
  }

  async listAll(q: AllScansQuery) {
    const start = q.from ? dayRange(q.from).start : null;
    const end = q.to ? dayRange(q.to).end : null;
    const where = `($1::uuid is null or s.room_id = $1) and ($2::uuid is null or s.user_id = $2)
      and ($3::timestamptz is null or s.scanned_at >= $3) and ($4::timestamptz is null or s.scanned_at < $4)`;
    const params = [q.roomId ?? null, q.staffId ?? null, start, end];

    const [rows, [count]] = await Promise.all([
      this.selectRows(`${where} order by s.scanned_at desc, s.id limit $5 offset $6`, [
        ...params,
        q.pageSize,
        (q.page - 1) * q.pageSize,
      ]),
      query<{ total: number }>(this.db, `select count(*)::int as total from scans s where ${where}`, params),
    ]);
    return { items: await this.toDtos(rows), ...pageMeta(q.page, q.pageSize, count!.total) };
  }

  async get(id: string): Promise<ScanDto> {
    const [dto] = await this.getMany([id]);
    if (!dto) throw notFound('Scan not found');
    return dto;
  }

  private async getMany(ids: string[]): Promise<ScanDto[]> {
    return ids.length === 0 ? [] : this.toDtos(await this.selectRows('s.id = any ($1::uuid[])', [ids]));
  }

  /** `where` may use $1 to $n; the timezone goes last. */
  private selectRows(where: string, params: unknown[]): Promise<ScanRow[]> {
    const tz = `$${params.length + 1}`;
    return query<ScanRow>(
      this.db,
      `select s.id, s.room_id as "roomId", r.name as "roomName", r.floor,
              s.user_id as "staffId", p.name as "staffName",
              s.scanned_at as "scannedAt", s.synced_at as "syncedAt",
              coalesce(o.state, 'extra') as state, o.window_start as "windowStart", o.window_end as "windowEnd",
              s.checklist, s.photo_url as "photoPath", a.id::int as "auditId", a.hash as "auditHash"
         from scans s
         join rooms r on r.id = s.room_id
         join profiles p on p.id = s.user_id
         join audit_log a on a.scan_id = s.id and a.action = 'scan.created'
         -- The planned cleaning this scan completed, if any: it is on the scan's own day.
         left join lateral (
           select c.state, c.window_start, c.window_end
             from cleaning_occurrences((s.scanned_at at time zone ${tz})::date, (s.scanned_at at time zone ${tz})::date, ${tz}) c
            where c.scan_id = s.id
         ) o on true
        where ${where}`,
      [...params, TIME_ZONE],
    );
  }

  private async toDtos(rows: ScanRow[]): Promise<ScanDto[]> {
    const photoUrls = await signImages(BUCKETS.scanPhotos, rows.flatMap((r) => r.photoPath ?? []));
    return rows.map(({ photoPath, ...row }) => ({
      ...row,
      isDelayedSync: row.syncedAt.getTime() - row.scannedAt.getTime() > CLOCK_TOLERANCE_MS,
      photoUrl: photoPath ? (photoUrls.get(photoPath) ?? null) : null,
    }));
  }

  /** True when this person already stored the scan; a conflict when someone else did. */
  private async isAlreadyStored(userId: string, scanId: string): Promise<boolean> {
    const scan = await this.repo.findOneBy({ id: scanId });
    if (scan && scan.userId !== userId) throw conflict('This scan id is already in use');
    return scan !== null;
  }

  /** Checked for the day of the scan, so a late sync survives a change of schedule. */
  private async requireAssignment(userId: string, room: Room, scannedAt: Date): Promise<void> {
    const rows = await query(
      this.db,
      `select 1 from cleaning_schedules s
        where s.room_id = $1 and s.assigned_to = $2
          and ($3::timestamptz at time zone $4)::date >= s.active_from
          and (s.active_until is null or ($3::timestamptz at time zone $4)::date < s.active_until)
        limit 1`,
      [room.id, userId, scannedAt, TIME_ZONE],
    );
    if (rows.length === 0) throw forbidden(`${room.name} is not assigned to you`);
  }
}

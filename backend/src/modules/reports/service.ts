import type { DataSource } from 'typeorm';
import { Room } from '../../entities';
import { resolvePeriod } from '../../lib/dates';
import { addDays, localDay, TIME_ZONE } from '../../lib/time';
import { query } from '../../lib/db';
import { notFound } from '../../lib/errors';
import { listOccurrences } from '../../lib/occurrences';
import type { AuditService } from '../audit/service';
import { proofToCsv, proofToPdf, type ProofReport, type ProofRow } from './proof';
import type { KpiDto, OverdueDto, OverdueQuery, ProofQuery } from './schemas';

export class ReportService {
  constructor(
    private readonly db: DataSource,
    private readonly audit: AuditService,
  ) {}

  async overdue({ roomId, staffId, ...period }: OverdueQuery): Promise<OverdueDto> {
    const { from, to } = resolvePeriod(period);
    const rows = await listOccurrences(this.db, { from, to, roomId, staffId, states: ['overdue', 'missed'] });
    return { from, to, items: rows.reverse() };
  }

  async kpis(): Promise<KpiDto> {
    const day = localDay();
    const rows = await listOccurrences(this.db, { from: addDays(day, -7), to: day });
    return {
      day,
      today: rows.filter((o) => o.day === day),
      missedLast7Days: rows.filter((o) => o.state === 'missed').length,
    };
  }

  async exportProof(q: ProofQuery): Promise<{ filename: string; contentType: string; file: Buffer }> {
    const { from, to } = resolvePeriod(q);
    const room = await this.db.getRepository(Room).findOneBy({ id: q.roomId });
    if (!room) throw notFound('Room not found');

    const [rows, chain] = await Promise.all([this.proofRows(room.id, from, to), this.audit.verify()]);
    const distrusted = new Map(chain.distrusted.map((review) => [review.scanId, review]));
    const trusted = new Map(chain.trusted.map((review) => [review.scanId, review]));
    const report: ProofReport = {
      room,
      from,
      to,
      rows: rows.map(({ scanId, ...row }) => ({
        ...row,
        distrust: (scanId && distrusted.get(scanId)) || null,
        trust: (scanId && trusted.get(scanId)) || null,
      })),
      chain,
    };
    const filename = `proof_${slug(room.name)}_${from}_${to}.${q.format}`;

    return q.format === 'pdf'
      ? { filename, contentType: 'application/pdf', file: await proofToPdf(report) }
      : { filename, contentType: 'text/csv; charset=utf-8', file: Buffer.from(proofToCsv(report), 'utf8') };
  }

  /** Every planned cleaning of the room, plus the scans that completed none of them. */
  private proofRows(roomId: string, from: string, to: string) {
    return query<Omit<ProofRow, 'distrust' | 'trust'> & { scanId: string | null }>(
      this.db,
      `with planned as (
         select * from cleaning_occurrences($2, $3, $4) where room_id = $1
       ),
       lines as (
         select day, window_start, window_end, assigned_to as staff_id, state, scan_id from planned
         union all
         select (s.scanned_at at time zone $4)::date, null, null, s.user_id, 'extra', s.id
           from scans s
          where s.room_id = $1
            and (s.scanned_at at time zone $4)::date between $2 and $3
            and not exists (select 1 from planned p where p.scan_id = s.id)
       )
       select l.day::text as "day", l.window_start as "windowStart", l.window_end as "windowEnd",
              p.name as "staffName", l.state, l.scan_id as "scanId",
              s.scanned_at as "scannedAt", s.synced_at as "syncedAt", s.checklist,
              s.photo_url is not null as "hasPhoto", a.hash as "auditHash"
         from lines l
         join profiles p on p.id = l.staff_id
         left join scans s on s.id = l.scan_id
         left join audit_log a on a.scan_id = s.id and a.action = 'scan.created'
        order by l.day, coalesce(l.window_start, s.scanned_at)`,
      [roomId, from, to, TIME_ZONE],
    );
  }
}

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'room';

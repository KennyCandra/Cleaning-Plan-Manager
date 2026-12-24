import type { PlannedState } from '../../../shared/cleaning';
import { TIME_ZONE } from './time';
import type { DataSource, EntityManager } from 'typeorm';
import { query } from './db';

/** One planned cleaning: a schedule on one local day. */
export interface Occurrence {
  scheduleId: string;
  roomId: string;
  roomName: string;
  floor: number;
  staffId: string;
  staffName: string;
  day: string;
  windowStart: Date;
  windowEnd: Date;
  state: PlannedState;
  scanId: string | null;
  scannedAt: Date | null;
}

export interface OccurrenceFilter {
  from: string;
  to: string;
  roomId?: string;
  staffId?: string;
  states?: PlannedState[];
  /** Only windows that closed in this period. Postgres skips the others before it looks up their scans. */
  closed?: { after: Date; until: Date };
}

/** Reads `cleaning_occurrences()`, where the states are defined. */
export function listOccurrences(db: DataSource | EntityManager, f: OccurrenceFilter): Promise<Occurrence[]> {
  return query<Occurrence>(
    db,
    `select o.schedule_id as "scheduleId", o.room_id as "roomId", r.name as "roomName", r.floor,
            o.assigned_to as "staffId", p.name as "staffName", o.day::text as "day",
            o.window_start as "windowStart", o.window_end as "windowEnd",
            o.state, o.scan_id as "scanId", o.scanned_at as "scannedAt"
       from cleaning_occurrences($1, $2, $3) o
       join rooms r on r.id = o.room_id
       join profiles p on p.id = o.assigned_to
      where ($4::uuid is null or o.room_id = $4)
        and ($5::uuid is null or o.assigned_to = $5)
        and ($6::text[] is null or o.state = any ($6))
        and ($7::timestamptz is null or o.window_end > $7)
        and ($8::timestamptz is null or o.window_end <= $8)
      order by o.window_start, r.floor, r.name`,
    [f.from, f.to, TIME_ZONE, f.roomId ?? null, f.staffId ?? null, f.states ?? null, f.closed?.after ?? null, f.closed?.until ?? null],
  );
}

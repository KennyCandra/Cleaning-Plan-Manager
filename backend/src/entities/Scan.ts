import { Column, Entity, PrimaryColumn } from 'typeorm';

export interface ChecklistItem {
  label: string;
  done: boolean;
}

/** Append-only: a DB trigger rejects every change except adding the photo once. */
@Entity({ name: 'scans' })
export class Scan {
  /** Generated on the phone. */
  @PrimaryColumn('uuid')
  id: string;

  @Column('uuid', { name: 'room_id' })
  roomId: string;

  @Column('uuid', { name: 'user_id' })
  userId: string;

  @Column('timestamptz', { name: 'scanned_at' })
  scannedAt: Date;

  @Column('timestamptz', { name: 'synced_at', default: () => 'now()' })
  syncedAt: Date;

  @Column('jsonb', { default: [] })
  checklist: ChecklistItem[];

  /** Path in the private bucket. Clients get a signed URL made from it. */
  @Column('text', { name: 'photo_url', nullable: true })
  photoPath: string | null;
}

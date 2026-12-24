import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Profile } from './Profile';
import { Room } from './Room';

@Entity({ name: 'cleaning_schedules' })
export class CleaningSchedule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid', { name: 'room_id' })
  roomId: string;

  @ManyToOne(() => Room, (r) => r.schedules)
  @JoinColumn({ name: 'room_id' })
  room?: Room;

  @Column('uuid', { name: 'assigned_to' })
  assignedTo: string;

  @ManyToOne(() => Profile)
  @JoinColumn({ name: 'assigned_to' })
  assignee?: Profile;

  @Column('int', { array: true })
  weekdays: number[];

  @Column('time', { name: 'window_start' })
  windowStart: string;

  @Column('time', { name: 'window_end' })
  windowEnd: string;

  @Column('date', { name: 'active_from' })
  activeFrom: string;

  @Column('date', { name: 'active_until', nullable: true })
  activeUntil: string | null;

  /** Set on a closed past version: the id of the live schedule. */
  @Column('uuid', { name: 'version_of', nullable: true })
  versionOf: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

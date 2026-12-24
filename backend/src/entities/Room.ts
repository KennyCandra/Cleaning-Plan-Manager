import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { CleaningSchedule } from './CleaningSchedule';

@Entity({ name: 'rooms' })
export class Room {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('text')
  name: string;

  @Column('int')
  floor: number;

  /** The QR code's content. Secret: only admins may read it. */
  @Column('text', { name: 'qr_token' })
  qrToken: string;

  @Column('boolean', { name: 'is_active', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @OneToMany(() => CleaningSchedule, (s) => s.room)
  schedules?: CleaningSchedule[];
}

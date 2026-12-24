import { createHash, randomBytes } from 'node:crypto';
import { In, type DataSource, type EntityManager } from 'typeorm';
import { Room } from '../../entities';
import { localDay } from '../../lib/time';
import { notFound } from '../../lib/errors';
import { listOccurrences } from '../../lib/occurrences';
import { scheduleToDto, type ScheduleService } from '../schedules/service';
import type { CreateRoomBody, MyRoomDto, RoomDto, UpdateRoomBody } from './schemas';

/** 192 random bits: can't be guessed, and short enough for a QR code that scans easily. */
export const newQrToken = () => randomBytes(24).toString('base64url');

function toDto(room: Room): RoomDto {
  return {
    id: room.id,
    name: room.name,
    floor: room.floor,
    qrToken: room.qrToken,
    isActive: room.isActive,
    createdAt: room.createdAt,
    schedules: (room.schedules ?? []).map(scheduleToDto),
  };
}

export class RoomService {
  constructor(
    private readonly db: DataSource,
    private readonly schedules: ScheduleService,
  ) {}

  async listMine(userId: string): Promise<MyRoomDto[]> {
    const today = localDay();
    const occurrences = await listOccurrences(this.db, { from: today, to: today, staffId: userId });
    if (occurrences.length === 0) return [];

    const rooms = await this.db
      .getRepository(Room)
      .find({ select: { id: true, qrToken: true }, where: { id: In([...new Set(occurrences.map((o) => o.roomId))]) } });
    const tokens = new Map(rooms.map((r) => [r.id, r.qrToken]));
    return occurrences.map((o) => ({
      scheduleId: o.scheduleId,
      roomId: o.roomId,
      name: o.roomName,
      floor: o.floor,
      windowStart: o.windowStart,
      windowEnd: o.windowEnd,
      state: o.state,
      scannedAt: o.scannedAt,
      qrTokenHash: createHash('sha256').update(tokens.get(o.roomId)!).digest('hex'),
    }));
  }

  async listAll(): Promise<RoomDto[]> {
    return (await this.withSchedules(this.db.manager).getMany()).map(toDto);
  }

  async create(body: CreateRoomBody): Promise<RoomDto> {
    const repo = this.db.getRepository(Room);
    return toDto(await repo.save(repo.create({ ...body, qrToken: newQrToken() })));
  }

  update(id: string, { regenerateQr, ...fields }: UpdateRoomBody): Promise<RoomDto> {
    return this.db.transaction(async (tx) => {
      const room = await tx.findOne(Room, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!room) throw notFound('Room not found');

      if (fields.isActive === false && room.isActive) await this.schedules.deactivateAllForRoom(tx, id);
      tx.merge(Room, room, fields);
      if (regenerateQr) room.qrToken = newQrToken();
      await tx.save(room);

      return toDto(await this.withSchedules(tx).where('r.id = :id', { id }).getOneOrFail());
    });
  }

  /** Rooms with their live schedules; closed past versions are left out. */
  private withSchedules(db: EntityManager) {
    return db
      .createQueryBuilder(Room, 'r')
      .leftJoinAndSelect('r.schedules', 's', 's.version_of is null')
      .leftJoinAndSelect('s.assignee', 'p')
      .orderBy('r.floor', 'ASC')
      .addOrderBy('r.name', 'ASC')
      .addOrderBy('s.window_start', 'ASC');
  }
}

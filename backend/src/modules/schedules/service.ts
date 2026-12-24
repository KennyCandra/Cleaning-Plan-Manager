import { IsNull, type DataSource, type EntityManager } from 'typeorm';
import { CleaningSchedule, Profile, Room } from '../../entities';
import { localDay } from '../../lib/time';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { frequencyOf } from '../../../../shared/cleaning';
import { listOccurrences } from '../../lib/occurrences';
import type { CreateScheduleBody, ScheduleDto, UpdateScheduleBody } from './schemas';
import { firstOpenDay, planVersion, resolveWeekdays } from './versions';

const hhmm = (time: string) => time.slice(0, 5);

/** Requires the `assignee` relation. */
export function scheduleToDto(s: CleaningSchedule): ScheduleDto {
  return {
    id: s.id,
    roomId: s.roomId,
    assignedTo: { id: s.assignedTo, name: s.assignee!.name },
    frequency: frequencyOf(s.weekdays),
    weekdays: s.weekdays,
    windowStart: hhmm(s.windowStart),
    windowEnd: hhmm(s.windowEnd),
    isActive: s.activeUntil === null,
    activeFrom: s.activeFrom,
  };
}

export class ScheduleService {
  constructor(private readonly db: DataSource) {}

  create(roomId: string, body: CreateScheduleBody): Promise<ScheduleDto> {
    return this.db.transaction(async (tx) => {
      // Shared lock: the room can't be deactivated while a schedule is being added.
      const room = await tx.findOne(Room, { where: { id: roomId }, lock: { mode: 'pessimistic_read' } });
      if (!room) throw notFound('Room not found');
      if (!room.isActive) throw conflict('This room is inactive');

      const schedule = tx.create(CleaningSchedule, {
        roomId,
        assignedTo: body.assignedTo,
        assignee: await this.requireStaff(tx, body.assignedTo),
        weekdays: resolveWeekdays(body),
        windowStart: body.windowStart,
        windowEnd: body.windowEnd,
        activeFrom: firstOpenDay(body.windowEnd),
        activeUntil: null,
      });
      return scheduleToDto(await tx.save(schedule));
    });
  }

  update(id: string, body: UpdateScheduleBody): Promise<ScheduleDto> {
    return this.db.transaction(async (tx) => {
      const schedule = await this.lockLive(tx, id);
      if (!schedule) throw notFound('Schedule not found');
      if (body.isActive && !(await tx.existsBy(Room, { id: schedule.roomId, isActive: true }))) {
        throw conflict('This room is inactive');
      }
      return scheduleToDto(await this.startNewVersion(tx, schedule, body));
    });
  }

  /** Used when a room is deactivated. */
  async deactivateAllForRoom(tx: EntityManager, roomId: string): Promise<void> {
    const live = await tx.findBy(CleaningSchedule, { roomId, versionOf: IsNull(), activeUntil: IsNull() });
    for (const { id } of live) {
      const schedule = await this.lockLive(tx, id);
      if (schedule) await this.startNewVersion(tx, schedule, { isActive: false });
    }
  }

  /**
   * Applies a change without rewriting history: the days already planned are kept as a
   * closed copy, and the live row, which keeps its id, starts over from `startsOn`.
   * Otherwise, moving a window would turn last week's valid cleanings into missed ones.
   */
  private async startNewVersion(tx: EntityManager, schedule: CleaningSchedule, change: UpdateScheduleBody) {
    const closed = { ...schedule };

    if (change.assignedTo) {
      schedule.assignee = await this.requireStaff(tx, change.assignedTo);
      schedule.assignedTo = change.assignedTo;
    }
    schedule.weekdays = resolveWeekdays(change, schedule.weekdays);
    schedule.windowStart = change.windowStart ?? schedule.windowStart;
    schedule.windowEnd = change.windowEnd ?? schedule.windowEnd;

    const wasActive = closed.activeUntil === null;
    const isActive = change.isActive ?? wasActive;
    const { startsOn, keepsPast } = planVersion({
      wasActive,
      activeFrom: closed.activeFrom,
      isTodaySettled: await this.isTodaySettled(tx, closed),
      isActive,
      windowEnd: schedule.windowEnd,
    });

    schedule.activeFrom = startsOn;
    schedule.activeUntil = isActive ? null : startsOn;
    await tx.save(schedule);

    if (keepsPast) {
      await tx.insert(CleaningSchedule, {
        roomId: closed.roomId,
        assignedTo: closed.assignedTo,
        weekdays: closed.weekdays,
        windowStart: closed.windowStart,
        windowEnd: closed.windowEnd,
        activeFrom: closed.activeFrom,
        activeUntil: startsOn,
        versionOf: schedule.id,
      });
    }
    return schedule;
  }

  /** True once today's cleaning is done or overdue: from then on it belongs to the record. */
  private async isTodaySettled(tx: EntityManager, schedule: CleaningSchedule): Promise<boolean> {
    const today = localDay();
    const occurrences = await listOccurrences(tx, {
      from: today,
      to: today,
      roomId: schedule.roomId,
      staffId: schedule.assignedTo,
    });
    return occurrences.some((o) => o.scheduleId === schedule.id && o.state !== 'due');
  }

  private async lockLive(tx: EntityManager, id: string): Promise<CleaningSchedule | null> {
    const schedule = await tx.findOne(CleaningSchedule, {
      where: { id, versionOf: IsNull() },
      lock: { mode: 'pessimistic_write' },
    });
    if (schedule) schedule.assignee = await tx.findOneByOrFail(Profile, { id: schedule.assignedTo });
    return schedule;
  }

  private async requireStaff(tx: EntityManager, id: string): Promise<Profile> {
    const profile = await tx.findOneBy(Profile, { id, role: 'staff' });
    if (!profile) throw badRequest('assignedTo must be a staff member');
    return profile;
  }
}

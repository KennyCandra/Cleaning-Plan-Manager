/**
 * Demo data: 1 admin, 4 staff, 12 rooms on 2 floors with schedules, and one week of scans
 * (late ones, offline ones and missed cleanings included).
 *
 * WARNING: deletes every room, schedule, scan and audit entry, and recreates the demo users.
 *
 *   npm run seed
 */
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { env } from './config/env';
import { AppDataSource } from './data-source';
import { CleaningSchedule, Profile, Room, Scan, type UserRole } from './entities';
import { CHECKLIST } from '../../shared/checklist';
import { addDays, EVERY_DAY, localClock, localDay } from './lib/time';
import { listOccurrences } from './lib/occurrences';
import { supabaseAdmin } from './lib/supabase';
import { newQrToken } from './modules/rooms/service';

const USERS: Array<{ email: string; name: string; role: UserRole }> = [
  { email: 'admin@demo.com', name: 'Nour Admin', role: 'admin' },
  { email: 'staff@demo.com', name: 'Omar Hassan', role: 'staff' },
  { email: 'sara@demo.com', name: 'Sara Mostafa', role: 'staff' },
  { email: 'youssef@demo.com', name: 'Youssef Adel', role: 'staff' },
  { email: 'mariam@demo.com', name: 'Mariam Khaled', role: 'staff' },
];
/** Account used live in the demo: always has one room that can be scanned right now. */
const DEMO_STAFF = 'staff@demo.com';
const DEMO_ROOM = 'Kitchen';

const WORKDAYS = [0, 1, 2, 3, 4]; // Sunday to Thursday

type Plan = [staff: string, start: string, end: string, weekdays?: number[]];
const ROOMS: Array<{ name: string; floor: number; plans: Plan[] }> = [
  { name: 'Reception', floor: 1, plans: [['staff@demo.com', '07:00', '09:00'], ['staff@demo.com', '16:00', '18:00']] },
  { name: 'Lobby Restrooms', floor: 1, plans: [['staff@demo.com', '09:00', '10:30']] },
  { name: DEMO_ROOM, floor: 1, plans: [] }, // scheduled around the current time, see below
  { name: 'Staff Lounge', floor: 1, plans: [['sara@demo.com', '13:00', '15:00']] },
  { name: 'Storage Room', floor: 1, plans: [['sara@demo.com', '10:00', '12:00', [0, 3]]] },
  { name: 'Meeting Room Nile', floor: 1, plans: [['staff@demo.com', '12:00', '14:00', WORKDAYS]] },
  { name: 'Open Office', floor: 2, plans: [['youssef@demo.com', '07:00', '09:00']] },
  { name: 'Meeting Room Giza', floor: 2, plans: [['youssef@demo.com', '09:00', '11:00', WORKDAYS]] },
  { name: 'Meeting Room Luxor', floor: 2, plans: [['mariam@demo.com', '11:00', '13:00', WORKDAYS]] },
  { name: 'Restrooms East', floor: 2, plans: [['mariam@demo.com', '08:00', '10:00'], ['mariam@demo.com', '15:00', '17:00']] },
  { name: 'Restrooms West', floor: 2, plans: [['youssef@demo.com', '14:00', '16:00']] },
  { name: 'Manager Office', floor: 2, plans: [['sara@demo.com', '17:00', '19:00', WORKDAYS]] },
];
const PAST_DAYS = 7;

// Deterministic PRNG so every seed run tells the same story.
let rngState = 20261220;
function rand(): number {
  rngState = (rngState * 1664525 + 1013904223) % 2 ** 32;
  return rngState / 2 ** 32;
}
const between = (min: number, max: number) => Math.round(min + rand() * (max - min));
const plusMinutes = (d: Date, n: number) => new Date(d.getTime() + n * 60_000);

async function resetData() {
  await AppDataSource.transaction(async (tx) => {
    // The tables are append-only, so the demo reset has to switch the guards off explicitly.
    await tx.query(`alter table audit_log disable trigger audit_log_append_only`);
    await tx.query(`alter table scans disable trigger scans_append_only`);
    await tx.query(`truncate overdue_notices, audit_checkpoint, audit_log, scans, cleaning_schedules, rooms restart identity`);
    await tx.query(`alter table audit_log enable trigger audit_log_append_only`);
    await tx.query(`alter table scans enable trigger scans_append_only`);
  });

  const emails = new Set(USERS.map((u) => u.email));
  const { data, error } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  for (const user of data.users) {
    if (!user.email || !emails.has(user.email)) continue;
    const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(user.id);
    if (deleteError) throw deleteError;
  }
}

async function createUsers(password: string): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const u of USERS) {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: u.email,
      password,
      email_confirm: true,
      user_metadata: { name: u.name },
    });
    if (error || !data.user) throw error ?? new Error(`Could not create ${u.email}`);
    // The profile row is created by the `on_auth_user_created` trigger.
    await AppDataSource.getRepository(Profile).update({ id: data.user.id }, { role: u.role });
    ids.set(u.email, data.user.id);
  }
  return ids;
}

/** A window that is open now and for two more hours, kept inside the current day. */
function windowAroundNow(): [start: string, end: string] {
  const hour = Number(localClock().slice(0, 2));
  const pad = (h: number) => String(h).padStart(2, '0');
  return [`${pad(Math.max(0, hour - 1))}:00`, hour >= 21 ? '23:59' : `${pad(hour + 3)}:00`];
}

async function createRooms(tx: EntityManager, userIds: Map<string, string>) {
  const activeFrom = addDays(localDay(), -PAST_DAYS);
  for (const { name, floor, plans } of ROOMS) {
    const room = await tx.save(tx.create(Room, { name, floor, qrToken: newQrToken() }));
    const all: Plan[] = name === DEMO_ROOM ? [[DEMO_STAFF, ...windowAroundNow()]] : plans;
    for (const [staff, windowStart, windowEnd, weekdays] of all) {
      await tx.insert(CleaningSchedule, {
        roomId: room.id,
        assignedTo: userIds.get(staff)!,
        weekdays: weekdays ?? [...EVERY_DAY],
        windowStart,
        windowEnd,
        activeFrom,
        activeUntil: null,
      });
    }
  }
}

async function createScans(tx: EntityManager) {
  const today = localDay();
  const yesterday = addDays(today, -1);
  const now = new Date();
  const planned = await listOccurrences(tx, { from: addDays(today, -PAST_DAYS), to: today });

  const scans: Array<Pick<Scan, 'id' | 'roomId' | 'userId' | 'scannedAt' | 'syncedAt' | 'checklist'>> = [];
  let overdueLeft = 1; // leave one closed window of today unscanned
  for (const o of planned) {
    if (o.day === today) {
      if (o.windowEnd > now) continue;
      if (overdueLeft-- > 0) continue;
    }
    // Always one missed cleaning yesterday, plus a few random ones.
    if (o.day === yesterday && o.roomName === 'Restrooms West') continue;
    const roll = rand();
    if (o.day !== today && roll < 0.05) continue;

    const late = roll > 0.9;
    const length = (o.windowEnd.getTime() - o.windowStart.getTime()) / 60_000;
    const scannedAt = late ? plusMinutes(o.windowEnd, between(5, 40)) : plusMinutes(o.windowStart, between(5, length - 10));
    const offline = rand() < 0.12;
    const syncedAt = offline ? plusMinutes(scannedAt, between(15, 90)) : plusMinutes(scannedAt, 0.05);
    if (syncedAt > now) continue;

    scans.push({
      id: randomUUID(),
      roomId: o.roomId,
      userId: o.staffId,
      scannedAt,
      syncedAt,
      checklist: CHECKLIST.map((label) => ({ label, done: rand() > 0.06 })),
    });
  }

  // In the order they reached the server, because each one extends the audit chain.
  scans.sort((a, b) => a.syncedAt.getTime() - b.syncedAt.getTime());
  for (const scan of scans) await tx.insert(Scan, scan);
}

async function main() {
  const password = env.SEED_PASSWORD;
  if (!password) throw new Error('Set SEED_PASSWORD in .env first');
  await AppDataSource.initialize();
  console.log('Resetting demo data…');
  await resetData();
  const userIds = await createUsers(password);
  await AppDataSource.transaction(async (tx) => {
    await createRooms(tx, userIds);
    await createScans(tx);
  });

  const today = localDay();
  const all = await listOccurrences(AppDataSource, { from: addDays(today, -PAST_DAYS), to: today });
  const count = (state: string) => all.filter((o) => o.state === state).length;
  await AppDataSource.destroy();

  console.log('\nSeed complete:', {
    rooms: ROOMS.length,
    done: count('done'),
    late: count('late'),
    missed: count('missed'),
    overdueToday: count('overdue'),
    dueToday: count('due'),
  });
  console.log(`\nLogins (password: ${password})`);
  for (const u of USERS) console.log(`  ${u.role.padEnd(6)} ${u.email}`);
  console.log(`\n${DEMO_STAFF} can scan "${DEMO_ROOM}" now.`);
}

main().catch(async (err) => {
  console.error(err);
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
  process.exit(1);
});

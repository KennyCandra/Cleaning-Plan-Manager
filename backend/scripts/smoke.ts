/**
 * End-to-end checks against a running API. Seed first; it changes the demo data.
 *   npm run seed && npm run smoke
 */
import 'dotenv/config';
import { createHash, randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { localClock, TIME_ZONE, TIME_ZONE_CITY } from '../src/lib/time';

const API = process.env.API ?? `http://127.0.0.1:${process.env.PORT ?? 3001}`;
const SUPABASE_URL = process.env.SUPABASE_URL!;
const ANON_KEY = process.env.SUPABASE_ANON_KEY!;
const PASSWORD = process.env.SEED_PASSWORD!;

let passed = 0;
let failed = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const actualText = JSON.stringify(actual);
  const expectedText = JSON.stringify(expected);
  if (actualText === expectedText) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.log(`  ✗ ${name}: expected ${expectedText}, got ${actualText}`);
  }
}

async function call(token: string | null, method: string, path: string, body?: unknown) {
  const res = await fetch(API + path, {
    method,
    headers: {
      ...(token && { authorization: `Bearer ${token}` }),
      ...(body !== undefined && { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data: any = text;
  try {
    data = JSON.parse(text);
  } catch {}
  return { status: res.status, data, headers: res.headers };
}
const login = async (email: string): Promise<string> =>
  (await call(null, 'POST', '/auth/login', { email, password: PASSWORD })).data.session.accessToken;

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);
const scan = (qrToken: string, scannedAt = new Date(), scanId: string = randomUUID()) => ({
  scanId,
  qrToken,
  scannedAt: scannedAt.toISOString(),
  checklist: [{ label: 'Floor cleaned', done: true }],
});

async function main() {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();

  console.log('Auth and roles');
  check('health', (await call(null, 'GET', '/health')).status, 200);
  const bad = await call(null, 'POST', '/auth/login', { email: 'staff@demo.com', password: 'wrong' });
  check('bad password → 401 in the error format', [bad.status, Object.keys(bad.data).sort()], [401, ['error', 'message', 'statusCode']]);
  check('invalid body → 400', (await call(null, 'POST', '/auth/login', { email: 'x' })).status, 400);
  const staff = await login('staff@demo.com');
  const sara = await login('sara@demo.com');
  const admin = await login('admin@demo.com');
  check('staff role', (await call(staff, 'GET', '/auth/me')).data.role, 'staff');
  check('admin role', (await call(admin, 'GET', '/auth/me')).data.role, 'admin');
  const adminRoutes: Array<[string, string]> = [
    ['GET', '/rooms'], ['POST', '/rooms'], ['PATCH', `/rooms/${randomUUID()}`], ['POST', `/rooms/${randomUUID()}/schedules`],
    ['PATCH', `/schedules/${randomUUID()}`], ['GET', '/scans'], ['GET', '/reports/kpis'], ['GET', '/reports/overdue'],
    ['GET', '/reports/proof'], ['GET', '/audit/verify'], ['POST', '/audit/distrust'], ['POST', '/audit/trust'], ['GET', '/staff'],
  ];
  // Valid bodies, so a 403 can only come from the role check.
  const review = { scanId: randomUUID(), reason: 'Not real' };
  const bodies: Record<string, unknown> = { '/rooms': { name: 'X', floor: 1 }, '/audit/distrust': review, '/audit/trust': review };
  const asStaff = await Promise.all(
    adminRoutes.map(([m, p]) =>
      call(staff, m, p === '/reports/proof' ? `${p}?roomId=${randomUUID()}&format=csv` : p,
        m === 'GET' ? undefined : bodies[p] ?? (p.endsWith('/schedules')
          ? { assignedTo: randomUUID(), frequency: 'daily', windowStart: '08:00', windowEnd: '09:00' }
          : { isActive: true })),
    ),
  );
  check('staff → 403 on every admin route', asStaff.map((r) => r.status), adminRoutes.map(() => 403));
  const anonymous = await Promise.all(['/rooms/my', '/scans/my', '/rooms', '/auth/me'].map((p) => call(null, 'GET', p)));
  check('no token → 401', anonymous.map((r) => r.status), [401, 401, 401, 401]);

  console.log('Scans');
  const rooms: any[] = (await call(admin, 'GET', '/rooms')).data;
  const kitchen = rooms.find((r) => r.name === 'Kitchen');
  const lounge = rooms.find((r) => r.name === 'Staff Lounge');
  const myRoom = async (id: string) => (await call(staff, 'GET', '/rooms/my')).data.find((r: any) => r.roomId === id);
  const before = await myRoom(kitchen.id);
  check('demo room is due', before.state, 'due');
  check('staff gets the token hash, not the token',
    [before.qrTokenHash === createHash('sha256').update(kitchen.qrToken).digest('hex'), JSON.stringify(before).includes(kitchen.qrToken)], [true, false]);

  const first = scan(kitchen.qrToken);
  const created = await call(staff, 'POST', '/scans', first);
  check('scan → 201, on time', [created.status, created.data.state, created.data.id === first.scanId], [201, 'done', true]);
  check('room is done', (await myRoom(kitchen.id)).state, 'done');
  const retry = await call(staff, 'POST', '/scans', first);
  check('same scan again → 200, existing scan', [retry.status, retry.data.syncedAt === created.data.syncedAt], [200, true]);
  check("someone else's scan id → 409", (await call(sara, 'POST', '/scans', first)).status, 409);
  check('unknown QR → 404', (await call(staff, 'POST', '/scans', scan('nope'))).status, 404);
  check('unassigned room → 403', (await call(staff, 'POST', '/scans', scan(lounge.qrToken))).status, 403);
  check('future time → 400', (await call(staff, 'POST', '/scans', scan(kitchen.qrToken, daysAgo(-1)))).status, 400);

  const offline = scan(kitchen.qrToken, new Date(Date.now() - 20 * 60_000));
  const unrelatedQr = scan('x'.repeat(4000));
  const sync = await call(staff, 'POST', '/scans/sync', { scans: [first, unrelatedQr, offline, offline] });
  check('sync: one result each, a bad scan blocks nothing', sync.data.results?.map((r: any) => r.status), ['duplicate', 'rejected', 'created', 'duplicate']);
  check('offline scan is flagged', sync.data.results?.[2].scan.isDelayedSync, true);
  const racing = scan(kitchen.qrToken);
  const race = await Promise.all(Array.from({ length: 8 }, () => call(staff, 'POST', '/scans', racing)));
  check('8 identical requests at once → 1 created', race.map((r) => r.status).sort(), [200, 200, 200, 200, 200, 200, 200, 201]);
  const parallel = await Promise.all(Array.from({ length: 8 }, () => call(staff, 'POST', '/scans', scan(kitchen.qrToken))));
  check('8 different scans at once → all created', parallel.every((r) => r.status === 201), true);

  console.log('Photo and history');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const upload = async (token: string, type: string, data: Buffer = png) => {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(data)], { type }), 'photo');
    const res = await fetch(`${API}/scans/${first.scanId}/photo`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: form });
    return { status: res.status, data: (await res.json()) as any };
  };
  check('wrong file type → 400', (await upload(staff, 'text/plain')).status, 400);
  check('over 5 MB → 413', (await upload(staff, 'image/png', Buffer.alloc(6 * 1024 * 1024))).status, 413);
  check("photo on someone else's scan → 404", (await upload(sara, 'image/png')).status, 404);
  const photo = await upload(staff, 'image/png');
  const signed = new URL(photo.data.photoUrl);
  check('photo → 200, signed URL opens', [photo.status, (await fetch(SUPABASE_URL + signed.pathname + signed.search)).status], [200, 200]);
  check('without the signature it does not', (await fetch(SUPABASE_URL + signed.pathname)).ok, false);
  check('photo retry → 200', (await upload(staff, 'image/png')).status, 200);
  const mine = (await call(staff, 'GET', '/scans/my?pageSize=5')).data;
  check('my history is paginated, only mine', [mine.items.length, new Set(mine.items.map((s: any) => s.staffName)).size, mine.totalPages > 1], [5, 1, true]);

  console.log('Rooms and schedules');
  const saraId = (await call(sara, 'GET', '/auth/me')).data.id;
  const room = (await call(admin, 'POST', '/rooms', { name: 'Smoke Test Room', floor: 2 })).data;
  check('duplicate name on a floor → 409', (await call(admin, 'POST', '/rooms', { name: 'smoke test room', floor: 2 })).status, 409);
  const body = { assignedTo: saraId, frequency: 'daily', windowStart: '00:00', windowEnd: '23:59' };
  const schedule = await call(admin, 'POST', `/rooms/${room.id}/schedules`, body);
  check('schedule → 201', [schedule.status, schedule.data.frequency, schedule.data.weekdays.length, schedule.data.windowEnd, schedule.data.isActive], [201, 'daily', 7, '23:59', true]);
  check('overlapping schedule → 409', (await call(admin, 'POST', `/rooms/${room.id}/schedules`, { ...body, windowStart: '10:00' })).status, 409);
  check('window ends before it starts → 400', (await call(admin, 'POST', `/rooms/${room.id}/schedules`, { ...body, windowStart: '12:00', windowEnd: '11:00' })).status, 400);
  check('weekly without days → 400', (await call(admin, 'POST', `/rooms/${room.id}/schedules`, { ...body, frequency: 'weekly' })).status, 400);
  const renewed = (await call(admin, 'PATCH', `/rooms/${room.id}`, { regenerateQr: true })).data;
  check('regenerate QR → new token', renewed.qrToken !== room.qrToken, true);
  check('old QR → 404, new QR → 201',
    [(await call(sara, 'POST', '/scans', scan(room.qrToken))).status, (await call(sara, 'POST', '/scans', scan(renewed.qrToken))).status], [404, 201]);

  const nile = rooms.find((r) => r.name === 'Reception').schedules[0];
  const history = async () => (await db.query(
    `select day::text, state, window_start from cleaning_occurrences(current_date - 7, current_date - 1, $2) where schedule_id = $1 order by day`, [nile.id, TIME_ZONE])).rows;
  const past = await history();
  const moved = await call(admin, 'PATCH', `/schedules/${nile.id}`, { windowStart: '05:00', windowEnd: '06:00' });
  check('moved schedule keeps its id', [moved.status, moved.data.id, moved.data.windowStart], [200, nile.id, '05:00']);
  check('moving a schedule leaves the past unchanged', [past.length > 0, await history()], [true, JSON.parse(JSON.stringify(past))]);
  const off = (await call(admin, 'PATCH', `/schedules/${nile.id}`, { isActive: false })).data;
  const on = (await call(admin, 'PATCH', `/schedules/${nile.id}`, { isActive: true })).data;
  check('deactivate, then reactivate', [off.isActive, on.isActive, await history()], [false, true, JSON.parse(JSON.stringify(past))]);
  const closed = (await call(admin, 'PATCH', `/rooms/${room.id}`, { isActive: false })).data;
  check('deactivating a room deactivates its schedules', [closed.isActive, closed.schedules.map((s: any) => s.isActive)], [false, [false]]);
  check('schedule for an inactive room → 409', (await call(admin, 'POST', `/rooms/${room.id}/schedules`, body)).status, 409);

  console.log('Reports');
  const all = (await call(admin, 'GET', `/scans?roomId=${kitchen.id}&pageSize=100`)).data;
  check('room filter', all.items.every((s: any) => s.roomId === kitchen.id) && all.total === all.items.length, true);
  check('staff filter', (await call(admin, 'GET', `/scans?staffId=${saraId}`)).data.items.every((s: any) => s.staffId === saraId), true);
  check('from after to → 400', (await call(admin, 'GET', '/scans?from=2026-02-01&to=2026-01-01')).status, 400);
  const overdue = (await call(admin, 'GET', '/reports/overdue')).data;
  check("yesterday's missed cleaning is listed", overdue.items.some((i: any) => i.roomName === 'Restrooms West' && i.state === 'missed'), true);
  const kpis = (await call(admin, 'GET', '/reports/kpis')).data;
  check('KPIs agree with the overdue report', kpis.today.filter((i: any) => i.state === 'overdue').length, overdue.items.filter((i: any) => i.state === 'overdue').length);
  const csv = await call(admin, 'GET', `/reports/proof?roomId=${kitchen.id}&format=csv`);
  check('CSV has the scan and its hash', csv.data.includes(created.data.auditHash), true);
  const pdf = await call(admin, 'GET', `/reports/proof?roomId=${kitchen.id}&format=pdf`);
  check('PDF', [pdf.status, pdf.headers.get('content-type'), String(pdf.data).slice(0, 5)], [200, 'application/pdf', '%PDF-']);

  console.log('Supabase directly (RLS)');
  const rest = async (token: string, path: string, init: RequestInit = {}) => {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      ...init,
      headers: { apikey: ANON_KEY, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    });
    return { status: res.status, data: (await res.json().catch(() => null)) as any };
  };
  check('staff cannot read QR tokens', (await rest(staff, 'rooms?select=qr_token')).data, []);
  check('admin can', (await rest(admin, 'rooms?select=qr_token')).data.length > 0, true);
  const visible = (await rest(sara, 'scans?select=user_id')).data;
  check('staff sees only own scans', visible.length > 0 && visible.every((s: any) => s.user_id === saraId), true);
  check('staff cannot read the audit log', (await rest(staff, 'audit_log?select=id')).data, []);
  check('nobody can write directly', [
    (await rest(admin, 'audit_log?id=eq.1', { method: 'PATCH', body: '{"action":"x"}' })).status,
    (await rest(staff, `profiles?email=eq.staff@demo.com`, { method: 'PATCH', body: '{"role":"admin"}' })).status,
  ], [403, 403]);

  console.log('Audit chain');
  const verify = async () => (await call(admin, 'GET', '/audit/verify?full=true')).data;
  const intact = await verify();
  check('chain is intact after parallel scans', [intact.valid, intact.problems], [true, []]);
  const blocked = async (sql: string) => db.query(sql).then(() => false, () => true);
  check('the database refuses edits and deletes', [
    await blocked(`update audit_log set action = 'x' where id = 1`), await blocked(`delete from audit_log`), await blocked(`truncate audit_log`),
    await blocked(`update scans set scanned_at = now()`), await blocked(`delete from scans`),
  ], [true, true, true, true, true]);

  // Tampering by someone who can switch the triggers off; undone afterwards.
  const tamper = async (change: string, undo: string) => {
    await db.query(`set session_replication_role = replica`);
    try {
      await db.query(change);
      try {
        return (await verify()).problems[0]?.type;
      } finally {
        await db.query(undo);
      }
    } finally {
      await db.query(`set session_replication_role = default`);
    }
  };
  check('edited entry is found', await tamper(`update audit_log set action = 'x' where id = 3`, `update audit_log set action = 'scan.created' where id = 3`), 'hash_mismatch');
  check('edited scan is found', await tamper(
    `update scans set scanned_at = scanned_at - interval '1 hour' where id = '${first.scanId}'`,
    `update scans set scanned_at = scanned_at + interval '1 hour' where id = '${first.scanId}'`), 'scan_changed');
  await db.query(`create temp table removed_scan as select * from scans where id = '${first.scanId}'`);
  check('deleted scan is found', await tamper(`delete from scans where id = '${first.scanId}'`, `insert into scans select * from removed_scan`), 'scan_missing');
  await db.query(`create temp table removed as select * from audit_log where id = 5`);
  check('removed entry is found', await tamper(`delete from audit_log where id = 5`, `insert into audit_log overriding system value select * from removed`), 'broken_link');
  check('intact again after undoing', (await verify()).valid, true);

  await db.end();
  console.log(`\n${passed} passed, ${failed} failed (${TIME_ZONE_CITY} time ${localClock()})`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

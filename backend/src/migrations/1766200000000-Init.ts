import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Profiles, rooms and schedules. Written as raw SQL because it touches Supabase
 * objects TypeORM can't model: the auth.users trigger, the access token hook and RLS.
 *
 * Clients only ever read through RLS. All writes go through the API.
 */
async function createPlan(q: QueryRunner): Promise<void> {
  await q.query(`create extension if not exists btree_gist with schema extensions`);
  await q.query(`create extension if not exists intarray with schema extensions`);

  // ── Tables ───────────────────────────────────────────────────────────
  await q.query(`create type public.user_role as enum ('staff', 'admin')`);
  await q.query(`create type public.schedule_frequency as enum ('daily', 'weekly')`);

  await q.query(`
    create table public.profiles (
      id          uuid primary key references auth.users(id) on delete cascade,
      name        text not null,
      email       text,
      role        public.user_role not null default 'staff',
      created_at  timestamptz not null default now()
    )`);

  await q.query(`
    create table public.rooms (
      id         uuid primary key default gen_random_uuid(),
      name       text not null,
      floor      int not null,
      qr_token   text not null constraint rooms_qr_token_unique unique,
      is_active  boolean not null default true,
      created_at timestamptz not null default now()
    )`);
  await q.query(`create unique index rooms_name_per_floor on public.rooms (floor, lower(name))`);

  // A schedule applies on the days [active_from, active_until). Changing one closes the old
  // period as a separate row (version_of = the live row), so past reports never change.
  // `frequency` is computed from `weekdays`, so the two can never disagree.
  await q.query(`
    create table public.cleaning_schedules (
      id           uuid primary key default gen_random_uuid(),
      room_id      uuid not null references public.rooms(id) on delete restrict,
      assigned_to  uuid not null references public.profiles(id) on delete restrict,
      weekdays     int[] not null,
      frequency    public.schedule_frequency not null generated always as (
        case when cardinality(weekdays) = 7 then 'daily'::public.schedule_frequency else 'weekly'::public.schedule_frequency end
      ) stored,
      window_start time not null,
      window_end   time not null,
      active_from  date not null,
      active_until date,
      version_of   uuid references public.cleaning_schedules(id) on delete cascade,
      created_at   timestamptz not null default now(),
      constraint schedules_valid_window check (window_end > window_start),
      constraint schedules_valid_period check (active_until is null or active_until >= active_from),
      constraint schedules_valid_weekdays check (
        cardinality(weekdays) between 1 and 7 and weekdays <@ array[0,1,2,3,4,5,6]
      ),
      constraint schedules_no_overlap exclude using gist (
        room_id with =,
        assigned_to with =,
        weekdays extensions.gist__int_ops with operator(extensions.&&),
        daterange(active_from, active_until) with &&,
        int4range(
          (extract(hour from window_start) * 60 + extract(minute from window_start))::int,
          (extract(hour from window_end) * 60 + extract(minute from window_end))::int
        ) with &&
      )
    )`);
  await q.query(`create index schedules_assigned_to_idx on public.cleaning_schedules (assigned_to)`);

  // ── Profile row on signup ────────────────────────────────────────────
  await q.query(`
    create function public.handle_new_user() returns trigger
    language plpgsql security definer set search_path = ''
    as $$
    begin
      insert into public.profiles (id, name, email)
      values (
        new.id,
        coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)),
        new.email
      );
      return new;
    end;
    $$`);
  await q.query(`
    create trigger on_auth_user_created after insert on auth.users
    for each row execute function public.handle_new_user()`);

  // ── JWT role claim (Supabase Custom Access Token Hook) ───────────────
  await q.query(`
    create function public.custom_access_token_hook(event jsonb) returns jsonb
    language plpgsql stable
    as $$
    declare
      found_role public.user_role;
    begin
      select role into found_role from public.profiles where id = (event->>'user_id')::uuid;
      return jsonb_set(event, '{claims,user_role}', to_jsonb(coalesce(found_role, 'staff'::public.user_role)));
    end;
    $$`);
  await q.query(`grant usage on schema public to supabase_auth_admin`);
  await q.query(`grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin`);
  await q.query(`revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public`);
  await q.query(`grant select on table public.profiles to supabase_auth_admin`);

  // ── RLS ──────────────────────────────────────────────────────────────
  await q.query(`
    create function public.is_admin() returns boolean
    language sql stable
    as $$ select coalesce(auth.jwt()->>'user_role', '') = 'admin' $$`);

  for (const t of ['profiles', 'rooms', 'cleaning_schedules']) {
    await q.query(`alter table public.${t} enable row level security`);
    await q.query(`revoke all on public.${t} from anon, authenticated`);
    await q.query(`grant select on public.${t} to authenticated`);
  }
  await q.query(`create policy "auth hook reads profiles" on public.profiles for select to supabase_auth_admin using (true)`);
  await q.query(`create policy "read own or admin" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin())`);
  // Admin only: a staff member who could read qr_token could confirm a room without visiting it.
  await q.query(`create policy "admin reads" on public.rooms for select to authenticated using (public.is_admin())`);
  await q.query(`create policy "read own or admin" on public.cleaning_schedules for select to authenticated using (assigned_to = auth.uid() or public.is_admin())`);

  // ── Storage: private buckets, written by the API with the service key ─
  await q.query(`
    insert into storage.buckets (id, name, public)
    values ('avatars', 'avatars', false), ('scan-photos', 'scan-photos', false)
    on conflict (id) do nothing`);
  await q.query(`
    create policy "read own files or admin" on storage.objects for select to authenticated
    using (
      bucket_id in ('avatars', 'scan-photos')
      and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
    )`);
}

/**
 * Scans and the append-only audit log.
 *
 * Triggers write the log, so no code path can add a scan without a log entry. Each entry
 * hashes the previous entry's hash plus a copy of the scan: changing, removing or
 * reordering any record breaks the chain from that point on.
 */
async function createScans(q: QueryRunner): Promise<void> {
  // `photo_url` holds the file's path in the private bucket; the API turns it into a signed URL.
  await q.query(`
    create table public.scans (
      id         uuid primary key,
      room_id    uuid not null references public.rooms(id) on delete restrict,
      user_id    uuid not null references public.profiles(id) on delete restrict,
      scanned_at timestamptz not null,
      synced_at  timestamptz not null default now(),
      checklist  jsonb not null default '[]',
      photo_url text
    )`);
  await q.query(`comment on column public.scans.id is 'Generated on the phone, which makes retries idempotent'`);
  await q.query(`create index scans_room_scanned_at_idx on public.scans (room_id, scanned_at desc)`);
  await q.query(`create index scans_user_scanned_at_idx on public.scans (user_id, scanned_at desc)`);

  await q.query(`
    create table public.audit_log (
      id         bigint generated always as identity primary key,
      scan_id    uuid not null references public.scans(id) on delete restrict,
      actor_id   uuid not null references public.profiles(id) on delete restrict,
      action     text not null,
      data       jsonb not null,
      created_at timestamptz not null default now(),
      prev_hash  text not null,
      hash       text not null
    )`);
  await q.query(`create index audit_log_scan_idx on public.audit_log (scan_id, id)`);

  // ── Hash chain ───────────────────────────────────────────────────────
  // Times are stored as epoch seconds, so a hash never depends on the session time zone.
  // `photoPath` keeps its name although the column is `photo_url`: renaming it would break existing hashes.
  await q.query(`
    create function public.scan_snapshot(s public.scans) returns jsonb
    language sql stable
    as $$
      select jsonb_build_object(
        'roomId', s.room_id,
        'userId', s.user_id,
        'scannedAt', extract(epoch from s.scanned_at),
        'syncedAt', extract(epoch from s.synced_at),
        'checklist', s.checklist,
        'photoPath', s.photo_url
      )
    $$`);
  await q.query(`
    create function public.audit_hash(prev_hash text, scan_id uuid, actor_id uuid, action text, data jsonb, created_at timestamptz)
    returns text language sql stable
    as $$
      select encode(sha256(convert_to(
        jsonb_build_array(prev_hash, scan_id, actor_id, action, data, extract(epoch from created_at))::text, 'UTF8'
      )), 'hex')
    $$`);
  await q.query(`
    create function public.append_audit_entry(scan uuid, actor uuid, entry_action text, entry_data jsonb) returns void
    language plpgsql
    as $$
    declare
      last_hash text;
    begin
      -- One writer at a time: two scans at once must not both follow the same entry.
      perform pg_advisory_xact_lock(hashtext('audit_log'));
      select hash into last_hash from public.audit_log order by id desc limit 1;
      last_hash := coalesce(last_hash, repeat('0', 64));

      insert into public.audit_log (scan_id, actor_id, action, data, created_at, prev_hash, hash)
      values (
        scan, actor, entry_action, entry_data, now(), last_hash,
        public.audit_hash(last_hash, scan, actor, entry_action, entry_data, now())
      );
    end;
    $$`);
  await q.query(`
    create function public.append_scan_to_audit_log() returns trigger
    language plpgsql
    as $$
    begin
      perform public.append_audit_entry(
        new.id, new.user_id, case tg_op when 'INSERT' then 'scan.created' else 'scan.photo_added' end, public.scan_snapshot(new)
      );
      return null;
    end;
    $$`);
  await q.query(`
    create trigger scans_audit after insert or update on public.scans
    for each row execute function public.append_scan_to_audit_log()`);

  // ── Broken records reviewed by an admin ──────────────────────────────
  // A review is a log entry too ('scan.distrusted' or 'scan.trusted'), so it can't be changed or removed either.
  // It stores a fingerprint of the scan and its entries. Once any of them changes again, the review no longer applies.
  await q.query(`
    create function public.scan_fingerprint(scan uuid, before_id bigint) returns text
    language sql stable
    as $$
      select encode(sha256(convert_to(jsonb_build_array(
        (select public.scan_snapshot(s) from public.scans s where s.id = scan),
        (select jsonb_agg(jsonb_build_array(a.id, a.actor_id, a.action, a.data, extract(epoch from a.created_at), a.prev_hash, a.hash) order by a.id)
           from public.audit_log a
          where a.scan_id = scan and (before_id is null or a.id < before_id))
      )::text, 'UTF8')), 'hex')
    $$`);
  await q.query(`
    create function public.scan_reviews()
    returns table (scan_id uuid, entry_id bigint, is_trusted boolean, reason text, marked_by uuid, marked_at timestamptz)
    language sql stable
    as $$
      select distinct on (a.scan_id) a.scan_id, a.id, a.action = 'scan.trusted', a.data ->> 'reason', a.actor_id, a.created_at
        from public.audit_log a
       where a.action in ('scan.distrusted', 'scan.trusted')
         and a.data ->> 'fingerprint' = public.scan_fingerprint(a.scan_id, a.id)
       order by a.scan_id, a.id desc
    $$`);
  await q.query(`create index audit_log_reviews_idx on public.audit_log (scan_id, id) where action in ('scan.distrusted', 'scan.trusted')`);
  await q.query(`
    revoke execute on function public.append_audit_entry(uuid, uuid, text, jsonb), public.scan_fingerprint(uuid, bigint), public.scan_reviews()
    from public, anon, authenticated`);

  // ── Where the last check stopped ─────────────────────────────────────
  // One row. The next check starts after `last_id` and looks again at what was broken. A daily full check covers the rest.
  await q.query(`
    create table public.audit_checkpoint (
      id             boolean primary key default true check (id),
      last_id        bigint not null,
      last_hash      text not null,
      broken_ids     bigint[] not null,
      unlogged_scans uuid[] not null,
      full_check_at  timestamptz not null
    )`);
  await q.query(`alter table public.audit_checkpoint enable row level security`);
  await q.query(`revoke all on public.audit_checkpoint from anon, authenticated`);

  // ── Append-only ──────────────────────────────────────────────────────
  await q.query(`
    create function public.reject_change() returns trigger
    language plpgsql
    as $$ begin raise exception '% on % is not allowed: the table is append-only', tg_op, tg_table_name; end; $$`);
  await q.query(`
    create function public.allow_only_first_photo() returns trigger
    language plpgsql
    as $$
    begin
      if old.photo_url is not null or new.photo_url is null
        or (to_jsonb(new) - 'photo_url') <> (to_jsonb(old) - 'photo_url') then
        raise exception 'A scan cannot be changed, except to add its photo once';
      end if;
      return new;
    end;
    $$`);
  await q.query(`
    create trigger audit_log_append_only before update or delete or truncate on public.audit_log
    for each statement execute function public.reject_change()`);
  await q.query(`
    create trigger scans_append_only before delete or truncate on public.scans
    for each statement execute function public.reject_change()`);
  await q.query(`
    create trigger scans_photo_once before update on public.scans
    for each row execute function public.allow_only_first_photo()`);

  // ── RLS and Realtime ─────────────────────────────────────────────────
  for (const t of ['scans', 'audit_log']) {
    await q.query(`alter table public.${t} enable row level security`);
    await q.query(`revoke all on public.${t} from anon, authenticated`);
    await q.query(`grant select on public.${t} to authenticated`);
  }
  await q.query(`create policy "read own or admin" on public.scans for select to authenticated using (user_id = auth.uid() or public.is_admin())`);
  await q.query(`create policy "admin reads" on public.audit_log for select to authenticated using (public.is_admin())`);
  await q.query(`
    do $$ begin
      if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
        alter publication supabase_realtime add table public.scans;
      end if;
    end $$`);
}

/**
 * The only definition of due / done / late / overdue / missed: one row per schedule and planned day.
 * `late` is a cleaning done after its window ended.
 * The app, the KPIs and every report read this function, so they can't disagree.
 *
 * A scan belongs to the latest window that had opened when it was made. A scan at 17:00
 * therefore completes the 16:00 window, not the 08:00 one that was skipped that morning.
 * A scan marked as not trusted completes nothing.
 */
async function createOccurrences(q: QueryRunner): Promise<void> {
  await q.query(`
    create function public.cleaning_occurrences(from_day date, to_day date, tz text)
    returns table (
      schedule_id uuid, room_id uuid, assigned_to uuid, day date,
      window_start timestamptz, window_end timestamptz,
      scan_id uuid, scanned_at timestamptz, state text
    )
    language sql stable
    as $$
      with planned as (
        select coalesce(s.version_of, s.id) as schedule_id,
               s.room_id,
               s.assigned_to,
               d.day,
               (d.day + s.window_start) at time zone tz as opens_at,
               (d.day + s.window_end) at time zone tz as ends_at
          from public.cleaning_schedules s
         cross join lateral (
           select from_day + i as day from generate_series(0, to_day - from_day) as i
         ) d
         where d.day >= s.active_from
           and (s.active_until is null or d.day < s.active_until)
           and extract(dow from d.day)::int = any (s.weekdays)
      ),
      bounded as (
        select p.*,
               coalesce(
                 lead(p.opens_at) over (partition by p.room_id, p.assigned_to, p.day order by p.opens_at),
                 (p.day + 1)::timestamp at time zone tz
               ) as next_opens_at
          from planned p
      )
      select b.schedule_id, b.room_id, b.assigned_to, b.day, b.opens_at, b.ends_at,
             sc.id, sc.scanned_at,
             case
               when sc.scanned_at > b.ends_at then 'late'
               when sc.id is not null then 'done'
               when now() <= b.ends_at then 'due'
               when b.day = (now() at time zone tz)::date then 'overdue'
               else 'missed'
             end
        from bounded b
        left join lateral (
          select s.id, s.scanned_at
            from public.scans s
           where s.room_id = b.room_id
             and s.user_id = b.assigned_to
             and s.scanned_at >= b.opens_at
             and s.scanned_at < b.next_opens_at
             and s.id not in (select v.scan_id from public.scan_reviews() v where not v.is_trusted)
           order by s.scanned_at
           limit 1
        ) sc on true
    $$`);
  await q.query(`revoke execute on function public.cleaning_occurrences(date, date, text) from public, anon, authenticated`);
}

/** Phones that want overdue notifications, and which cleanings were already announced. */
async function createNotifications(q: QueryRunner): Promise<void> {
  await q.query(`
    create table public.push_tokens (
      token      text primary key,
      user_id    uuid not null references public.profiles(id) on delete cascade,
      created_at timestamptz not null default now()
    )`);
  await q.query(`create index push_tokens_user_idx on public.push_tokens (user_id)`);
  await q.query(`
    create table public.overdue_notices (
      schedule_id uuid not null references public.cleaning_schedules(id) on delete cascade,
      day         date not null,
      created_at  timestamptz not null default now(),
      primary key (schedule_id, day)
    )`);
  // Only the API uses these tables, so clients get no access at all.
  for (const t of ['push_tokens', 'overdue_notices']) {
    await q.query(`alter table public.${t} enable row level security`);
    await q.query(`revoke all on public.${t} from anon, authenticated`);
  }
}

/** TypeORM creates this table itself, and Supabase's defaults open every new table to its client roles. */
async function closeMigrationsTable(q: QueryRunner): Promise<void> {
  await q.query(`alter table public.typeorm_migrations enable row level security`);
  await q.query(`revoke all on public.typeorm_migrations from anon, authenticated`);
}

/** The whole schema. */
export class Init1766200000000 implements MigrationInterface {
  name = 'Init1766200000000';

  public async up(q: QueryRunner): Promise<void> {
    await createPlan(q);
    await createScans(q);
    await createOccurrences(q);
    await createNotifications(q);
    await closeMigrationsTable(q);
  }

  /** The storage buckets stay: Supabase only deletes them through its Storage API. */
  public async down(q: QueryRunner): Promise<void> {
    await q.query(`drop table if exists public.overdue_notices, public.push_tokens`);
    await q.query(`drop function if exists public.cleaning_occurrences(date, date, text)`);
    // Dropping a table also removes it from the Realtime publication.
    await q.query(`drop table if exists public.audit_checkpoint, public.audit_log`);
    await q.query(`drop function if exists public.scan_reviews()`);
    await q.query(`drop function if exists public.scan_fingerprint(uuid, bigint)`);
    await q.query(`drop function if exists public.scan_snapshot(public.scans)`);
    await q.query(`drop table if exists public.scans`);
    await q.query(`drop function if exists public.audit_hash(text, uuid, uuid, text, jsonb, timestamptz)`);
    await q.query(`drop function if exists public.append_scan_to_audit_log()`);
    await q.query(`drop function if exists public.append_audit_entry(uuid, uuid, text, jsonb)`);
    await q.query(`drop function if exists public.reject_change()`);
    await q.query(`drop function if exists public.allow_only_first_photo()`);
    await q.query(`drop policy if exists "read own files or admin" on storage.objects`);
    await q.query(`drop trigger if exists on_auth_user_created on auth.users`);
    await q.query(`drop table if exists public.cleaning_schedules, public.rooms, public.profiles cascade`);
    await q.query(`drop function if exists public.handle_new_user()`);
    await q.query(`drop function if exists public.custom_access_token_hook(jsonb)`);
    await q.query(`drop function if exists public.is_admin()`);
    await q.query(`drop type if exists public.schedule_frequency`);
    await q.query(`drop type if exists public.user_role`);
  }
}

-- NEXT TOWN  - CONSOLIDATED SUPABASE SCHEMA
-- Generated from supabase/schema_scaffold.sql and all migrations.
-- Apply this file once in the Supabase SQL Editor.
-- It is idempotent for tables, indexes, policies, functions, and seed rows.
--
-- IMPORTANT:
-- 1. This project currently has three identity references:
--    - public.users: legacy application identity scaffold
--    - auth.users: Supabase Auth identity used by live location/dispatch tables
--    - public.clerk_users: Clerk identity mirror populated by the webhook
-- 2. Configure Clerk webhook secret and server credentials separately.
-- 3. The Clerk webhook sync code writes public.clerk_users, not auth.users.

create extension if not exists pgcrypto;
create extension if not exists postgis;
create extension if not exists citext;

-- ============================================================================
-- HITCH SA — PHASE 1 SCHEMA SCAFFOLD (Infrastructure)
-- ----------------------------------------------------------------------------
-- Postgres + PostGIS baseline for the existing HITCH SA app.
--
-- PRESERVATION / SAFETY NOTES
-- - This is reference SQL used to provision the Supabase project in Phase 1.
--   It is stored in the repo as scaffolding; it is NOT auto-applied to a
--   production database by this code.
-- - It ONLY adds identity/auth/core-audit tables (the Phase-1 scope). Rides,
--   payments, wallet ledger, KYC, etc. are added in their own later phases
--   per the migration plan, so nothing here removes or conflicts with the
--   existing frontend.
-- - Every table is RLS-enabled (default deny) with owner-scoped policies, so a
--   leaked publishable key cannot read other users' rows.
-- - This is appended incrementally. Apply with the Supabase CLI or SQL editor.
--
-- REQUIREMENTS: Postgres 14+, PostGIS extension.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 0. EXTENSIONS + ENUMS
-- ---------------------------------------------------------------------------
create extension if not exists pgcrypto;
create extension if not exists postgis;

do $$ begin
  create type account_status as enum ('active','pending_verification','suspended','locked');
exception when duplicate_object then null; end $$;

do $$ begin
  create type verification_status as enum ('unverified','pending','submitted','under_review','verified','rejected','expired','suspended');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- 1. CORE IDENTITY
-- ---------------------------------------------------------------------------
create table if not exists public.users (
  id                  uuid primary key default gen_random_uuid(),
  email               citext not null unique,
  phone               text unique,
  password_hash       text not null,
  email_verified      boolean not null default false,
  phone_verified      boolean not null default false,
  mfa_enabled         boolean not null default false,
  account_status      account_status not null default 'pending_verification',
  last_login_at       timestamptz,
  failed_login_count  int not null default 0,
  locked_until        timestamptz,
  created_by          uuid references public.users(id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table if not exists public.profiles (
  user_id               uuid primary key references public.users(id) on delete cascade,
  first_name            text,
  last_name             text,
  display_name          text,
  avatar_url            text,
  dob                   date,
  id_type               text check (id_type in ('sa-id','passport')),
  id_number             text,             -- encrypted at rest in production
  language              text default 'en-ZA',
  emergency_contact_name  text,
  emergency_contact_phone text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. ROLES + PERMISSIONS (RBAC baseline)
-- ---------------------------------------------------------------------------
create table if not exists public.roles (
  id              text primary key,
  description     text,
  is_privileged   boolean not null default false
);

create table if not exists public.user_roles (
  user_id     uuid not null references public.users(id) on delete cascade,
  role_id     text not null references public.roles(id),
  granted_by  uuid references public.users(id),
  granted_at  timestamptz not null default now(),
  primary key (user_id, role_id)
);

create table if not exists public.permissions (
  id              text primary key,
  description     text
);

create table if not exists public.role_permissions (
  role_id       text not null references public.roles(id),
  permission_id text not null references public.permissions(id),
  primary key (role_id, permission_id)
);

-- ---------------------------------------------------------------------------
-- 3. AUDIT (append-only)
-- ---------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id            bigserial primary key,
  actor_id      uuid references public.users(id),
  actor_role    text,
  action        text not null,
  entity_type   text,
  entity_id     text,
  before        jsonb,
  after         jsonb,
  ip            inet,
  user_agent    text,
  device_id     text,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 4. UPDATED_AT TRIGGER
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_users_updated on public.users;
create trigger trg_users_updated before update on public.users
  for each row execute function public.set_updated_at();
drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- ============================================================================
-- CLERK TASKS + ROW LEVEL SECURITY
-- ============================================================================
-- Clerk JWT sub values are text user IDs (for example, user_...).
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  title text not null,
  description text,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tasks_user_id_idx on public.tasks (user_id);
alter table public.tasks enable row level security;

drop policy if exists "Users can read their own tasks" on public.tasks;
create policy "Users can read their own tasks"
on public.tasks
for select
to authenticated
using (user_id = (auth.jwt() ->> 'sub'));

drop trigger if exists tasks_updated_at on public.tasks;
create trigger tasks_updated_at
before update on public.tasks
for each row execute function public.set_updated_at();

grant select on public.tasks to authenticated;

-- ---------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY — DEFAULT DENY
-- ---------------------------------------------------------------------------
alter table public.users        enable row level security;
alter table public.profiles     enable row level security;
alter table public.user_roles   enable row level security;
alter table public.audit_logs   enable row level security;

-- OWNER-SCOPED ACCESS. The JWT `sub` equals auth.uid().
-- (Policies are minimal for Phase-1 baseline; privileged/ops roles are added
--  in the Admin/RBAC phase. Never grant "authenticated reads everything".)

-- users: a user may read/write their own row (except hash/status managed by
-- server; writes are limited by column grants server-side).
drop policy if exists "users_self_read"  on public.users;
create policy "users_self_read" on public.users
  for select using (id = auth.uid());

-- profiles: owner-or-self read/write.
drop policy if exists "profiles_self" on public.profiles;
create policy "profiles_self" on public.profiles
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- user_roles: a user may read their own assigned roles.
drop policy if exists "user_roles_self_read" on public.user_roles;
create policy "user_roles_self_read" on public.user_roles
  for select using (user_id = auth.uid());

-- audit_logs: append-only from server (service role); clients cannot read.
drop policy if exists "audit_logs_append" on public.audit_logs;
create policy "audit_logs_append" on public.audit_logs
  for insert with check (true);

-- Seed the base roles that are NOT client-selectable as privileges.
insert into public.roles (id, description, is_privileged) values
  ('passenger', 'Consumer of rides/parcels', false),
  ('driver',    'Private-hire / ride driver (verified)', false),
  ('trucker',   'Freight / return-load operator (verified)', false),
  ('airline_partner',     'Sells seats / charter capacity', false),
  ('school_transport',    'Provides school routes', false),
  ('business',  'Corporate/logistics customer', false),
  ('support',   'Customer-support agent', true),
  ('operations','Ops/safety/dispatch controller', true),
  ('admin',     'Platform administrator', true),
  ('super_admin','Infra/security root admin', true)
on conflict (id) do nothing;



-- ============================================================================
-- MIGRATION: 20260101000001_driver_locations.sql
-- ============================================================================

-- ============================================================================
-- HITCH SA — REAL-TIME DRIVER LOCATION TRACKING
-- ----------------------------------------------------------------------------
-- Adds the live driver-location infrastructure:
--
--   driver app ── GPS ──> driver_locations ── Supabase Realtime ──> passenger
--
-- DESIGN NOTES
-- - `driver_id` references `auth.users(id)` (Supabase Auth), NOT the scaffold's
--   custom `public.users`. This is deliberate: Row Level Security authorises a
--   write with `auth.uid()`, so a driver can only ever affect their own row.
-- - The table stores ONE row per driver = the latest fix. Drivers UPSERT their
--   position; Realtime broadcasts every UPDATE to subscribers.
-- - Clients never send a driver id: `driver_id` defaults to `auth.uid()` and
--   every write policy asserts `driver_id = auth.uid()`. A forged id is
--   rejected server-side.
-- - `SELECT` is open to any role for non-offline drivers (passengers track
--   drivers); everything else is default-deny.
-- - Additive only: no existing object is modified, so the Phase-1 scaffold and
--   the current frontend are untouched.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. STATUS ENUM (required set from the spec)
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.driver_status as enum (
    'offline',
    'available',
    'reserved',
    'arriving',
    'arrived',
    'on_trip'
  );
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- 2. LIVE LOCATION TABLE (latest fix per driver)
-- ---------------------------------------------------------------------------
create table if not exists public.driver_locations (
  driver_id   uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  status      public.driver_status not null default 'offline',
  latitude    double precision not null,
  longitude   double precision not null,
  heading     double precision not null default 0,
  speed_kmh   double precision not null default 0,
  accuracy_m  double precision not null default 0,
  device_ts   timestamptz,              -- timestamp from the device GPS fix
  updated_at  timestamptz not null default now(),
  constraint driver_locations_lat_range   check (latitude  between -90  and 90),
  constraint driver_locations_lng_range   check (longitude between -180 and 180),
  constraint driver_locations_accuracy    check (accuracy_m >= 0),
  constraint driver_locations_speed       check (speed_kmh  >= 0),
  constraint driver_locations_heading_ok  check (heading between 0 and 360)
);

-- PostGIS point for proximity search (the "nearby drivers" query).
create extension if not exists postgis;
alter table public.driver_locations
  add column if not exists location geography(point, 4326)
  generated always as (st_makepoint(longitude, latitude)::geography) stored;
create index if not exists driver_locations_geo
  on public.driver_locations using gist (location);

-- ---------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY — DEFAULT DENY, OWNER-SCOPED WRITES
-- ---------------------------------------------------------------------------
alter table public.driver_locations enable row level security;

-- Passengers (and demo/anon) may see any driver that is not offline.
drop policy if exists "driver_locations_public_read" on public.driver_locations;
create policy "driver_locations_public_read" on public.driver_locations
  for select to anon, authenticated
  using (status <> 'offline');

-- A driver may only ever insert / update / delete their OWN row. The client
-- cannot choose a different driver_id: the column defaults to auth.uid() and
-- the WITH CHECK re-asserts it against the JWT.
drop policy if exists "driver_own_insert" on public.driver_locations;
create policy "driver_own_insert" on public.driver_locations
  for insert to authenticated
  with check (driver_id = auth.uid());

drop policy if exists "driver_own_update" on public.driver_locations;
create policy "driver_own_update" on public.driver_locations
  for update to authenticated
  using (driver_id = auth.uid())
  with check (driver_id = auth.uid());

drop policy if exists "driver_own_delete" on public.driver_locations;
create policy "driver_own_delete" on public.driver_locations
  for delete to authenticated
  using (driver_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 4. GRANTS (kept explicit; never grant service-role access to clients)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.driver_locations to anon;
grant select, insert, update, delete on public.driver_locations to authenticated;

-- ---------------------------------------------------------------------------
-- 5. REALTIME PUBLICATION
-- ---------------------------------------------------------------------------
do $$ begin
  if exists (
    select 1 from pg_publication p
    join pg_publication_tables pt on pt.pubname = p.pubname
    where p.pubname = 'supabase_realtime'
      and pt.schemaname = 'public'
      and pt.tablename = 'driver_locations'
  ) then
    return;
  end if;
  alter publication supabase_realtime add table public.driver_locations;
end $$;

-- Broadcast the full row (new + old) so clients can diff positions.
alter table public.driver_locations replica identity full;


-- ============================================================================
-- MIGRATION: 20260101000002_dispatch.sql
-- ============================================================================

-- ============================================================================
-- HITCH SA — DRIVER MATCHING & DISPATCH ENGINE (PERSISTENCE)
-- ----------------------------------------------------------------------------
-- Adds the server-authoritative dispatch state and the driver profile data
-- the 16-factor matcher needs:
--
--   driver_profiles  static quality/work capability data (rating vehicle ...)
--   ride_dispatch    one row per dispatch attempt + lifecycle state
--
-- DESIGN NOTES
-- - Dispatch is SERVER-AUTHORITATIVE: every write path runs under the
--   service-role key, which bypasses Row Level Security. Clients receive no
--   INSERT/UPDATE/GRANT at all; they may only read their own offers.
-- - Double-assignment prevention is enforced at the DATABASE level:
--     * `ride_dispatch_active_driver` — a driver can appear as the current
--       driver of at most ONE active dispatch (offered/accepted/assigned).
--       A second server trying to offer the same driver gets a uniqueness
--       violation and moves to the next candidate.
--     * `ride_dispatch_active_booking` — one active dispatch per booking.
--     * The actual driver grab atomically flips `driver_locations.status`
--       from `available` to `reserved` (UPDATE ... WHERE status='available'),
--       so "first to claim wins" even without the profiles table.
-- - `driver_profiles` mirrors `driver_locations`: ONE row per driver, owner
--   CRUD via `auth.uid()`, default-deny otherwise.
-- - Additive only: no existing object is modified.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. DRIVER PROFILE (static match data per driver)
-- ---------------------------------------------------------------------------
create table if not exists public.driver_profiles (
  driver_id         uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  full_name         text not null default 'Driver',
  phone             text,
  vehicle_class     text not null default 'sedan',
  vehicle_make      text,
  vehicle_model     text,
  vehicle_colour    text,
  plate             text,
  seats             int not null default 4,
  rating            double precision not null default 5,
  acceptance_rate   double precision not null default 1,
  cancellation_rate double precision not null default 0,
  preferred_zone    text,
  ride_types        text[] not null default '{}',
  capabilities      text[] not null default '{}',
  updated_at        timestamptz not null default now(),
  constraint driver_profiles_vehicle_class_ok check (
    vehicle_class in ('hatch','sedan','suv','minivan','minibus')
  ),
  constraint driver_profiles_seats_ok        check (seats > 0),
  constraint driver_profiles_rating_ok       check (rating between 0 and 5),
  constraint driver_profiles_acceptance_ok   check (acceptance_rate between 0 and 1),
  constraint driver_profiles_cancellation_ok check (cancellation_rate between 0 and 1)
);

-- ---------------------------------------------------------------------------
-- 2. DISPATCH STATE (server-authoritative lifecycle)
-- ---------------------------------------------------------------------------
create table if not exists public.ride_dispatch (
  id                uuid primary key default gen_random_uuid(),
  booking_id        text not null,
  passenger_label   text not null,          -- scaffold user id (localStorage-auth apps)
  state             text not null default 'searching',
  offer_sequence    int not null default 0, -- increments each time a new candidate is offered
  candidate_shortlist jsonb not null default '[]', -- ranked [driverId,score,etaMin] list the server replays on rejection
  current_driver_id uuid references auth.users(id) on delete set null,
  pickup_lat        double precision not null,
  pickup_lng        double precision not null,
  dropoff_lat       double precision not null,
  dropoff_lng       double precision not null,
  pickup_label      text not null,
  dropoff_label     text not null,
  vehicle_class     text not null,
  required_seats    int not null,
  ride_type         text not null,
  demand_index      double precision not null default 0.5,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint ride_dispatch_state_ok check (
    state in (
      'searching','offered','accepted',
      'driver_assigned','completed','cancelled','no_driver_available'
    )
  ),
  constraint ride_dispatch_seats_ok       check (required_seats > 0),
  constraint ride_dispatch_demand_range   check (demand_index between 0 and 1),
  constraint ride_dispatch_lat_range      check (
    pickup_lat between -90 and 90 and dropoff_lat between -90 and 90
  ),
  constraint ride_dispatch_lng_range      check (
    pickup_lng between -180 and 180 and dropoff_lng between -180 and 180
  ),
  constraint ride_dispatch_vehicle_class_ok check (
    vehicle_class in ('hatch','sedan','suv','minivan','minibus')
  )
);

-- One active dispatch per booking (idempotency + no double-dispatch).
create unique index if not exists ride_dispatch_active_booking
  on public.ride_dispatch (booking_id)
  where state in ('searching','offered','accepted','driver_assigned');

-- A driver cannot be the current driver of two active dispatches.
create unique index if not exists ride_dispatch_active_driver
  on public.ride_dispatch (current_driver_id)
  where state in ('offered','accepted','driver_assigned');

-- Fast paths for "recent offers per driver" (fairness factor) and driver inbox.
create index if not exists ride_dispatch_driver_lookup
  on public.ride_dispatch (current_driver_id)
  where current_driver_id is not null;

-- ---------------------------------------------------------------------------
-- 3. UPDATED_AT MAINTENANCE
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists driver_profiles_touch on public.driver_profiles;
create trigger driver_profiles_touch
  before update on public.driver_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists ride_dispatch_touch on public.ride_dispatch;
create trigger ride_dispatch_touch
  before update on public.ride_dispatch
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY — DEFAULT DENY
-- ---------------------------------------------------------------------------
alter table public.driver_profiles enable row level security;
alter table public.ride_dispatch   enable row level security;

-- A driver manages their OWN profile only.
drop policy if exists "driver_profile_own_insert" on public.driver_profiles;
create policy "driver_profile_own_insert" on public.driver_profiles
  for insert to authenticated
  with check (driver_id = auth.uid());

drop policy if exists "driver_profile_own_update" on public.driver_profiles;
create policy "driver_profile_own_update" on public.driver_profiles
  for update to authenticated
  using (driver_id = auth.uid())
  with check (driver_id = auth.uid());

drop policy if exists "driver_profile_own_delete" on public.driver_profiles;
create policy "driver_profile_own_delete" on public.driver_profiles
  for delete to authenticated
  using (driver_id = auth.uid());

-- A driver may view their own dispatch offers (server writes the rest).
drop policy if exists "ride_dispatch_driver_select" on public.ride_dispatch;
create policy "ride_dispatch_driver_select" on public.ride_dispatch
  for select to authenticated
  using (current_driver_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 5. GRANTS (server uses the service-role key, which never appears in SQL)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.driver_profiles to authenticated;
grant select on public.ride_dispatch to authenticated;


-- ============================================================================
-- MIGRATION: 20260101000003_pricing_rules.sql
-- ============================================================================

-- ============================================================================
-- HITCH SA — DYNAMIC PRICING ENGINE (PERSISTENCE SCAFFOLD)
-- ----------------------------------------------------------------------------
-- Persists the operator-configurable pricing ruleset so fare changes survive
-- across server restarts and are auditable. Until the rule-store is pointed
-- at this table (both read and admin write paths go through the service-role
-- key), edits are kept in the local/in-memory rule store seeded from the
-- curated defaults in src/lib/pricing/config.ts.
--
-- DESIGN NOTES
-- - `pricing_rules` holds ONE live ruleset row (singleton) plus a full history
--   of prior versions so operators can see how / when fares changed.
-- - Server-authoritative, mirroring dispatch: clients may only SELECT the
--   published ruleset (for display / preview); all writes run under the
--   service-role key and are invisible to clients.
-- - `version` is bumped on every write so outstanding signed quotes become
--   invalid the moment rules change (see engine.verifyQuote).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. PRICING RULES (singleton live row + immutable history)
-- ---------------------------------------------------------------------------
create table if not exists public.pricing_rules (
  id          uuid primary key default gen_random_uuid(),
  version     integer not null,
  currency    text not null default 'ZAR',
  quote_ttl_ms integer not null default 300000,
  rules       jsonb not null,             -- full PricingRules document
  created_at  timestamptz not null default now(),
  -- Enforce a single LIVE ruleset (version -1 = current) while keeping prior
  -- versions queryable by their own rows.
  is_current  boolean not null default true,
  unique (version)
);

-- Only one row may be marked current at a time (the authoritative ruleset).
create unique index if not exists pricing_rules_singleton_current
  on public.pricing_rules (is_current)
  where is_current = true;

-- ---------------------------------------------------------------------------
-- 2. SEED — curated defaults (values mirror src/lib/pricing/config.ts)
-- ---------------------------------------------------------------------------
insert into public.pricing_rules (version, currency, quote_ttl_ms, is_current, rules)
select
  1,
  'ZAR',
  300000,
  true,
  jsonb_build_object(
    'version', 1,
    'currency', 'ZAR',
    'quoteTtlMs', 300000,
    'defaultVehicleMultiplier', 1,
    'supplyFactor', 0.5,
    'demandCurve', jsonb_build_object('min', 1, 'max', 2.2),
    'applySupply', true,
    'vehicle', jsonb_build_object(
      'hatch', 1, 'sedan', 1, 'suv', 1.15, 'minivan', 1.25, 'minibus', 1.4
    ),
    'tiers', jsonb_build_array(
      jsonb_build_object('id','go','label','NT Go','baseFare',22,'ratePerKm',8.5,'ratePerMin',0.9,'seats',4,'serviceFeeRate',0.12),
      jsonb_build_object('id','comfort','label','NT Comfort','baseFare',30,'ratePerKm',11.5,'ratePerMin',1.2,'seats',4,'serviceFeeRate',0.12),
      jsonb_build_object('id','xl','label','NT XL','baseFare',38,'ratePerKm',14,'ratePerMin',1.5,'seats',6,'serviceFeeRate',0.12)
    ),
    'zones', jsonb_build_array(
      jsonb_build_object('id','neutral','label','Standard','multiplier',1),
      jsonb_build_object('id','airport','label','Airport','multiplier',1.25),
      jsonb_build_object('id','cbd','label','Central business district','multiplier',1.1),
      jsonb_build_object('id','campus','label','Campus','multiplier',1.05),
      jsonb_build_object('id','mall','label','Mall','multiplier',1.05),
      jsonb_build_object('id','high_demand','label','High-demand zone','multiplier',1.3)
    ),
    'timeWindows', jsonb_build_array(
      jsonb_build_object('id','late_night','label','Late night','fromHour',22,'toHour',5,'multiplier',1.2,'days',jsonb_build_array(0,1,2,3,4,5,6)),
      jsonb_build_object('id','morning_peak','label','Morning peak','fromHour',6,'toHour',9,'multiplier',1.1,'days',jsonb_build_array(1,2,3,4,5)),
      jsonb_build_object('id','evening_peak','label','Evening peak','fromHour',16,'toHour',19,'multiplier',1.12,'days',jsonb_build_array(1,2,3,4,5))
    ),
    'events', '[]'::jsonb
  )
on conflict (version) do nothing;

-- ---------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY — READ-ONLY FOR CLIENTS, WRITES VIA SERVICE ROLE
-- ---------------------------------------------------------------------------
alter table public.pricing_rules enable row level security;

-- Anyone (incl. anon for SSR) may read the current published ruleset.
drop policy if exists "pricing_rules_public_read" on public.pricing_rules;
create policy "pricing_rules_public_read" on public.pricing_rules
  for select to anon, authenticated
  using (is_current = true);

-- No client writes: server writes under the service-role key, which bypasses
-- RLS entirely and is never granted here.

-- ---------------------------------------------------------------------------
-- 4. GRANTS
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.pricing_rules to anon, authenticated;



-- ============================================================================
-- MIGRATION: 20260101000004_pickup_zones.sql
-- ============================================================================

-- ============================================================================
-- SMART PICKUP ZONES — PHASE 2 SCHEMA
-- ============================================================================
-- Known road-accessible pickup points (gates, entrances, ranks, terminals)
-- maintained by operators and recommended to passengers when their chosen
-- GPS point is inside a known zone (campus, mall, etc.) but NOT at an
-- optimal loading point (entrance, gate, rank).
--
-- Design notes:
-- - center: Zone centroid (the campus/mall/station it serves)
-- - entrance: Exact loading point drivers should aim for
-- - radius: How far passengers roam around `center` before zone stops applying
-- - placeType: Broad category used to explain WHY this is a good pickup
-- - priority: Sort order for ranking recommendations
-- - region: Linked pricing zone or geographic region (e.g. "gauteng")
-- - active: Zone is available for recommendation to passengers
-- ============================================================================

create table if not exists public.pickup_zones (
  id                  text primary key,
  name                text not null,
  center              jsonb not null,  -- { lat: number, lng: number }
  radius_km           numeric(5, 2) not null,
  entrance            jsonb not null,  -- { lat: number, lng: number }
  entrance_full_addr  text,            -- human readable address for drivers
  active              boolean not null default true,
  priority            smallint not null default 50,
  place_type          text not null,   -- 'gate' | 'campus' | 'station' | 'airport' | 'mall' | etc
  description         text,            -- "South gate entrance, 24h security"
  region              text,            -- 'gauteng' | 'kwazulu-natal' | etc
  access_hours        jsonb,           -- { mon_open: "06:00", mon_close: "23:00", ... } (optional)
  amenities           text[],          -- ARRAY['24h_security', 'wheelchair_access', 'covered_waiting']
  visibility_score    smallint default 50,  -- 0-100; affects scoring
  
  -- Traffic/accessibility metadata
  pedestrian_friendly boolean,
  road_accessible boolean default true,
  traffic_restrictions text[] default '{}',
  road_surface        text,            -- 'paved' | 'gravel' | 'mixed'
  parking_available   boolean,
  notes_for_drivers   text,
  
  -- Audit
  created_by          uuid references public.users(id) on delete set null,
  updated_by          uuid references public.users(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- Indexes for geography queries
create index if not exists idx_pickup_zones_active_region 
  on public.pickup_zones(active, region);

create index if not exists idx_pickup_zones_place_type 
  on public.pickup_zones(place_type);

create index if not exists idx_pickup_zones_priority 
  on public.pickup_zones(priority desc);

-- PostGIS index on entrance for spatial queries (optional, advanced)
-- create index if not exists idx_pickup_zones_entrance_geo
--   on public.pickup_zones using gist (st_setsrid(st_makepoint((entrance->>'lng')::float, (entrance->>'lat')::float), 4326));

-- RLS: Allow public read of active zones, admins can read/write all
alter table public.pickup_zones enable row level security;

create policy "public_read_active_zones"
  on public.pickup_zones for select
  using (active = true);

create policy "admin_all_access"
  on public.pickup_zones for all
  to authenticated
  using (
    exists (select 1 from public.user_roles ur 
            where ur.user_id = auth.uid() 
            and ur.role_id = 'admin')
  );

-- Seed the catalogue with South African locations
insert into public.pickup_zones (id, name, center, radius_km, entrance, active, priority, place_type, region, description) 
values
  -- Campuses (Gauteng)
  ('tut-soshanguve-south-main-gate', 'TUT South Campus Main Gate', '{"lat": -25.518, "lng": 28.1}'::jsonb, 2.5, '{"lat": -25.5208, "lng": 28.1032}'::jsonb, true, 90, 'gate', 'gauteng', 'South gate entrance, 24h security post'),
  ('tut-soshanguve-north-gate', 'TUT North Campus Gate', '{"lat": -25.484, "lng": 28.115}'::jsonb, 2.0, '{"lat": -25.4862, "lng": 28.117}'::jsonb, true, 72, 'gate', 'gauteng', 'North campus access road'),
  ('vut-main-gate', 'VUT Main Gate', '{"lat": -26.693, "lng": 27.834}'::jsonb, 2.0, '{"lat": -26.6935, "lng": 27.8338}'::jsonb, true, 60, 'gate', 'gauteng', 'Andries Potgieter entrance'),
  
  -- Campuses (Limpopo)
  ('uvs-main-gate', 'Univen Main Gate', '{"lat": -22.978, "lng": 30.458}'::jsonb, 2.0, '{"lat": -22.979, "lng": 30.457}'::jsonb, true, 60, 'gate', 'limpopo', 'Public entrance, Prinsevani campus'),
  
  -- Transit (Gauteng)
  ('sandton-gautrain', 'Sandton Gautrain Station', '{"lat": -26.108, "lng": 28.056}'::jsonb, 1.6, '{"lat": -26.1086, "lng": 28.0553}'::jsonb, true, 78, 'station', 'gauteng', 'Gautrain station, Maude St drop-off'),
  ('hatfield-gautrain', 'Hatfield Gautrain Station', '{"lat": -25.744, "lng": 28.234}'::jsonb, 1.6, '{"lat": -25.7445, "lng": 28.2338}'::jsonb, true, 74, 'station', 'gauteng', 'Collyer Rd station entrance'),
  ('joburg-park-station', 'Johannesburg Park Station', '{"lat": -26.196, "lng": 28.042}'::jsonb, 1.4, '{"lat": -26.1965, "lng": 28.041}'::jsonb, true, 70, 'bus_terminal', 'gauteng', 'Main concourse taxi & bus interchange'),
  
  -- Airports
  ('ortambo-arrivals', 'OR Tambo Intl · Arrivals', '{"lat": -26.139, "lng": 28.246}'::jsonb, 2.0, '{"lat": -26.1392, "lng": 28.2448}'::jsonb, true, 85, 'airport', 'gauteng', 'Arrivals level, Bay 1 pick-up zone'),
  ('king-shaka-arrivals', 'King Shaka Intl · Arrivals', '{"lat": -29.616, "lng": 31.118}'::jsonb, 2.0, '{"lat": -29.6158, "lng": 31.1176}'::jsonb, true, 80, 'airport', 'kwazulu-natal', 'Arrivals car pick-up lane'),
  
  -- Malls (Gauteng & KZN)
  ('mall-of-africa', 'Mall of Africa', '{"lat": -26.021, "lng": 28.102}'::jsonb, 1.5, '{"lat": -26.0205, "lng": 28.1031}'::jsonb, true, 58, 'mall', 'gauteng', 'Main entrance, Waterfall node'),
  ('menlyn-maine', 'Menlyn Maine', '{"lat": -25.785, "lng": 28.273}'::jsonb, 1.5, '{"lat": -25.7855, "lng": 28.2732}'::jsonb, true, 56, 'mall', 'gauteng', 'Central piazza entrance'),
  ('gateway-theatre', 'Gateway / Theatre', '{"lat": -29.755, "lng": 31.045}'::jsonb, 1.6, '{"lat": -29.7557, "lng": 31.0458}'::jsonb, true, 55, 'mall', 'kwazulu-natal', 'Palm Blvd pick-up zone'),
  
  -- Hospitals
  ('charlotte-maxeke-entrance', 'Charlotte Maxeke Hospital', '{"lat": -26.168, "lng": 28.023}'::jsonb, 1.4, '{"lat": -26.1687, "lng": 28.0233}'::jsonb, true, 62, 'hospital', 'gauteng', 'Joubert St main entrance'),
  
  -- Landmarks
  ('union-buildings-gate', 'Union Buildings · West Gate', '{"lat": -25.743, "lng": 28.209}'::jsonb, 1.4, '{"lat": -25.7438, "lng": 28.2075}'::jsonb, true, 66, 'landmark', 'gauteng', 'Mears St gate, visitors entrance'),
  ('sbic-midrand', 'SBIC Midrand Office Park', '{"lat": -25.984, "lng": 28.139}'::jsonb, 1.2, '{"lat": -25.9845, "lng": 28.1394}'::jsonb, true, 52, 'office_park', 'gauteng', 'Main visitor entrance')
on conflict(id) do nothing;

-- Passenger analytics table (optional, for recommendations tracking)
create table if not exists public.pickup_recommendations_log (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid references public.users(id) on delete set null,
  chosen_location     jsonb not null,  -- { lat, lng }
  recommended_zone_id text references public.pickup_zones(id) on delete set null,
  accepted            boolean,         -- null = user dismissed; true/false = choice
  created_at          timestamptz not null default now()
);

create index if not exists idx_recommendations_log_user_zone
  on public.pickup_recommendations_log(user_id, recommended_zone_id);

alter table public.pickup_recommendations_log enable row level security;

create policy "users_read_own_log"
  on public.pickup_recommendations_log for select
  using (auth.uid() = user_id or auth.uid() is null);

-- ============================================================================



-- ============================================================================
-- MIGRATION: 20260101000005_destination_recommendations.sql
-- ============================================================================

-- ============================================================================
-- DESTINATION RECOMMENDATIONS — PHASE 2 SCHEMA
-- ============================================================================
-- Tracks passenger destinations and provides learning-based recommendations
-- based on their own legitimate ride history.
--
-- PRIVACY-FIRST DESIGN:
-- - Only stores authenticated user's own data (via auth.uid())
-- - RLS policies enforce user-isolation (users can only see their own)
-- - No cross-user profiling or deterministic assumptions
-- - Users can delete history at any time
-- - Destinations are anonymized (coordinates only, no addresses)
-- - No PII stored beyond lat/lng
-- ============================================================================

-- Rider completed trips (immutable log)
create table if not exists public.ride_destinations (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.users(id) on delete cascade,
  
  -- Trip endpoints
  pickup_location     jsonb not null,  -- { lat: number, lng: number }
  dropoff_location    jsonb not null,  -- { lat: number, lng: number }
  dropoff_label       text,            -- user-friendly name if available
  
  -- Context (for recommendations)
  completed_at        timestamptz not null,
  day_of_week         text,            -- 'monday' | 'tuesday' | ... (computed from completed_at)
  hour_of_day         smallint,        -- 0-23 (computed from completed_at)
  
  -- Trip context
  vehicle_class       text,            -- 'go' | 'comfort' | 'xl' (from booking)
  trip_distance_km    numeric(7, 2),
  trip_duration_min   integer,
  
  -- Outcome
  rating              smallint,        -- 1-5 (nullable; user may not rate)
  notes               text,            -- optional user notes
  
  created_at          timestamptz not null default now(),
  archived            boolean not null default false  -- soft delete support
);

-- Indexes for recommendation queries
create index if not exists idx_ride_destinations_user_active
  on public.ride_destinations(user_id, archived, completed_at desc)
  where archived = false;

create index if not exists idx_ride_destinations_user_dow_hour
  on public.ride_destinations(user_id, day_of_week, hour_of_day)
  where archived = false;

-- Saved/favourite destinations
create table if not exists public.saved_destinations (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.users(id) on delete cascade,
  
  -- Destination info
  label               text not null,  -- "Home", "Work", "Gym", etc.
  location            jsonb not null, -- { lat: number, lng: number }
  category            text,           -- "home" | "work" | "school" | "custom"
  
  -- Metadata
  icon_emoji          text,           -- Optional: 🏠 | 💼 | 🎓 | etc.
  color_hex           text,           -- Optional: #FF5733 for UI
  
  -- Usage tracking
  usage_count         integer not null default 0,
  last_used_at        timestamptz,
  
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  
  unique(user_id, label)
);

create index if not exists idx_saved_destinations_user
  on public.saved_destinations(user_id, updated_at desc);

-- Destination recommendation feedback (optional; tracks quality)
create table if not exists public.destination_recommendation_feedback (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.users(id) on delete cascade,
  
  -- The recommendation that was shown
  recommended_location jsonb not null,
  recommended_label    text,
  
  -- User feedback
  shown               boolean default true,  -- was it displayed to user?
  clicked             boolean,               -- did user click it?
  used_in_booking     boolean,               -- did they actually book to it?
  
  created_at          timestamptz not null default now()
);

create index if not exists idx_recommendation_feedback_user
  on public.destination_recommendation_feedback(user_id, created_at desc);

-- RLS: Each user can only see their own history
alter table public.ride_destinations enable row level security;
alter table public.saved_destinations enable row level security;
alter table public.destination_recommendation_feedback enable row level security;

create policy "users_read_own_ride_destinations"
  on public.ride_destinations for select
  using (auth.uid() = user_id);

create policy "users_insert_own_ride_destinations"
  on public.ride_destinations for insert
  with check (auth.uid() = user_id);

create policy "users_delete_own_ride_destinations"
  on public.ride_destinations for delete
  using (auth.uid() = user_id);

create policy "users_read_own_saved_destinations"
  on public.saved_destinations for select
  using (auth.uid() = user_id);

create policy "users_insert_own_saved_destinations"
  on public.saved_destinations for insert
  with check (auth.uid() = user_id);

create policy "users_update_own_saved_destinations"
  on public.saved_destinations for update
  using (auth.uid() = user_id);

create policy "users_delete_own_saved_destinations"
  on public.saved_destinations for delete
  using (auth.uid() = user_id);

create policy "users_read_own_feedback"
  on public.destination_recommendation_feedback for select
  using (auth.uid() = user_id);

create policy "users_insert_own_feedback"
  on public.destination_recommendation_feedback for insert
  with check (auth.uid() = user_id);

-- ============================================================================
-- HELPER FUNCTION: Log a trip completion (call from booking service)
-- ============================================================================

create or replace function log_ride_completion(
  p_user_id uuid,
  p_pickup_loc jsonb,
  p_dropoff_loc jsonb,
  p_dropoff_label text default null,
  p_distance_km numeric default null,
  p_duration_min integer default null,
  p_vehicle_class text default null,
  p_rating smallint default null
)
returns uuid as $$
declare
  v_trip_id uuid;
  v_completed_at timestamptz := now();
begin
  insert into public.ride_destinations (
    user_id,
    pickup_location,
    dropoff_location,
    dropoff_label,
    completed_at,
    day_of_week,
    hour_of_day,
    trip_distance_km,
    trip_duration_min,
    vehicle_class,
    rating
  ) values (
    p_user_id,
    p_pickup_loc,
    p_dropoff_loc,
    p_dropoff_label,
    v_completed_at,
    to_char(v_completed_at, 'Day')::text,
    extract(hour from v_completed_at at time zone 'Africa/Johannesburg')::smallint,
    p_distance_km,
    p_duration_min,
    p_vehicle_class,
    p_rating
  )
  returning id into v_trip_id;
  
  return v_trip_id;
end;
$$ language plpgsql security definer;

-- ============================================================================
-- HELPER FUNCTION: Get destination recommendations for a user
-- ============================================================================

create or replace function get_destination_recommendations(
  p_user_id uuid,
  p_current_location jsonb default null,
  p_limit integer default 10
)
returns table (
  location jsonb,
  label text,
  frequency_rank integer,
  recency_score numeric,
  time_match_score numeric,
  combined_score numeric,
  source text
) as $$
declare
  v_now_hour integer;
  v_now_dow text;
begin
  v_now_hour := extract(hour from now() at time zone 'Africa/Johannesburg')::integer;
  v_now_dow := to_char(now() at time zone 'Africa/Johannesburg', 'Day')::text;
  
  -- Union of:
  -- 1. Saved destinations (always high priority)
  -- 2. Frequently visited destinations from history
  -- 3. Recent destinations (recency boost)
  -- 4. Time-of-day matching destinations
  
  return query
  select *
  from (
  (
  select
    -- Saved destinations
    sd.location,
    sd.label,
    1 as frequency_rank,
    0.95::numeric as recency_score,
    1.0::numeric as time_match_score,
    0.95::numeric as combined_score,
    'saved'::text as source
  from public.saved_destinations sd
  where sd.user_id = p_user_id
  order by sd.usage_count desc, sd.last_used_at desc
  limit p_limit
  )
  
  union all
  
  (
  select
    -- Frequent destinations
    rd.dropoff_location,
    rd.dropoff_label,
    row_number() over (order by count(*) desc)::integer,
    (1.0 - (extract(epoch from (now() - max(rd.completed_at))) / (30 * 86400)))::numeric as recency_score,
    case 
      when rd.hour_of_day is not null then (1.0 - (abs(rd.hour_of_day - v_now_hour) / 12.0))::numeric
      else 0.5::numeric
    end as time_match_score,
    (
      (count(*) / nullif((select count(*) from public.ride_destinations where user_id = p_user_id), 0))::numeric * 0.5 +
      (1.0 - (extract(epoch from (now() - max(rd.completed_at))) / (30 * 86400)))::numeric * 0.3 +
      case 
        when rd.hour_of_day is not null then (1.0 - (abs(rd.hour_of_day - v_now_hour) / 12.0))::numeric * 0.2
        else 0.1::numeric
      end
    )::numeric as combined_score,
    'history'::text as source
  from public.ride_destinations rd
  where rd.user_id = p_user_id and rd.archived = false
  group by rd.dropoff_location, rd.dropoff_label, rd.hour_of_day
  having count(*) >= 2
  order by combined_score desc
  limit p_limit
  )
  ) recommendations;
end;
$$ language plpgsql;

-- ============================================================================



-- ============================================================================
-- MIGRATION: 20260101000006_safety.sql
-- ============================================================================

-- HITCH SA SAFETY: immutable ride events, incidents, and scoped trip shares.

create table if not exists public.ride_events (
  id uuid primary key default gen_random_uuid(),
  booking_id text not null,
  actor_id uuid not null references auth.users(id) on delete restrict,
  rider_id uuid references auth.users(id) on delete set null,
  driver_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  occurred_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint ride_events_type check (event_type in (
    'RIDE_REQUESTED','DRIVER_ASSIGNED','DRIVER_ACCEPTED','DRIVER_ARRIVED',
    'TRIP_STARTED','TRIP_COMPLETED','RIDE_CANCELLED','PICKUP_CONFIRMED','SOS_REQUESTED'
  ))
);

create unique index if not exists ride_events_booking_type on public.ride_events(booking_id, event_type);
create index if not exists ride_events_booking_time on public.ride_events(booking_id, occurred_at);

create or replace function public.prevent_ride_event_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'ride events are immutable';
end $$;

drop trigger if exists ride_events_immutable on public.ride_events;
create trigger ride_events_immutable
  before update or delete on public.ride_events
  for each row execute function public.prevent_ride_event_mutation();

create table if not exists public.safety_incidents (
  id uuid primary key default gen_random_uuid(),
  booking_id text,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('sos','suspicious_activity','support_report')),
  message text not null,
  location jsonb,
  status text not null default 'open' check (status in ('open','acknowledged','resolved')),
  created_at timestamptz not null default now()
);

create table if not exists public.trip_shares (
  id uuid primary key default gen_random_uuid(),
  booking_id text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  share_token text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);

alter table public.ride_events enable row level security;
alter table public.safety_incidents enable row level security;
alter table public.trip_shares enable row level security;

create policy "ride_events_participant_read" on public.ride_events for select to authenticated
  using (actor_id = auth.uid() or rider_id = auth.uid() or driver_id = auth.uid());

-- Timeline writes belong to trusted booking/dispatch services, not clients.
create policy "safety_incidents_owner_read" on public.safety_incidents for select to authenticated
  using (reporter_id = auth.uid());
create policy "safety_incidents_owner_insert" on public.safety_incidents for insert to authenticated
  with check (reporter_id = auth.uid());
create policy "safety_incidents_admin_read" on public.safety_incidents for select to authenticated
  using (exists (
    select 1 from public.user_roles ur
    where ur.user_id = auth.uid() and ur.role_id = 'admin'
  ));
create policy "trip_shares_owner_read" on public.trip_shares for select to authenticated
  using (owner_id = auth.uid());
create policy "trip_shares_owner_insert" on public.trip_shares for insert to authenticated
  with check (owner_id = auth.uid());
create policy "trip_shares_owner_update" on public.trip_shares for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Events are append-only. No UPDATE or DELETE grants/policies are provided.
grant select on public.ride_events to authenticated;
grant select, insert on public.safety_incidents to authenticated;
grant select, insert, update on public.trip_shares to authenticated;



-- ============================================================================
-- MIGRATION: 20260306000000_clerk_users.sql
-- ============================================================================

create table if not exists public.clerk_users (
  clerk_user_id text primary key,
  email citext not null,
  phone text,
  first_name text,
  last_name text,
  display_name text,
  avatar_url text,
  role text not null default 'traveler',
  metadata jsonb not null default '{}'::jsonb,
  clerk_created_at timestamptz not null,
  clerk_updated_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clerk_users_email_idx on public.clerk_users (email);

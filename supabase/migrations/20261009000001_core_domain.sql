-- Core domain tables: users, listings, bookings, wallets, transactions, notifications, safety events
create extension if not exists pgcrypto;

do 
begin
  if not exists (select 1 from pg_type where typname = 'listing_status') then
    create type listing_status as enum ('live','paused','archived');
  end if;
  if not exists (select 1 from pg_type where typname = 'booking_status') then
    create type booking_status as enum ('requested','confirmed','in_transit','completed','cancelled');
  end if;
  if not exists (select 1 from pg_type where typname = 'payment_state') then
    create type payment_state as enum ('none','processing','held','paid','refunded');
  end if;
  if not exists (select 1 from pg_type where typname = 'txn_kind') then
    create type txn_kind as enum ('topup','payment','escrow_hold','escrow_release','refund','payout');
  end if;
  if not exists (select 1 from pg_type where typname = 'txn_status') then
    create type txn_status as enum ('pending','completed','failed');
  end if;
  if not exists (select 1 from pg_type where typname = 'notification_kind') then
    create type notification_kind as enum ('trip','payment','safety','system');
  end if;
  if not exists (select 1 from pg_type where typname = 'payment_provider') then
    create type payment_provider as enum ('payfast','ozow','wallet');
  end if;
  if not exists (select 1 from pg_type where typname = 'market_type') then
    create type market_type as enum ('ride','van','parcel','freight','truck','flight','school');
  end if;
end ;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  clerk_user_id text unique,
  first_name text,
  last_name text,
  email citext,
  phone text,
  role text,
  status text default 'active',
  password_hash text,
  two_factor_enabled boolean default false,
  kyc jsonb default '{}'::jsonb,
  emergency_contact text,
  emergency_number text,
  preferences jsonb default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists users_email_idx on public.users(email);
create index if not exists users_clerk_id_idx on public.users(clerk_user_id);

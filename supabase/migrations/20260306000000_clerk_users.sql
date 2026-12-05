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

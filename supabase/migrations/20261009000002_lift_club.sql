-- Lift Club tables
create table if not exists public.lift_club_listings (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid references public.users(id) on delete cascade,
  origin text,
  destination text,
  date date,
  time text,
  seats_available integer default 0,
  base_price numeric,
  vehicle text,
  verified boolean default false,
  driver_rating numeric default 0,
  driver_id_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lift_club_listings_driver_idx on public.lift_club_listings(driver_id);
create index if not exists lift_club_listings_route_idx on public.lift_club_listings(origin, destination, date);

create table if not exists public.lift_club_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade,
  "from" text,
  "to" text,
  time text,
  days text,
  weekly_cost numeric,
  partners integer default 0,
  subscribed boolean default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lift_club_plans_user_idx on public.lift_club_plans(user_id);

create table if not exists public.lift_club_bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade,
  listing_id uuid references public.lift_club_listings(id) on delete set null,
  driver_id uuid references public.users(id) on delete set null,
  origin text,
  destination text,
  date date,
  time text,
  seats integer default 1,
  base_price numeric,
  total_price numeric,
  fare_breakdown jsonb,
  status text default 'requested',
  payment text default 'none',
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  rating numeric,
  review jsonb
);

create index if not exists lift_club_bookings_user_idx on public.lift_club_bookings(user_id);
create index if not exists lift_club_bookings_listing_idx on public.lift_club_bookings(listing_id);
create index if not exists lift_club_bookings_driver_idx on public.lift_club_bookings(driver_id);

create table if not exists public.lift_club_offers (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.lift_club_listings(id) on delete cascade,
  driver_id uuid references public.users(id) on delete cascade,
  passenger_id uuid references public.users(id) on delete cascade,
  message text,
  counter_price numeric,
  status text default 'pending',
  created_at timestamptz not null default now()
);
create index if not exists lc_offers_listing_idx on public.lift_club_offers(listing_id);

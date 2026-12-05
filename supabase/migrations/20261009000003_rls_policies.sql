-- Enable RLS
alter table public.users enable row level security;
alter table public.listings enable row level security;
alter table public.bookings enable row level security;
alter table public.wallets enable row level security;
alter table public.transactions enable row level security;
alter table public.notifications enable row level security;
alter table public.safety_events enable row level security;
alter table public.safety_incidents enable row level security;
alter table public.lift_club_listings enable row level security;
alter table public.lift_club_plans enable row level security;
alter table public.lift_club_bookings enable row level security;

-- Users: owner access
drop policy if exists users_self on public.users;
create policy users_self on public.users
  for all using (auth.uid() = id or auth.jwt() ->> 'sub' = clerk_user_id or auth.jwt() ->> 'sub' = id::text)
  with check (auth.uid() = id or auth.jwt() ->> 'sub' = clerk_user_id or auth.jwt() ->> 'sub' = id::text);

-- Listings: readable by all authenticated; owners write
drop policy if exists listings_read on public.listings;
create policy listings_read on public.listings for select using (auth.role() = 'authenticated');
drop policy if exists listings_write on public.listings;
create policy listings_write on public.listings for insert with check (owner_id = auth.uid() or auth.jwt() ->> 'sub' = (select clerk_user_id from public.users where id = owner_id limit 1));
drop policy if exists listings_update on public.listings;
create policy listings_update on public.listings for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists listings_delete on public.listings;
create policy listings_delete on public.listings for delete using (owner_id = auth.uid());

-- Bookings: user owns their bookings
drop policy if exists bookings_self on public.bookings;
create policy bookings_self on public.bookings
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Wallets: owner only
drop policy if exists wallets_owner on public.wallets;
create policy wallets_owner on public.wallets for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Transactions: owner only
drop policy if exists tx_owner on public.transactions;
create policy tx_owner on public.transactions for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Notifications: owner only
drop policy if exists notif_owner on public.notifications;
create policy notif_owner on public.notifications for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Safety events/incidents: owner only (simplified)
drop policy if exists safety_events_owner on public.safety_events;
create policy safety_events_owner on public.safety_events for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists safety_incidents_owner on public.safety_incidents;
create policy safety_incidents_owner on public.safety_incidents for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Lift club
drop policy if exists lc_listings_read on public.lift_club_listings;
create policy lc_listings_read on public.lift_club_listings for select using (auth.role() = 'authenticated');
drop policy if exists lc_listings_write on public.lift_club_listings;
create policy lc_listings_write on public.lift_club_listings for insert with check (driver_id = auth.uid());
drop policy if exists lc_listings_update on public.lift_club_listings;
create policy lc_listings_update on public.lift_club_listings for update using (driver_id = auth.uid()) with check (driver_id = auth.uid());
drop policy if exists lc_listings_delete on public.lift_club_listings;
create policy lc_listings_delete on public.lift_club_listings for delete using (driver_id = auth.uid());

drop policy if exists lc_plans_owner on public.lift_club_plans;
create policy lc_plans_owner on public.lift_club_plans for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists lc_bookings_owner on public.lift_club_bookings;
create policy lc_bookings_owner on public.lift_club_bookings for all using (user_id = auth.uid()) with check (user_id = auth.uid());
alter table public.lift_club_offers enable row level security;
drop policy if exists lc_offers_self on public.lift_club_offers;
create policy lc_offers_self on public.lift_club_offers for all using (passenger_id = auth.uid() or driver_id = auth.uid()) with check (passenger_id = auth.uid() or driver_id = auth.uid());

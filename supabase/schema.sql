-- ShieldGuard Pest AI — Complete Production Supabase Schema, Storage & RLS
-- Run this in your Supabase Dashboard -> SQL Editor.

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. Storage Bucket: pest-photos (initial & follow-up pest photos)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('pest-photos', 'pest-photos', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read access for pest-photos" on storage.objects;
create policy "Public read access for pest-photos"
  on storage.objects
  for select
  using (bucket_id = 'pest-photos');

drop policy if exists "Allow uploads to pest-photos" on storage.objects;
create policy "Allow uploads to pest-photos"
  on storage.objects
  for insert
  with check (bucket_id = 'pest-photos');

-- ============================================================================
-- 2. Profiles Table
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  area text not null default '',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles
  for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles
  for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can delete own profile" on public.profiles;
create policy "Users can delete own profile"
  on public.profiles
  for delete
  using (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, area)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'area', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- 3. Bookings Table (supports authenticated users & guest bookings)
-- ============================================================================
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_code text not null unique,
  user_id uuid null references auth.users (id) on delete set null,
  environment text not null check (environment in ('home', 'campus', 'farm', 'commercial')),
  crop_type text null,
  property_label text not null default '',
  property_size text not null,
  severity text not null check (severity in ('Mild', 'Moderate', 'Severe')),
  affected_zones text[] not null default '{}',
  detections jsonb not null default '[]'::jsonb,
  pest_name text not null,
  urgency text not null check (urgency in ('Low', 'Medium', 'High')),
  price_range text not null,
  image_url text null,
  prep_tips jsonb not null default '[]'::jsonb,
  customer_name text not null,
  customer_phone text not null,
  area text not null,
  preferred_date text not null,
  time_slot text not null,
  prefer_after_hours boolean not null default false,
  notes text null,
  status text not null default 'Confirmed' check (status in ('Confirmed', 'En Route', 'Completed', 'Cancelled')),
  created_at timestamptz not null default now()
);

-- Safe idempotent upgrades if bookings table already existed from Phase 1
alter table public.bookings add column if not exists property_label text not null default '';
alter table public.bookings add column if not exists property_size text not null default '';
alter table public.bookings add column if not exists severity text not null default 'Moderate';
alter table public.bookings add column if not exists affected_zones text[] not null default '{}';
alter table public.bookings add column if not exists detections jsonb not null default '[]'::jsonb;
alter table public.bookings add column if not exists image_url text null;
alter table public.bookings add column if not exists prep_tips jsonb not null default '[]'::jsonb;
alter table public.bookings add column if not exists notes text null;

-- Update status check constraint cleanly
alter table public.bookings drop constraint if exists bookings_status_check;
alter table public.bookings
  add constraint bookings_status_check
  check (status in ('Confirmed', 'En Route', 'Completed', 'Cancelled'));

create index if not exists bookings_user_id_created_at_idx
  on public.bookings (user_id, created_at desc);

alter table public.bookings enable row level security;

drop policy if exists "Users can view own bookings" on public.bookings;
create policy "Users can view own bookings"
  on public.bookings
  for select
  using (auth.uid() = user_id);

drop policy if exists "Guests and authenticated users can create bookings" on public.bookings;
create policy "Guests and authenticated users can create bookings"
  on public.bookings
  for insert
  with check (
    (auth.uid() is null and user_id is null)
    or (auth.uid() is not null and (user_id is null or user_id = auth.uid()))
  );

drop policy if exists "Users can update own bookings" on public.bookings;
create policy "Users can update own bookings"
  on public.bookings
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own past bookings" on public.bookings;
create policy "Users can delete own past bookings"
  on public.bookings
  for delete
  using (auth.uid() = user_id and status <> 'Confirmed');

-- ============================================================================
-- 4. ShieldGuard Pest Passport Events Table
-- ============================================================================
create table if not exists public.passport_events (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  user_id uuid null references auth.users (id) on delete set null,
  property_label text not null,
  event_type text not null check (event_type in ('initial_detection', 'inspection_booked', 'treatment_completed', 'follow_up')),
  title text not null,
  summary text not null,
  activity_status text null check (activity_status in ('resolved', 'reduced', 'still_active')),
  photo_url text null,
  created_at timestamptz not null default now()
);

create index if not exists passport_events_user_id_created_at_idx
  on public.passport_events (user_id, created_at asc);

create index if not exists passport_events_booking_id_idx
  on public.passport_events (booking_id, created_at asc);

alter table public.passport_events enable row level security;

drop policy if exists "Users can view own passport events" on public.passport_events;
create policy "Users can view own passport events"
  on public.passport_events
  for select
  using (auth.uid() = user_id);

drop policy if exists "Guests and authenticated users can insert passport events" on public.passport_events;
create policy "Guests and authenticated users can insert passport events"
  on public.passport_events
  for insert
  with check (
    (auth.uid() is null and user_id is null)
    or (auth.uid() is not null and (user_id is null or user_id = auth.uid()))
  );

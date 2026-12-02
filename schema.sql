-- Supabase SQL Editor: run this once for your office project.
create extension if not exists pgcrypto;

create table if not exists public.parcels (
  id uuid primary key default gen_random_uuid(),
  tracking_number text not null unique,
  booking_at timestamptz not null,
  sender_name text,
  sender_phone text,
  receiver_name text,
  receiver_phone text,
  destination text,
  weight numeric(10,2),
  booking_charges numeric(12,2) not null default 0,
  cod_amount numeric(12,2) not null default 0,
  status text not null default 'Booked' check (status in ('Booked','In Transit','Out for Delivery','Delivered')),
  delivered_at timestamptz,
  notes text,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.parcel_status_history (
  id uuid primary key default gen_random_uuid(),
  parcel_id uuid not null references public.parcels(id) on delete cascade,
  status text not null,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users(id)
);
create index if not exists parcels_booking_at_idx on public.parcels(booking_at);
create index if not exists parcels_delivered_at_idx on public.parcels(delivered_at);
create index if not exists parcels_tracking_idx on public.parcels(tracking_number);
alter table public.parcels enable row level security;
alter table public.parcel_status_history enable row level security;
-- All authenticated users in this office can access shared office records.
create policy "office users read parcels" on public.parcels for select to authenticated using (true);
create policy "office users insert parcels" on public.parcels for insert to authenticated with check (true);
create policy "office users update parcels" on public.parcels for update to authenticated using (true) with check (true);
create policy "office users read history" on public.parcel_status_history for select to authenticated using (true);
create policy "office users add history" on public.parcel_status_history for insert to authenticated with check (true);
grant select,insert,update on public.parcels to authenticated;
grant select,insert on public.parcel_status_history to authenticated;

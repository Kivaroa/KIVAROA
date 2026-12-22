-- Tender Radar classifieds MVP
-- Run in Supabase SQL Editor. Public listings are visible; drafts/pending listings are owner-only.
create extension if not exists pgcrypto;

create table if not exists public.classifieds (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('job','brigade','private_contract')),
  title text not null check (char_length(title) between 8 and 120),
  description text not null check (char_length(description) between 30 and 5000),
  country text not null check (country in ('Slovensko','Česko')),
  location text not null check (char_length(location) between 2 and 120),
  compensation text,
  contact_email text,
  contact_phone text,
  status text not null default 'pending' check (status in ('pending','published','rejected','expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  constraint contact_required check (coalesce(nullif(trim(contact_email),''), nullif(trim(contact_phone),'')) is not null)
);

create index if not exists classifieds_public_feed_idx
  on public.classifieds (category, country, created_at desc)
  where status = 'published';

alter table public.classifieds enable row level security;

drop policy if exists "Public can read published classifieds" on public.classifieds;
create policy "Public can read published classifieds"
  on public.classifieds for select
  using (status = 'published' and expires_at > now());

drop policy if exists "Owners can read their classifieds" on public.classifieds;
create policy "Owners can read their classifieds"
  on public.classifieds for select to authenticated
  using (auth.uid() = owner_id);

drop policy if exists "Authenticated users can submit classifieds" on public.classifieds;
create policy "Authenticated users can submit classifieds"
  on public.classifieds for insert to authenticated
  with check (auth.uid() = owner_id and status = 'pending');

drop policy if exists "Owners can update pending classifieds" on public.classifieds;
create policy "Owners can update pending classifieds"
  on public.classifieds for update to authenticated
  using (auth.uid() = owner_id and status in ('pending','rejected'))
  with check (auth.uid() = owner_id and status in ('pending','rejected'));

drop policy if exists "Owners can delete their classifieds" on public.classifieds;
create policy "Owners can delete their classifieds"
  on public.classifieds for delete to authenticated
  using (auth.uid() = owner_id);

-- Moderators publish/reject from Supabase dashboard. Never expose the service-role key in the website.

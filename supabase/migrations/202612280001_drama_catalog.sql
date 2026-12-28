-- KIVAROA Drama catalog and account entitlements.
-- Apply only after reviewing in Supabase staging. No existing KIVAROA tables are modified.

create table if not exists public.dramas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 160),
  synopsis text not null default '' check (char_length(synopsis) <= 3000),
  genres text[] not null default '{}',
  poster_url text,
  runtime_minutes integer not null check (runtime_minutes between 1 and 120),
  episode_count integer not null default 5 check (episode_count = 5),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  is_plus_premiere boolean not null default false,
  is_vip_exclusive boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.drama_episodes (
  id uuid primary key default gen_random_uuid(),
  drama_id uuid not null references public.dramas(id) on delete cascade,
  episode_number smallint not null check (episode_number between 1 and 5),
  title text not null default '',
  synopsis text not null default '' check (char_length(synopsis) <= 2000),
  duration_seconds integer not null check (duration_seconds between 30 and 3600),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  is_free boolean generated always as (episode_number = 1) stored,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (drama_id, episode_number)
);

-- Private media mapping. Never expose provider asset keys to browser roles.
create table if not exists public.drama_media_assets (
  episode_id uuid primary key references public.drama_episodes(id) on delete cascade,
  provider text not null check (provider in ('cloudflare_stream','mux','other')),
  provider_asset_key text not null,
  playback_status text not null default 'processing' check (playback_status in ('processing','ready','failed','disabled')),
  updated_at timestamptz not null default now()
);

create table if not exists public.drama_credit_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  lifetime_purchased integer not null default 0 check (lifetime_purchased >= 0),
  lifetime_spent integer not null default 0 check (lifetime_spent >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.drama_credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  transaction_type text not null check (transaction_type in ('purchase','episode_unlock','full_drama_unlock','refund','bonus','adjustment')),
  credits integer not null check (credits > 0),
  stripe_session_id text unique,
  idempotency_key text not null unique,
  drama_id uuid references public.dramas(id) on delete set null,
  episode_number smallint check (episode_number between 1 and 5),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.drama_unlocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  drama_id uuid not null references public.dramas(id) on delete cascade,
  unlock_type text not null check (unlock_type in ('episode','full_drama')),
  episode_number smallint,
  credits_spent integer not null check (credits_spent >= 0),
  created_at timestamptz not null default now(),
  check (
    (unlock_type = 'episode' and episode_number is not null and episode_number between 2 and 5)
    or (unlock_type = 'full_drama' and episode_number is null)
  )
);
create unique index if not exists drama_unlocks_episode_unique
  on public.drama_unlocks(user_id, drama_id, episode_number)
  where unlock_type = 'episode';
create unique index if not exists drama_unlocks_full_unique
  on public.drama_unlocks(user_id, drama_id)
  where unlock_type = 'full_drama';

create table if not exists public.drama_memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan_key text not null check (plan_key in ('plus','premium','vip')),
  status text not null check (status in ('incomplete','trialing','active','past_due','canceled','unpaid')),
  stripe_customer_id text,
  stripe_subscription_id text unique,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists dramas_status_published_idx on public.dramas(status, published_at desc);
create index if not exists drama_episodes_drama_status_idx on public.drama_episodes(drama_id, status, episode_number);
create index if not exists drama_transactions_user_created_idx on public.drama_credit_transactions(user_id, created_at desc);
create index if not exists drama_unlocks_user_drama_idx on public.drama_unlocks(user_id, drama_id);

alter table public.dramas enable row level security;
alter table public.drama_episodes enable row level security;
alter table public.drama_media_assets enable row level security;
alter table public.drama_credit_wallets enable row level security;
alter table public.drama_credit_transactions enable row level security;
alter table public.drama_unlocks enable row level security;
alter table public.drama_memberships enable row level security;

drop policy if exists "Published dramas are readable" on public.dramas;
create policy "Published dramas are readable" on public.dramas
  for select to anon, authenticated using (status = 'published');

drop policy if exists "Published episodes are readable" on public.drama_episodes;
create policy "Published episodes are readable" on public.drama_episodes
  for select to anon, authenticated
  using (
    status = 'published'
    and exists (
      select 1 from public.dramas d
      where d.id = drama_episodes.drama_id and d.status = 'published'
    )
  );

drop policy if exists "Users can read own drama wallet" on public.drama_credit_wallets;
create policy "Users can read own drama wallet" on public.drama_credit_wallets
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Users can read own drama transactions" on public.drama_credit_transactions;
create policy "Users can read own drama transactions" on public.drama_credit_transactions
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Users can read own drama unlocks" on public.drama_unlocks;
create policy "Users can read own drama unlocks" on public.drama_unlocks
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Users can read own drama membership" on public.drama_memberships;
create policy "Users can read own drama membership" on public.drama_memberships
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.dramas, public.drama_episodes, public.drama_media_assets,
  public.drama_credit_wallets, public.drama_credit_transactions,
  public.drama_unlocks, public.drama_memberships from anon, authenticated;

grant select on public.dramas, public.drama_episodes to anon, authenticated;
grant select on public.drama_credit_wallets, public.drama_credit_transactions,
  public.drama_unlocks, public.drama_memberships to authenticated;

-- Writes to media, wallets, ledger, unlocks and memberships are intentionally
-- reserved for trusted Edge Functions/service role. No browser-side balance writes.

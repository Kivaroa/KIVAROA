-- KIVAROA audio stories: shared KC wallet, one-time unlock per story.
-- Apply in staging first. Audio playback URLs are issued by a trusted server function only.

create table if not exists public.audio_stories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 160),
  synopsis text not null default '' check (char_length(synopsis) <= 3000),
  cover_url text,
  duration_seconds integer not null check (duration_seconds between 30 and 14400),
  language_code text not null default 'cs-CZ',
  price_credits integer not null default 120 check (price_credits > 0),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audio_media_assets (
  audio_story_id uuid primary key references public.audio_stories(id) on delete cascade,
  provider text not null check (provider in ('cloudflare_stream','mux','other')),
  provider_asset_key text not null,
  playback_status text not null default 'processing'
    check (playback_status in ('processing','ready','failed','disabled')),
  updated_at timestamptz not null default now()
);

create table if not exists public.audio_story_unlocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  audio_story_id uuid not null references public.audio_stories(id) on delete cascade,
  credits_spent integer not null check (credits_spent > 0),
  created_at timestamptz not null default now(),
  unique (user_id, audio_story_id)
);

create index if not exists audio_stories_status_published_idx
  on public.audio_stories(status, published_at desc);
create index if not exists audio_unlocks_user_created_idx
  on public.audio_story_unlocks(user_id, created_at desc);

alter table public.audio_stories enable row level security;
alter table public.audio_media_assets enable row level security;
alter table public.audio_story_unlocks enable row level security;

drop policy if exists "Published audio stories are readable" on public.audio_stories;
create policy "Published audio stories are readable" on public.audio_stories
  for select to anon, authenticated using (status = 'published');

drop policy if exists "Users can read own audio story unlocks" on public.audio_story_unlocks;
create policy "Users can read own audio story unlocks" on public.audio_story_unlocks
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.audio_stories, public.audio_media_assets, public.audio_story_unlocks
  from anon, authenticated;
grant select on public.audio_stories to anon, authenticated;
grant select on public.audio_story_unlocks to authenticated;
revoke all on public.audio_media_assets from anon, authenticated;

alter table public.drama_credit_transactions
  drop constraint if exists drama_credit_transactions_transaction_type_check;
alter table public.drama_credit_transactions
  add constraint drama_credit_transactions_transaction_type_check
  check (transaction_type in (
    'purchase','episode_unlock','full_drama_unlock','audio_story_unlock',
    'refund','bonus','adjustment'
  ));

create or replace function public.unlock_audio_story(p_audio_story_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_cost integer;
  v_balance integer;
begin
  if v_user_id is null then raise exception 'authentication_required'; end if;
  if p_audio_story_id is null then raise exception 'invalid_audio_story'; end if;

  perform pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':' || p_audio_story_id::text, 0)
  );

  select s.price_credits into v_cost
  from public.audio_stories s
  where s.id = p_audio_story_id and s.status = 'published';
  if v_cost is null then raise exception 'audio_story_not_available'; end if;

  if exists (
    select 1 from public.audio_story_unlocks u
    where u.user_id = v_user_id and u.audio_story_id = p_audio_story_id
  ) then
    select coalesce(w.balance, 0) into v_balance
    from public.drama_credit_wallets w where w.user_id = v_user_id;
    return jsonb_build_object(
      'unlocked', true, 'already_unlocked', true,
      'balance', coalesce(v_balance, 0), 'credits_spent', 0
    );
  end if;

  update public.drama_credit_wallets
  set balance = balance - v_cost,
      lifetime_spent = lifetime_spent + v_cost,
      updated_at = now()
  where user_id = v_user_id and balance >= v_cost
  returning balance into v_balance;
  if v_balance is null then raise exception 'insufficient_credits'; end if;

  insert into public.drama_credit_transactions(
    user_id, transaction_type, credits, idempotency_key, metadata
  ) values (
    v_user_id, 'audio_story_unlock', v_cost,
    'audio:' || p_audio_story_id::text || ':' || v_user_id::text,
    jsonb_build_object('audio_story_id', p_audio_story_id)
  );

  insert into public.audio_story_unlocks(user_id, audio_story_id, credits_spent)
  values (v_user_id, p_audio_story_id, v_cost);

  return jsonb_build_object(
    'unlocked', true, 'already_unlocked', false,
    'balance', v_balance, 'credits_spent', v_cost
  );
end;
$$;

revoke all on function public.unlock_audio_story(uuid) from public, anon, authenticated;
grant execute on function public.unlock_audio_story(uuid) to authenticated;

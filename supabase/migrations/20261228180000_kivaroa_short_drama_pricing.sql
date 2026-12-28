-- KIVAROA 10-episode short-drama pricing model.
alter table public.dramas drop constraint if exists dramas_episode_count_check;
alter table public.dramas add constraint dramas_episode_count_check check (episode_count = 10);
alter table public.drama_episodes drop constraint if exists drama_episodes_episode_number_check;
alter table public.drama_episodes add constraint drama_episodes_episode_number_check check (episode_number between 1 and 10);
alter table public.drama_unlocks drop constraint if exists drama_unlocks_episode_number_check;
alter table public.drama_unlocks add constraint drama_unlocks_episode_number_check check (episode_number between 1 and 10);
alter table public.drama_credit_transactions drop constraint if exists drama_credit_transactions_episode_number_check;
alter table public.drama_credit_transactions add constraint drama_credit_transactions_episode_number_check check (episode_number between 1 and 10);
alter table public.drama_episodes drop column if exists is_free;
alter table public.drama_episodes add column is_free boolean generated always as (episode_number <= 2) stored;

create or replace function public.apply_drama_credit_purchase(
  p_user_id uuid, p_credits integer, p_stripe_session_id text,
  p_idempotency_key text, p_metadata jsonb default '{}'::jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_inserted uuid; v_balance integer;
begin
  if p_user_id is null or p_credits not in (300,550,840,1950,3750,8500,20000)
     or nullif(p_stripe_session_id,'') is null or nullif(p_idempotency_key,'') is null then
    raise exception 'invalid_purchase_arguments';
  end if;
  insert into public.drama_credit_wallets(user_id,balance,lifetime_purchased)
  values(p_user_id,0,0) on conflict(user_id) do nothing;
  insert into public.drama_credit_transactions(user_id,transaction_type,credits,stripe_session_id,idempotency_key,metadata)
  values(p_user_id,'purchase',p_credits,p_stripe_session_id,p_idempotency_key,coalesce(p_metadata,'{}'::jsonb))
  on conflict do nothing returning id into v_inserted;
  if v_inserted is not null then
    update public.drama_credit_wallets set balance=balance+p_credits,lifetime_purchased=lifetime_purchased+p_credits,updated_at=now()
    where user_id=p_user_id returning balance into v_balance;
  else
    select balance into v_balance from public.drama_credit_wallets where user_id=p_user_id;
  end if;
  return jsonb_build_object('applied',v_inserted is not null,'balance',v_balance);
end; $$;

create or replace function public.unlock_drama_episode(
  p_user_id uuid,p_drama_id uuid,p_episode_number smallint
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_episode_id uuid; v_balance integer; v_cost integer := 35;
begin
  if p_user_id is null or p_drama_id is null or p_episode_number not between 1 and 10 then
    raise exception 'invalid_unlock_arguments';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text||':'||p_drama_id::text,0));
  select e.id into v_episode_id from public.drama_episodes e join public.dramas d on d.id=e.drama_id
  where e.drama_id=p_drama_id and e.episode_number=p_episode_number and e.status='published' and d.status='published';
  if v_episode_id is null then raise exception 'episode_not_available'; end if;
  if p_episode_number <= 2 then
    return jsonb_build_object('unlocked',true,'free',true,'balance',
      (select coalesce(w.balance,0) from public.drama_credit_wallets w where w.user_id=p_user_id));
  end if;
  if exists(select 1 from public.drama_unlocks u where u.user_id=p_user_id and u.drama_id=p_drama_id
    and (u.unlock_type='full_drama' or (u.unlock_type='episode' and u.episode_number=p_episode_number))) then
    select coalesce(w.balance,0) into v_balance from public.drama_credit_wallets w where w.user_id=p_user_id;
    return jsonb_build_object('unlocked',true,'already_unlocked',true,'balance',coalesce(v_balance,0));
  end if;
  update public.drama_credit_wallets set balance=balance-v_cost,lifetime_spent=lifetime_spent+v_cost,updated_at=now()
  where user_id=p_user_id and balance>=v_cost returning balance into v_balance;
  if v_balance is null then raise exception 'insufficient_credits'; end if;
  insert into public.drama_credit_transactions(user_id,transaction_type,credits,idempotency_key,drama_id,episode_number)
  values(p_user_id,'episode_unlock',v_cost,'episode:'||p_drama_id::text||':'||p_episode_number::text,p_drama_id,p_episode_number);
  insert into public.drama_unlocks(user_id,drama_id,unlock_type,episode_number,credits_spent)
  values(p_user_id,p_drama_id,'episode',p_episode_number,v_cost);
  return jsonb_build_object('unlocked',true,'balance',v_balance,'credits_spent',v_cost);
end; $$;

create or replace function public.unlock_full_drama(p_user_id uuid,p_drama_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_balance integer; v_cost integer := 249;
begin
  if p_user_id is null or p_drama_id is null then raise exception 'invalid_unlock_arguments'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text||':'||p_drama_id::text,0));
  if not exists(select 1 from public.dramas d where d.id=p_drama_id and d.status='published') then
    raise exception 'drama_not_available';
  end if;
  if exists(select 1 from public.drama_unlocks u where u.user_id=p_user_id and u.drama_id=p_drama_id and u.unlock_type='full_drama') then
    select balance into v_balance from public.drama_credit_wallets where user_id=p_user_id;
    return jsonb_build_object('unlocked',true,'already_unlocked',true,'balance',coalesce(v_balance,0));
  end if;
  update public.drama_credit_wallets set balance=balance-v_cost,lifetime_spent=lifetime_spent+v_cost,updated_at=now()
  where user_id=p_user_id and balance>=v_cost returning balance into v_balance;
  if v_balance is null then raise exception 'insufficient_credits'; end if;
  insert into public.drama_credit_transactions(user_id,transaction_type,credits,idempotency_key,drama_id)
  values(p_user_id,'full_drama_unlock',v_cost,'full:'||p_drama_id::text,p_drama_id);
  insert into public.drama_unlocks(user_id,drama_id,unlock_type,episode_number,credits_spent)
  values(p_user_id,p_drama_id,'full_drama',null,v_cost);
  return jsonb_build_object('unlocked',true,'balance',v_balance,'credits_spent',v_cost);
end; $$;

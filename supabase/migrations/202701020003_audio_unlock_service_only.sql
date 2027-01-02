-- Restrict audio unlock RPC to the trusted Edge Function service role.
drop function if exists public.unlock_audio_story(uuid);
create or replace function public.unlock_audio_story(p_user_id uuid, p_audio_story_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cost integer;
  v_balance integer;
begin
  if p_user_id is null then raise exception 'invalid_user'; end if;
  if p_audio_story_id is null then raise exception 'invalid_audio_story'; end if;

  perform pg_advisory_xact_lock(
    hashtextextended(p_user_id::text || ':' || p_audio_story_id::text, 0)
  );

  select s.price_credits into v_cost
  from public.audio_stories s
  where s.id = p_audio_story_id and s.status = 'published';
  if v_cost is null then raise exception 'audio_story_not_available'; end if;

  if exists (select 1 from public.audio_story_unlocks u
    where u.user_id = p_user_id and u.audio_story_id = p_audio_story_id) then
    select coalesce(w.balance, 0) into v_balance
    from public.drama_credit_wallets w where w.user_id = p_user_id;
    return jsonb_build_object('unlocked', true, 'already_unlocked', true,
      'balance', coalesce(v_balance, 0), 'credits_spent', 0);
  end if;

  update public.drama_credit_wallets
  set balance = balance - v_cost, lifetime_spent = lifetime_spent + v_cost, updated_at = now()
  where user_id = p_user_id and balance >= v_cost
  returning balance into v_balance;
  if v_balance is null then raise exception 'insufficient_credits'; end if;

  insert into public.drama_credit_transactions(user_id, transaction_type, credits, idempotency_key, metadata)
  values (p_user_id, 'audio_story_unlock', v_cost,
    'audio:' || p_audio_story_id::text || ':' || p_user_id::text,
    jsonb_build_object('audio_story_id', p_audio_story_id));

  insert into public.audio_story_unlocks(user_id, audio_story_id, credits_spent)
  values (p_user_id, p_audio_story_id, v_cost);

  return jsonb_build_object('unlocked', true, 'already_unlocked', false,
    'balance', v_balance, 'credits_spent', v_cost);
end;
$$;
revoke all on function public.unlock_audio_story(uuid,uuid) from public, anon, authenticated;
grant execute on function public.unlock_audio_story(uuid,uuid) to service_role;

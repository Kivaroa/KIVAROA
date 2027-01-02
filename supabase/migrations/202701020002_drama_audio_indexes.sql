-- Cover foreign keys used for joins and parent-row deletes.
create index if not exists drama_credit_transactions_drama_idx
  on public.drama_credit_transactions(drama_id);
create index if not exists drama_unlocks_drama_idx
  on public.drama_unlocks(drama_id);
create index if not exists audio_story_unlocks_story_idx
  on public.audio_story_unlocks(audio_story_id);

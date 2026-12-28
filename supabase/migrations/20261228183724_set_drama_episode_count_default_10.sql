-- Keep the default aligned with the product's fixed 10-episode drama format.
alter table public.dramas
  alter column episode_count set default 10;

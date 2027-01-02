-- Private Supabase Storage bucket for KIVAROA audio.
alter table public.audio_media_assets
  drop constraint if exists audio_media_assets_provider_check;
alter table public.audio_media_assets
  add constraint audio_media_assets_provider_check
  check (provider in ('supabase_storage','cloudflare_stream','mux','other'));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values (
  'kivaroa-audio','kivaroa-audio',false,262144000,
  array['audio/mpeg','audio/mp4','audio/aac','audio/ogg','audio/wav','audio/x-wav']
)
on conflict (id) do update
set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

# KIVAROA — drama and audio platform implementation

## Product rules

### Short dramas
- Each drama has 10 episodes.
- Episodes 1 and 2 are free.
- One paid episode costs 35 KC.
- Full-drama unlock costs 249 KC.
- Unlocked entitlements are permanent on the user's account.

### Audio stories
- One complete audio story costs 120 KC (approximately €1.60 at the current 300 KC / €3.99 pack rate).
- Audio and video use the same `drama_credit_wallets` wallet.
- A user pays once per audio story; repeat unlock attempts do not charge again.
- Audio is stored in the private Supabase Storage bucket `kivaroa-audio`.
- Playback URLs are signed for 30 minutes and issued only after checking the user's entitlement.

### Audience and localization
- Target market: Czechia and Slovakia.
- Spoken audio/dubbing: Czech.
- Subtitles: Czech and Slovak where applicable.

## Current implementation

### Frontend
- Responsive portal and drama catalogue in `index.html`.
- Published drama catalogue loads from Supabase; sample cards remain as a fallback until published records exist.
- Drama detail supports episode and full-drama unlock calls.
- Drama playback requests a short-lived Cloudflare Stream URL.
- Audio catalogue loads published audio stories.
- Audio cards show the user's ownership state and call the audio unlock endpoint.
- Owned audio stories request a short-lived signed URL and play through the native HTML audio player.
- Shared wallet balance is refreshed after successful unlocks.

### Database (staging)
- `dramas`, `drama_episodes`, `drama_media_assets`.
- `drama_credit_wallets`, `drama_credit_transactions`, `drama_unlocks`, `drama_memberships`.
- `audio_stories`, `audio_media_assets`, `audio_story_unlocks`.
- Private Storage bucket: `kivaroa-audio`.
- Audio asset metadata is private; browser roles cannot read provider asset keys.
- Credit and unlock operations are server-side and idempotent.

### Deployed Edge Functions (staging)
- `create-drama-credit-checkout`
- `drama-credit-webhook`
- `unlock-drama-content`
- `get-drama-playback`
- `unlock-audio-story`
- `get-audio-playback`

## Current verified status

- Staging database changes for audio catalogue, unlocks and private storage are applied.
- The private audio bucket exists with a 250 MiB file limit and audio MIME allowlist.
- Audio unlock and signed playback Edge Functions are active with JWT verification.
- Audio unlock database operation was tested transactionally: first unlock debited 120 KC; repeat unlock debited 0 KC; exactly one entitlement row existed. The test transaction was rolled back.
- Frontend source is connected to both audio and drama unlock/playback endpoints.
- Production Supabase project has not been changed.

## Not yet complete

- No audio stories are published and no audio files have been uploaded.
- No drama or episode is published; no video assets are ready.
- Stripe checkout/webhook has not passed a full test-mode purchase round trip.
- Membership subscription lifecycle and ad delivery are not implemented.
- Admin content-management and media-upload interface is not implemented.
- Auth leaked-password protection remains disabled in staging.
- Static frontend deployment status after the latest GitHub commits has not been confirmed.

## Required media workflow

For an audio story:
1. Create a draft row in `audio_stories` with `price_credits = 120`.
2. Upload the licensed audio file to the private `kivaroa-audio` bucket.
3. Insert the matching row in `audio_media_assets` with `provider = 'supabase_storage'`, the object path in `provider_asset_key`, and `playback_status = 'ready'`.
4. Publish the story by setting `status = 'published'` and `published_at = now()`.
5. Test unlock and playback using a staging test account.

For a drama:
1. Complete all 10 episode records and confirm episode 1–2 are free.
2. Upload video assets to Cloudflare Stream.
3. Link each episode to its private asset record and mark playback ready.
4. Publish episodes and drama only after media QA.
5. Test free playback, single-episode unlock, full-drama unlock and concurrent requests.

## Release gates

- Complete Stripe test-mode checkout, webhook signature, duplicate delivery and refund tests.
- Test cross-user isolation for wallets, transactions, unlocks and media metadata.
- Test private audio and video playback expiry and unauthorized access.
- Enable leaked-password protection.
- Confirm the frontend deployment points to staging until production acceptance.
- Do not activate or modify production before staging acceptance.

# KIVAROA — product and technical architecture

## Product

KIVAROA is a CZ/SK entertainment platform for short AI dramas and audio stories.

- Spoken language: Czech dubbing and Czech audio narration.
- Subtitles: Czech and Slovak.
- Drama format: 10 short episodes per title.
- First two episodes are free.
- Paid episode: 35 KC.
- Full drama: 249 KC.
- One audio story: 120 KC (approximately €1.60 at the current 300 KC / €3.99 pack rate).
- Video and audio share one KC wallet.
- Memberships are separate from the credit wallet; subscription billing remains to be completed.

## Monetization

### Credit packs currently configured server-side

| Credits | Price |
|---:|---:|
| 300 KC | €3.99 |
| 550 KC | €6.59 |
| 840 KC | €8.79 |
| 1,950 KC | €19.79 |
| 3,750 KC | €32.99 |
| 8,500 KC | €65.99 |
| 20,000 KC | €109.99 |

Do not alter the prices in the browser. The Edge Functions validate fixed pack IDs and server-side amounts.

### Content unlocks

- `unlock_drama_episode`: atomic debit and one-time entitlement.
- `unlock_full_drama`: atomic full-drama debit and entitlement.
- `unlock_audio_story`: atomic debit of the audio story's database-defined KC price and permanent entitlement.
- Duplicate unlock requests must not charge the user twice.

## Architecture

- **Frontend:** static responsive site/PWA in `index.html`.
- **Repository:** GitHub `Kivaroa/KIVAROA`.
- **Auth and database:** Supabase Auth + Postgres.
- **Payments:** Stripe Checkout and signature-verified Edge Function webhook.
- **Video:** Cloudflare Stream, with short-lived playback tokens.
- **Audio:** private Supabase Storage bucket `kivaroa-audio`, with 30-minute signed playback URLs.
- **Credit accounting:** `drama_credit_wallets` and `drama_credit_transactions`.
- **Entitlements:** `drama_unlocks` and `audio_story_unlocks`.

## Data model

| Table | Purpose |
|---|---|
| `dramas` | Drama catalogue and publication status |
| `drama_episodes` | Ten episodes per drama, two free |
| `drama_media_assets` | Private video provider asset mapping |
| `drama_credit_wallets` | User KC balance and lifetime totals |
| `drama_credit_transactions` | Purchase and content-unlock ledger |
| `drama_unlocks` | Episode and full-drama entitlements |
| `drama_memberships` | Plus/Premium/VIP subscription state |
| `audio_stories` | Audio catalogue, price and publication status |
| `audio_media_assets` | Private audio storage object mapping |
| `audio_story_unlocks` | Permanent audio-story entitlements |

RLS is enabled on all public content and account tables. Private media asset metadata has no browser read policy. Wallet and ledger writes are server-only.

## Deployed staging Edge Functions

- `create-drama-credit-checkout`
- `drama-credit-webhook`
- `unlock-drama-content`
- `get-drama-playback`
- `unlock-audio-story`
- `get-audio-playback`

## Current release status

- Staging has five draft dramas and 50 draft episodes; none is published.
- Audio catalogue tables and private bucket are installed; no audio stories or files are published.
- Audio unlock and signed playback endpoints are deployed and the database debit/idempotency logic has passed a rollback-only test.
- Frontend source calls drama and audio unlock/playback endpoints.
- Full Stripe purchase testing, recurring memberships, ad delivery, admin publishing tools and actual media assets remain outstanding.
- The production Supabase project has not been changed.

## Security and release requirements

- Never expose Supabase service-role, Stripe secret or provider API tokens to the browser or repository.
- Keep all credit prices and wallet changes server-side.
- Keep media buckets private and issue short-lived signed URLs only after entitlement checks.
- Test cross-user isolation, concurrent unlocks, duplicate webhook delivery, refunds and expired playback URLs.
- Enable leaked-password protection.
- Keep staging and production isolated; production activation requires explicit acceptance after staging QA.

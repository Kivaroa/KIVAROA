# KIVAROA Drama — implementation notes

## Implemented on the development branch
- Responsive streaming portal UI with genre filters, drama detail, five-episode presentation and existing Supabase Auth.
- Credit pack buttons call the server-side `create-drama-credit-checkout` Edge Function and redirect to Stripe Checkout.
- Signed-in users see the drama wallet balance when the database migration is installed.
- Published drama records are loaded from Supabase; sample cards remain as a fallback until the first catalogue is published.
- Server-side SQL operations for credit purchase allocation and episode/full-drama unlocks are atomic and restricted to `service_role`.
- Edge Function source added for signature-verified Stripe credit webhook and authenticated content unlock.
- Existing production branch remains untouched. Changes are in `feat/ai-drama-streaming-portal` / PR #10.

## Product rules encoded
- Episode 1 is free.
- Paid episode: 59 KC.
- Full drama: 199 KC.
- Credit packs: 300 KC / €3.49; 700 KC / €6.99; 1,500 KC / €13.99; 3,500 KC / €29.99.
- Memberships remain separate from credit balances.

## Supabase migration order
1. `202612280001_drama_catalog.sql`
2. `202612280002_drama_atomic_operations.sql`

Both migrations are committed but **not applied**. Apply them to a staging project first, inspect RLS and function privileges, and run tests before production. Existing legacy credit tables and functions are intentionally not modified.

## Edge Functions added (source only; not deployed)
- `create-drama-credit-checkout`: validates the authenticated Supabase user and creates Stripe Checkout using a server-side allowlist of pack IDs and prices.
- `drama-credit-webhook`: verifies Stripe signatures and mode, validates paid session metadata and allocates credits through an idempotent database RPC.
- `unlock-drama-content`: authenticates the user and calls the atomic server-side episode/full-drama unlock RPC.

Required environment variables are the existing Supabase/Stripe values:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-side only)
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_EXPECT_LIVEMODE` (explicitly `true` for live or `false` for test)
- `ALLOWED_ORIGIN` (recommended; exact deployed site origin)
- `APP_BASE_URL` for the checkout function

The Stripe webhook endpoint must subscribe to `checkout.session.completed`. Do not point the live webhook at the new function until the matching database migration is applied and test-mode purchases have passed.

## Not connected / requires external assets or credentials
- Video hosting and signed playback. No video provider, account ID, API token, or actual licensed video assets were supplied. No episode unlock is exposed as a working purchase in the UI until playback is ready.
- Recurring Plus/Premium/VIP Stripe subscriptions and cancellation/renewal synchronization.
- Ad serving, consent controls, frequency caps and ad measurement.
- Admin-only content management, upload pipeline and moderation.
- Production deploy and merge.

## Security / release checklist
- Never put Stripe secret, Supabase service-role key, video API token or signed playback secret in frontend code.
- Confirm RLS denies cross-user wallet, transaction, unlock and membership reads.
- Test duplicate Stripe webhook delivery and replay protection.
- Test partial/full refunds, disputes and membership lifecycle before enabling billing.
- Test concurrent unlock requests and insufficient balance.
- Verify that unpublished dramas and media asset identifiers are not exposed.
- Use only original/licensed drama artwork, audio and video.
- Do not merge PR #10 or deploy production before staging acceptance.

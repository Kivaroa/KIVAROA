# KIVAROA Drama — implementation notes

## Current frontend
The new `index.html` is a responsive drama-streaming portal prototype with:
- Drama catalogue and genre filters.
- Drama detail modal with five episodes.
- Free episode 1, 59 KC per paid episode, 199 KC for full drama.
- Free / Plus / Premium / VIP plan comparison.
- Credit pack pricing display.
- Existing Supabase sign-in/sign-up flow retained.

## Not live yet
The current drama cards are sample catalogue data. There are no uploaded videos, signed playback URLs, ad network integration, live Stripe credit pack updates or recurring membership checkout. The UI explicitly communicates these limitations rather than pretending payments or playback work.

## Backend migration
`supabase/migrations/202612280001_drama_catalog.sql` adds a separate drama data model without changing existing KIVAROA tables:
- Published drama and episode metadata.
- Private video provider asset mapping.
- Separate drama credit wallet and immutable transaction ledger.
- Per-episode and full-drama unlock records.
- Membership state synced from Stripe.
- RLS policies for public catalogue reads and user-owned account records.

Review and apply this migration in Supabase staging before implementing Edge Functions. Do not expose `drama_media_assets` or allow browser writes to wallets, transactions, unlocks or memberships.

## Next implementation steps
1. Apply migration in staging and verify RLS.
2. Build Edge Functions for credit checkout, verified Stripe webhook, membership checkout/webhook, episode unlock and signed playback.
3. Connect Cloudflare Stream or Mux and upload licensed AI drama assets.
4. Add ad placement rules: Free ads between each episode plus random browsing ads and banners; Plus ads before and after the full drama only; Premium and VIP ad-free.
5. Add admin-only content management and moderation.
6. Run authenticated end-to-end tests before production.

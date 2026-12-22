# Supabase setup — KIVAROA

This repository is connected to the KIVAROA Supabase project. The frontend uses the public project URL and publishable key from `supabase-config.js`; these are browser-safe only because private tables are protected by Row Level Security. Never place a Supabase secret/service-role key or an OpenAI key in the frontend.

## Current backend

The production project is `ouwvgnxqjyntjrrffjdx` in `eu-central-1`.

The database currently contains:
- profiles and user preferences;
- savings goals, saved plans and planner tasks;
- credit wallets and an append-only credit transaction ledger;
- AI usage tables;
- Row Level Security enabled on the public user-data tables.

New accounts receive 20 welcome credits. The RPC `apply_kivaroa_credit_transaction` is executable only by `service_role`; the browser must never call it directly.

## Food & Nutrition function

The deployed function is `generate-food-plan`.

- Requires a valid Supabase user JWT at the platform gateway.
- Validates the signed-in user and input bounds.
- Charges 20 KC through the privileged, idempotent credit RPC.
- Calls the OpenAI Responses API using the server-side `OPENAI_API_KEY`.
- Saves the validated seven-day plan for the authenticated user.
- Refunds the 20 KC charge if generation or saving fails.

The function reads `OPENAI_MODEL` when configured; otherwise it falls back to the model identifier in the source. Confirm that the configured model is available to the connected OpenAI API account before public launch.

## Required server-side secrets

Check these in Supabase Dashboard → Edge Functions → Secrets. Do not paste secret values into GitHub or the frontend.

- `OPENAI_API_KEY` — required for generation.
- `OPENAI_MODEL` — recommended; set to a model available to the API account.
- `ALLOWED_ORIGIN` — recommended; set to the exact production KIVAROA origin.

Supabase injects the project URL and legacy API keys into Edge Functions in compatible environments. The function currently expects `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`; verify these are available in the deployed runtime. Never expose the service-role key to the browser.

## Authentication

In Supabase Authentication → URL Configuration:
1. Set the Site URL to the verified production KIVAROA website.
2. Add the exact production website URL to Redirect URLs.
3. Choose whether email confirmation is required.
4. Test registration, confirmation, sign-in, session refresh and sign-out.

## Payment integration — not yet connected

Credit packs are displayed in the frontend, but no checkout or payment webhook is deployed. Before enabling purchases:
1. Create one-time products/prices in the payment provider.
2. Create a server-side checkout-session function that derives pack and price from a trusted server-side product map.
3. Create a webhook endpoint with JWT verification disabled only for that webhook, and verify the provider's raw-body signature.
4. Deduplicate webhook event IDs and credit each successful payment exactly once using the credit transaction ledger.
5. Test successful payments, failed payments, duplicate webhooks, refunds and chargebacks in test mode.

## Production test checklist

- [ ] Create a test user and confirm the 20 KC welcome credit is granted exactly once.
- [ ] Verify a user can read only their own wallet, transactions, preferences and plans.
- [ ] Verify anon and authenticated roles cannot execute the privileged credit RPC.
- [ ] Generate a seven-day plan and confirm exactly 20 KC are charged.
- [ ] Force a generation/save failure and confirm credits are refunded exactly once.
- [ ] Confirm an invalid or expired JWT is rejected.
- [ ] Verify the configured OpenAI model and all required secrets.
- [ ] Complete payment webhook tests before enabling credit purchases.

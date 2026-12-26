# KIVAROA – product and backend architecture

## Product boundary

KIVAROA is one personal daily-life assistant, not a collection of unrelated mini-apps. The first release should solve repeatable planning jobs well, let users save the results, and charge only when they use paid AI actions.

## MVP sequence

1. **Food & Nutrition** – production-shaped weekly meal plan workflow with budget, servings, allergies, preferences, equipment, credit metering and saved output; requires live authenticated QA.
2. **Fitness** – saved deterministic training templates; AI personalization is not connected.
3. **Smart Goals** – authenticated savings goals and progress tracking.
4. **Daily Planner** – authenticated tasks, due dates, priorities and completion state.
5. **Smart Finance** – local manual monthly budget calculator; no bank connectivity or cloud sync.
6. **Smart Shopping** – local manual offer comparison including delivery; no licensed live product feed.

## Monetization: credit-only

No subscriptions, monthly memberships or automatic renewals.

| Credit pack | Credits | One-time price |
|---|---:|---:|
| Starter | 80 KC | €5.99 |
| Standard | 220 KC | €12.99 |
| Premium | 500 KC | €24.99 |
| Ultimate | 1,100 KC | €49.99 |

New users receive 20 KC once at signup.

| Action | Credit cost |
|---|---:|
| Daily meal plan | 5 KC |
| Weekly meal plan | 20 KC |
| Meal edit | 2 KC |
| Workout plan | 12 KC |
| Budget analysis | 8 KC |
| Daily plan | 3 KC |
| Complex AI task | from 10 KC |

These are product prices. Every AI action must have its server-side price defined before release. Never trust a client-supplied credit amount.

## Architecture

- **Web/PWA:** static frontend on GitHub Pages.
- **Identity and database:** Supabase Auth + Postgres.
- **AI:** Supabase Edge Functions; provider secrets remain server-side.
- **Credit accounting:** `credit_wallets` balance plus `credit_transactions` append-only ledger. Atomic RPC applies purchases, usage, refunds and bonuses with idempotency keys.
- **Payments:** one-time Stripe Checkout for credit packs, followed by a signature-verified webhook. The webhook must be idempotent and must be the only path that adds purchased credits.
- **Shopping data:** separately selected and licensed product search provider. No scraped or fabricated price data.

No external service is considered connected until its credentials, policies and production tests exist.

## Data model

| Table | Purpose | Ownership |
|---|---|---|
| profiles | display name, locale, timezone | one row per auth user |
| user_preferences | units, dietary preferences, planning defaults | user-owned |
| goals | target amount, saved amount, target date | user-owned |
| plans | generated meal/workout plans and metadata | user-owned |
| planner_tasks | task title, due date, completion state | user-owned |
| credit_wallets | current balance and lifetime totals | server-managed |
| credit_transactions | immutable purchase, usage, refund and bonus ledger | server-managed |
| ai_usage | per-request model and cost metering | server-managed |
| ai_usage_monthly | monthly usage counters/limits | server-managed |

Every user-owned table must have Row Level Security enabled. The client may read its own wallet balance but cannot directly update wallets or write credit transactions. Credit changes must go through a trusted server/RPC path. The credit RPC must not be executable by `anon` or `authenticated`; only the trusted server role may call it.

## AI request contract

Example request:

    {
      "module": "food",
      "input": {
        "goal": "maintenance",
        "weekly_budget": 65,
        "currency": "EUR",
        "servings": 1,
        "allergies": [],
        "preferences": [],
        "equipment": ["stove", "oven"]
      }
    }

The server authenticates the user, validates and bounds the input, checks and atomically charges the server-defined credit cost, calls the model, validates structured output, stores the result, and refunds credits on generation or persistence failure. The client treats generated content as a suggestion and displays relevant safety caveats.

## API surface

- POST `/functions/v1/generate-food-plan` – authenticate, charge 20 KC, generate and save a 7-day meal plan.
- GET `/rest/v1/plans` – retrieve the authenticated user's saved plans under RLS.
- POST/PATCH `/rest/v1/goals` – manage goals under RLS.
- POST `/functions/v1/create-credit-checkout` – deployed; creates one-time checkout for a fixed server-side credit pack.
- POST `/functions/v1/stripe-credit-webhook` – deployed; verifies Stripe signatures and applies purchases/refunds idempotently.
- Payment secrets, webhook endpoint registration, expected live/test mode and a full Stripe round-trip still require verification.

## Security and privacy

- Never put service-role keys, AI keys or Stripe secret keys in browser code or Git.
- Enable RLS on every table containing user data; default-deny access.
- Do not let clients choose credit costs, transaction types or wallet balances.
- Use idempotency keys for checkout webhooks and credit transactions.
- Validate and limit request size, rate and model tokens on the server.
- Store only data needed to deliver the product.
- Provide account export and deletion before public launch.
- Do not store sensitive medical information in the initial fitness/food profile. Ask only for necessary constraints and clearly explain their use.
- Log request IDs and operational metrics, not raw private prompts by default.

## Release gates

1. Run authenticated Food & Nutrition end-to-end tests, including credit deduction, persistence and refund paths.
2. Verify Stripe test-mode checkout, duplicate webhook delivery, refunds and dispute handling before enabling live payments.
3. Add a validated AI Fitness workflow with server-side credit metering if demand justifies its model cost.
4. Select a licensed live product data provider before advertising live Smart Shopping prices.
5. Add cloud persistence for Finance if cross-device sync is required.
6. Complete privacy, deletion/export, monitoring, rate limits and abuse protections before public launch.

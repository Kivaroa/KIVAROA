# KIVAROA – product and backend architecture

## Product boundary

KIVAROA is one personal daily-life assistant, not a collection of unrelated mini-apps. The first release should solve repeatable planning jobs well, let users save the results, and charge only when they use paid AI actions.

## MVP sequence

1. **Food & Nutrition** – weekly meal plan with budget, servings, allergies, dietary preferences and available equipment.
2. **Fitness** – weekly training plan with goal, experience, schedule, equipment and limitations.
3. **Smart Goals** – savings target and progress, linked to the user's budget.
4. **Daily Planner** – tasks and a simple daily schedule.
5. **Smart Finance** – manual budget first; do not imply bank connectivity.
6. **Smart Shopping** – add only after a licensed product data source is selected.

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
| Weekly meal plan | 18 KC |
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

- POST `/functions/v1/generate-food-plan` – authenticate, charge 18 KC, generate and save a 7-day meal plan.
- GET `/rest/v1/plans` – retrieve the authenticated user's saved plans under RLS.
- POST/PATCH `/rest/v1/goals` – manage goals under RLS.
- Future: POST `/functions/v1/create-credit-checkout` – create one-time checkout for a fixed server-side credit pack.
- Future: POST `/functions/v1/stripe-webhook` – verify Stripe signatures and credit the wallet exactly once.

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

1. Finish and test Food & Nutrition end to end, including credit deduction and refunds.
2. Add one-time credit checkout and webhook, then test duplicate webhook delivery.
3. Implement and test Fitness generation and saved history.
4. Add other modules based on user demand and retention.
5. Complete privacy, deletion/export, monitoring and abuse protections before public launch.

# KIVAROA

**Your everyday life, simplified.**

KIVAROA is an everyday-life AI assistant bringing food and nutrition, fitness, smart shopping, personal finance, savings goals and daily planning into one place.

## Product modules

- **Food & Nutrition** — meal planning based on budget, dietary preferences, allergies and kitchen equipment.
- **Fitness** — workout planning based on goals, experience, schedule and available equipment.
- **Smart Shopping** — product discovery and comparison of prices, merchants and delivery options.
- **Smart Finance** — personal budget overview and spending plans.
- **Smart Goals** — savings targets and progress tracking.
- **Daily Planner** — tasks and day planning.

## Monetization: credits only

KIVAROA does not use subscriptions, monthly memberships or automatic renewals. Users buy one-time credit packs and spend credits when they generate or update AI outputs.

| Credit pack | Credits | Price |
|---|---:|---:|
| Starter | 80 KC | €5.99 |
| Standard | 220 KC | €12.99 |
| Premium | 500 KC | €24.99 |
| Ultimate | 1,100 KC | €49.99 |

New accounts receive 20 welcome credits.

### Planned credit costs

| Action | Cost |
|---|---:|
| Daily meal plan | 5 KC |
| Weekly meal plan | 18 KC |
| Meal edit | 2 KC |
| Workout plan | 12 KC |
| Budget analysis | 8 KC |
| Daily plan | 3 KC |
| Complex AI task | from 10 KC |

The deployed Food & Nutrition Edge Function currently charges 18 KC for a weekly meal plan. Other action prices are product rules to implement as their modules become AI-enabled.

## Current implementation

The `rebrand-life-assistant` branch contains:
- responsive single-page frontend and PWA shell;
- six module entry points;
- Supabase Auth client integration;
- Supabase Postgres tables protected by Row Level Security;
- credit wallets, transaction ledger and a 20 KC signup bonus;
- server-side credit transaction RPC with idempotency protection;
- deployed `generate-food-plan` Edge Function, which validates the signed-in user, charges 18 KC, generates a structured 7-day meal plan and refunds credits if generation or saving fails;
- local demo savings goal and manual budget calculator.

The credit pack checkout is not connected yet. Fitness, Smart Shopping, Smart Finance, Smart Goals, Daily Planner and the general assistant are not yet backed by production AI workflows. Smart Shopping does not retrieve live prices.

## Next engineering phases

1. Connect and test the complete Food & Nutrition flow end to end, including credit deduction and refunds.
2. Add one-time credit pack checkout and a verified payment webhook that credits the wallet exactly once.
3. Build AI-backed Fitness and saved plan history.
4. Implement remaining modules in priority order, with server-side credit metering for every paid AI action.
5. Add licensed product/price data for Smart Shopping.
6. Complete privacy, account export/deletion, monitoring, abuse limits and production tests.

## Product integrity and security

- Never fabricate live product prices, stock, merchants or availability.
- Treat allergies and stated limitations as strict constraints in generated plans.
- Keep AI and payment secrets server-side; never commit secrets to Git.
- Enforce credit balances and usage on the server, never only in the browser.
- Use an append-only transaction ledger, idempotency keys and atomic balance updates.
- Protect user data with authentication and Row Level Security.

## Hosting

The frontend prototype is hosted through GitHub Pages. The current development work is in the `rebrand-life-assistant` branch and its pull request; it is not yet merged into `main`.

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

| Action | Planned cost |
|---|---:|
| Daily meal plan | 5 KC |
| Weekly meal plan | 20 KC |
| Meal edit | 2 KC |
| Workout plan | 12 KC |
| Budget analysis | 8 KC |
| Daily plan | 3 KC |
| Complex AI task | from 10 KC |

Only the weekly meal plan is currently connected to paid AI generation and charges 20 KC server-side. The other prices are product rules for future modules.

## Current implementation

- Responsive single-page frontend and PWA shell, published through GitHub Pages.
- Supabase Auth sign-up, sign-in, session handling and sign-out connected in the frontend.
- Supabase Postgres schema with Row Level Security on user data tables.
- Credit wallets, transaction ledger, one-time welcome bonus and idempotent server-side credit transaction RPC.
- Deployed `generate-food-plan` Edge Function. It requires a valid JWT, validates inputs, charges 20 KC, generates a structured seven-day meal plan, saves it to the signed-in user's account and refunds credits when generation or persistence fails.
- Credit balance is displayed in the signed-in user's header.
- Smart Goals and the basic Finance calculator currently use local/demo data.

## Not yet production-complete

- One-time Stripe Checkout and a signature-verified credit webhook are deployed. Their production secrets, Stripe endpoint configuration, live/test mode and a real payment round-trip still require verification before accepting public payments.
- The general AI assistant remains a clearly labelled UI placeholder; it does not claim to generate answers.
- Fitness currently creates and saves a structured template plan; it is not AI-generated and does not charge credits.
- Smart Shopping currently compares offers entered by the user, including delivery costs. It has no live product-price, merchant or stock feed.
- Smart Finance currently calculates a monthly budget locally on the device; it is not connected to bank accounts or cross-device finance sync.
- Smart Goals and Daily Planner use authenticated Supabase tables and account-scoped data.
- The production OpenAI model and required Edge Function secrets still need a live configuration check and a real authenticated end-to-end meal-plan generation test.
- Account export/deletion, rate limits, monitoring and broader privacy/abuse controls need to be completed before public launch.


## Engineering priorities

1. Verify Food & Nutrition end to end with a real test account and production AI configuration.
2. Verify Stripe Checkout and webhook in test mode, then confirm live-mode configuration before public sales.
3. Expand Fitness from saved templates to a validated AI workflow with server-side credit metering.
4. Add a production AI endpoint for the general assistant and define credit costs per paid action.
5. Integrate a licensed product/price source for Smart Shopping.
6. Move Finance calculations to account-backed storage if cross-device sync is required; complete account export/deletion, rate limits, monitoring and production QA.

## Current module behavior

| Module | Current behavior | Data scope |
|---|---|---|
| Food & Nutrition | AI-generated seven-day meal plan, saved recipes and shopping list | Supabase account |
| Fitness | Structured training template saved as a plan | Supabase account |
| Smart Shopping | Manual offer comparison including delivery | This device |
| Smart Finance | Monthly budget calculator | This device |
| Smart Goals | Create goals and update saved progress | Supabase account |
| Daily Planner | Create tasks, set due dates/priorities and mark complete | Supabase account |
| General assistant | UI placeholder; no AI response endpoint | Not connected |

## Security principles

- Never fabricate live product prices, stock, merchants or availability.
- Treat allergies and stated limitations as strict constraints in generated plans.
- Keep AI and payment secrets server-side; never commit secrets to Git.
- Enforce credit balances and usage on the server, never only in the browser.
- Use an append-only transaction ledger, idempotency keys and atomic balance updates.
- Protect user data with authentication and Row Level Security.

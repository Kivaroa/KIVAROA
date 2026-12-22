# KIVAROA – product and backend architecture

## Product boundary

KIVAROA should behave as one personal daily-life assistant, not a collection of unrelated mini-apps. The first release should solve one repeatable job exceptionally well: turn a user's goal, constraints and budget into an actionable plan they can save and revisit.

## Recommended MVP sequence

1. **Food & Nutrition** – weekly meal plan with budget, servings, allergies, dietary preferences and available equipment.
2. **Fitness** – weekly training plan with goal, experience, schedule, equipment and limitations.
3. **Smart Goals** – savings target and progress, linked to the user's budget.
4. **Daily Planner** – tasks and a simple daily schedule.
5. **Smart Finance** – manual budget first; do not imply bank connectivity.
6. **Smart Shopping** – add only after a licensed product data source is selected.

The first paid value should be repeatable AI planning and saved history, not a large menu of shallow features.

## Proposed architecture

- **Web/PWA:** static frontend on GitHub Pages.
- **Backend and identity:** Supabase Auth + Postgres.
- **AI:** server-side Edge Function. The browser never receives an AI provider secret.
- **Billing:** Stripe Checkout and webhooks, with subscription entitlements verified server-side.
- **Shopping data:** a separately selected and licensed product search provider. No scraped or fabricated price data.

No external service is considered connected until its project, credentials, policies and production tests exist.

## Data model proposal

| Table | Purpose | Ownership |
|---|---|---|
| profiles | display name, locale, timezone | one row per auth user |
| preferences | units, dietary preferences, planning defaults | one row per auth user |
| goals | target amount, saved amount, target date | user-owned |
| plans | generated meal/workout plans and metadata | user-owned |
| planner_tasks | task title, due date, completion state | user-owned |
| subscriptions | provider customer/subscription IDs and entitlement status | server-managed |

Every user-owned table must have Row Level Security enabled. Policies must use auth.uid() to restrict reads and writes to the authenticated owner. Subscription entitlement fields must only be written by a trusted server/webhook path.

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

The server validates the module and input schema, checks the user's entitlement and usage quota, calls the model, validates the structured response, and stores the result. The client must treat generated content as a suggestion and display relevant safety caveats.

## API surface proposal

- POST /functions/v1/generate-plan – validate entitlement, generate and save a plan.
- GET /rest/v1/plans – retrieve the authenticated user's saved plans.
- POST /rest/v1/goals and PATCH /rest/v1/goals?id=eq.<id> – manage goals under RLS.
- POST /functions/v1/stripe-webhook – verify Stripe signatures and update subscription state.

## Security and privacy requirements

- Never put service-role keys, AI keys or Stripe secret keys in browser code or Git.
- Enable RLS on every table containing user data; default-deny access.
- Validate and limit request size, rate and model tokens on the server.
- Store only data needed to deliver the product.
- Provide account export and deletion before public launch.
- Do not store sensitive medical information in the initial fitness/food profile. Ask only for necessary constraints and clearly explain their use.
- Log request IDs and operational metrics, not raw private prompts by default.

## Release gates

1. Agree on the first target user and one core use case.
2. Create Supabase project and configure Auth, schema and RLS.
3. Implement and test one end-to-end module (Food & Nutrition).
4. Add saved history and usage limits.
5. Validate willingness to pay before enabling subscription billing.
6. Add other modules based on usage, retention and customer feedback.
# KIVAROA

**Your everyday life, simplified.**

KIVAROA is being repositioned as an everyday-life assistant. It brings practical planning tools into one place: food and nutrition, fitness, smart shopping, personal finance, savings goals and a daily planner.

## Product modules

- **Food & Nutrition** — meal planning based on budget, dietary preferences, allergies, available stores and kitchen appliances.
- **Fitness** — workout planning based on goals, experience, schedule and available equipment.
- **Smart Shopping** — product discovery and comparison of prices, merchants and delivery options.
- **Smart Finance** — personal budget overview and spending plans.
- **Smart Goals** — savings targets and progress tracking.
- **Daily Planner** — tasks and day planning.

## Membership concept

| Plan | Price | Intended access |
|---|---:|---|
| Free | €0 | One 7-day meal plan, one 7-day workout plan, one savings goal |
| Plus | €9.99/month | Food, Fitness and expanded Goals |
| Pro | €19.99/month | Plus + Smart Shopping, Smart Finance and Daily Planner |
| Ultra | €29.99/month | Pro + personal AI agent, proactive recommendations and automations |

Prices and limits are product decisions for the MVP; billing is not yet connected.

## Current implementation

The current branch `rebrand-life-assistant` contains a responsive single-page frontend prototype with:
- six module entry points and interactive input forms;
- local demo persistence for a savings goal;
- a simple personal budget calculation;
- the four membership tiers;
- mobile navigation and PWA manifest/service worker.

The module forms currently prepare and display user inputs. They do **not** call an AI model yet. Smart Shopping does **not** retrieve live prices. There is no authentication, cloud database, Stripe billing, or production AI backend connected.

## Next engineering phases

1. **Backend foundation:** Supabase project, schema, authentication, Row Level Security and user profiles.
2. **AI service:** server-side model calls, structured outputs, input validation, usage metering and safety checks.
3. **Food & Fitness:** real weekly meal/workout generation and saved plans.
4. **Smart Shopping:** licensed product/price data sources, merchant links, timestamps and price freshness.
5. **Finance, Goals and Planner:** durable user data and cross-module workflows.
6. **Billing:** Stripe products, subscriptions, webhooks and server-side entitlement checks.
7. **Production readiness:** privacy policy, terms, consent, deletion/export flows, monitoring and tests.

## Product integrity rules

- Never fabricate live product prices, stock, merchants or availability.
- Clearly label AI-generated meal and workout plans as suggestions, and account for allergies, injuries and other constraints.
- Do not claim to connect to a bank or external account unless an authorized integration exists.
- Enforce plan limits on the server, not only in the frontend.
- Keep secrets and API keys out of browser code and Git history.
- Protect user data with authentication, authorization and database Row Level Security.

## Hosting

The frontend is a static web app currently hosted through GitHub Pages. Backend services will be added when their configuration and credentials are available.

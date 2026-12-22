# Supabase setup – KIVAROA

This repository contains the first database migration for KIVAROA. It does not create a Supabase project or connect the frontend automatically.

## 1. Create a Supabase project

Create a project in the Supabase dashboard and keep the database password private. Do not commit credentials to GitHub or paste secret keys into frontend code.

## 2. Apply the database migration

Open **SQL Editor** in the Supabase dashboard and run the complete file:

`supabase/migrations/202612220001_initial_schema.sql`

The migration creates:
- profiles and user preferences;
- savings goals;
- saved Food & Fitness plans;
- daily planner tasks;
- indexes, updated-at triggers and an auth-user profile trigger;
- Row Level Security policies restricting user records to their owner.

## 3. Configure authentication

In Authentication → URL Configuration, set the production Site URL and allowed redirect URLs for the actual deployed KIVAROA domain. Enable only the sign-in methods that will be supported and configure email confirmation.

## 4. Frontend configuration (not yet implemented)

The browser may use the Supabase project URL and publishable/anon key only after RLS has been verified. Never expose the service-role key. The frontend currently remains a standalone demo and does not connect to this schema.

## 5. Next backend work

Implement a Supabase Edge Function for Food & Nutrition that:
1. verifies the caller's Supabase access token;
2. validates and bounds the submitted budget, servings, allergies and preferences;
3. checks the user's server-side plan/usage entitlement;
4. calls the AI provider using a server-side secret;
5. validates structured meal-plan output before saving it to `public.plans`;
6. returns the saved plan ID and content.

Do not deploy the AI function until the provider, model, quota policy and required secrets are configured. Never put provider secrets in GitHub or client-side JavaScript.

## Security checklist

- [ ] RLS enabled on every user-data table.
- [ ] Test that User A cannot read or modify User B's rows.
- [ ] Confirm anon role cannot access private tables.
- [ ] Configure production redirect URLs.
- [ ] Configure database backups and project recovery.
- [ ] Add account export and deletion flows before public launch.


## 6. Deploy the Food & Nutrition function

Install and authenticate the Supabase CLI, link the project, then deploy the function:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy generate-food-plan
```

Set server-side secrets (the service-role key and AI key must never be exposed to the browser):

```bash
supabase secrets set OPENAI_API_KEY=YOUR_OPENAI_API_KEY
supabase secrets set OPENAI_MODEL=gpt-6.3-astra
supabase secrets set ALLOWED_ORIGIN=https://YOUR_DEPLOYED_KIVAROA_DOMAIN
```

Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions when deployed in the project. Verify the project's current function secret environment before deployment. If any are not injected automatically, configure them as secrets in the dashboard.

Invoke `generate-food-plan` with a signed-in user's access token and a JSON body containing `goal`, `weekly_budget`, `servings`, optional `currency`, `allergies`, `preferences` and `equipment`.

The function validates the Supabase session, bounds inputs, requests structured output from the OpenAI Responses API and saves the plan under the authenticated user. It returns no generated plan when authentication, generation or persistence fails.

**Important:** this function is committed as a deployment scaffold. It has not been deployed or tested against a live Supabase project. Add usage quotas and abuse/rate limiting before exposing it publicly. The frontend is not yet connected to Supabase Auth or this function.

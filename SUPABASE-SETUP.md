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

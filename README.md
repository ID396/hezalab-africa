# HezaLab Africa

Browser-based practical science learning for students, teachers, and schools.
HezaLab combines interactive virtual laboratories with classroom and student
workspaces to make practical science accessible on the web.

![Students exploring virtual reality in a classroom](./docs/images/hezalab-vr-classroom.jpg)

## Features

- Interactive physics, chemistry, and biology simulations.
- Student, teacher, and school workspaces with role-based access.
- Classroom invite codes, experiment assignments, progress tracking, and XP.
- Experiment objectives, instructions, observations, quizzes, and results.
- Immersive 3D experiences and demonstrations.
- Installable web app shell; downloadable subject packs cache simulator code for offline labs, and results queue locally and sync on reconnect (see `docs/offline.md`).
- Supabase-backed authentication and data storage.
- Shareable classroom invite links (`/?join=CODE`) for LMS and messaging workflows.
- Per-school branding (logo, display name, accent color) and a public `/status` page.
- Enterprise groundwork: school-scoped API keys, webhook schema, xAPI learning-records export, and admin school offboarding (see `docs/enterprise-roadmap.md`).

## Technology

- React 19 and TypeScript
- Vite 8
- Tailwind CSS 4
- Supabase Auth and Postgres
- Three.js

## Getting started

### Prerequisites

- Node.js 20.19+ or 22.12+
- npm
- A Supabase project for authentication and cloud-backed features

### Install and run

```bash
git clone https://github.com/ID396/HezaLab.git
cd HezaLab
npm ci
```

Create a local environment file from the example:

```powershell
Copy-Item .env.example .env.local
```

On macOS or Linux, use `cp .env.example .env.local`.

Set the following values in `.env.local`:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> **Security:** Vite environment variables are included in browser code. Use
> only your Supabase project's public anon/publishable key here. Never expose a
> Supabase `service_role` key in this app or in a `VITE_` variable. Configure
> Row Level Security (RLS) in Supabase to protect data.

## Supabase setup

1. Create a Supabase project and add its URL and public anon/publishable key to
   `.env.local`.
2. In the Supabase SQL Editor, apply the migrations in timestamp order:
   - [`202611290001_initial_schema.sql`](./supabase/migrations/202611290001_initial_schema.sql)
   - [`202612010001_role_dashboard_fixes.sql`](./supabase/migrations/202612010001_role_dashboard_fixes.sql)
   - [`202612060001_google_oauth_onboarding.sql`](./supabase/migrations/202612060001_google_oauth_onboarding.sql)
   - [`202612070001_admin_approval.sql`](./supabase/migrations/202612070001_admin_approval.sql)
   - [`202612080001_role_profile_details.sql`](./supabase/migrations/202612080001_role_profile_details.sql)
   - [`202612140001_security_performance_and_crud.sql`](./supabase/migrations/202612140001_security_performance_and_crud.sql)
   - [`202612140002_authoritative_assignment_counts.sql`](./supabase/migrations/202612140002_authoritative_assignment_counts.sql)
   - [`202612220001_least_privilege_hardening.sql`](./supabase/migrations/202612220001_least_privilege_hardening.sql)
   - [`202612230001_teacher_school_workflows.sql`](./supabase/migrations/202612230001_teacher_school_workflows.sql)
   - [`202612240001_analytics_outcomes_and_privacy.sql`](./supabase/migrations/202612240001_analytics_outcomes_and_privacy.sql)
   - [`202612250001_trust_privacy_export_delete.sql`](./supabase/migrations/202612250001_trust_privacy_export_delete.sql)
   - [`202612260001_enterprise_ecosystem.sql`](./supabase/migrations/202612260001_enterprise_ecosystem.sql)
   - [`202612270001_streak_and_passing_xp.sql`](./supabase/migrations/202612270001_streak_and_passing_xp.sql)
3. In **Authentication → Providers**, enable email/password sign-in and
   configure email confirmation and password recovery.
4. In **Authentication → URL Configuration**, set the local site URL to
   `http://localhost:3000` and allow `http://localhost:3000/auth` as a redirect
   URL. Add your production domain and its `/auth` route before deployment.

New accounts receive student access by default. Teacher and school access
requests require review by a designated platform administrator. To designate an
administrator, run this once in the Supabase SQL Editor using the exact email
address of the trusted account:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || '{"hezalab_admin": true}'::jsonb
where email = 'ADMIN_EMAIL';
```

Sign out and back in as that account to refresh its access token. The
**Platform administration** link then appears in the app, where pending teacher
and school requests can be approved or declined. Approval is performed by
database functions that verify the trusted app-metadata claim; users cannot
grant themselves administrator or staff access. The migration also records
approval decisions in a protected audit table.

For Google sign-in, configure the OAuth client ID and secret in Supabase
Authentication → Providers and set the authorized redirect URI to
`https://<project-ref>.supabase.co/auth/v1/callback`. Do not put the OAuth
client secret or a Supabase service-role key in the browser app.

Account settings retain each user's name, school, and (for students) grade/class.
They also support student science interests, teacher title/subjects and an
optional credential reference, and school administrator district, institution
type, and an optional registration/license reference. These details do not
change account roles or permissions. Student VR/AR calibration is device-side;
the profile does not collect body measurements.

## Development commands

```bash
npm run dev      # Start the Vite development server on port 3000
npm run lint     # Type-check the project
npm test         # Run the Vitest suite
npm run build    # Create a production build in dist/
npm run preview  # Serve the production build locally
```

## Project structure

```text
src/
  components/
    auth/          Authentication screens
    experiments/   Physics, chemistry, and biology simulations
    lab/           Experiment workflow
    student/       Student workspace
    teacher/       Teacher workspace
    school/        School workspace
  context/         Shared application state and data access
  data/            Experiment catalog and initial offline package data
  lib/             Supabase client
  utils/           Browser storage utilities
supabase/
  migrations/      Database schema, policies, and updates
public/            App manifest, service worker, and static assets
```

## Deployment

HezaLab can be deployed using **either** architecture:

1. **Vercel (SPA + Serverless `/api/*`)** — Recommended for serverless hosting:
   - `npm run build` outputs the frontend SPA to `dist/`.
   - [`api/health.ts`](./api/health.ts), [`api/telemetry.ts`](./api/telemetry.ts), [`api/ai/chat.ts`](./api/ai/chat.ts), and [`api/ai/generate-simulation.ts`](./api/ai/generate-simulation.ts) expose `/api/health`, `/api/telemetry`, `/api/ai/chat`, and `/api/ai/generate-simulation` as Vercel Node serverless functions. `/api/health` returns the service name, version, uptime, and AI/auth configuration booleans for uptime monitors.
   - [`vercel.json`](./vercel.json) excludes `/api/*` from the SPA rewrite (`/((?!api/).*)`) and sets security headers.
   - Note: Vercel serverless functions enforce a 4.5 MB request body limit on attached documents.
2. **Node / Express Server (`server.ts`)** — For Render, Railway, Fly.io, or Docker:
   - Build the frontend with `npm run build` and start the server with `NODE_ENV=production npm start` (runs `tsx server.ts`), which serves both `dist/` and `/api/*` (up to 12 MB JSON bodies).
   - Static-only hosts (e.g., Netlify with `public/_redirects` alone) serve the frontend and Supabase features, but require serverless adapters or a Node backend for `/api/ai/*`.

### Required production environment variables

Configure these in your hosting provider (never expose `GEMINI_API_KEY` as a `VITE_` variable):

- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — Supabase public publishable/anon key
- `GEMINI_API_KEY` — Server-side Google AI Studio / Gemini key for Heza AI
- `VITE_AUTH_REDIRECT_ORIGIN` *(optional)* — Canonical origin override for auth redirects (defaults to `window.location.origin`)
- Optional rate-limit overrides: `AI_IP_PREAUTH_PER_MIN`, `AI_CHAT_RATE_LIMIT_PER_MIN`, `AI_CHAT_DAILY_QUOTA`, `AI_SIM_RATE_LIMIT_PER_MIN`, `AI_SIM_DAILY_QUOTA`

### Production Supabase Auth redirect URLs

In **Supabase → Authentication → URL Configuration**:

1. Set **Site URL** to your production domain (e.g. `https://your-domain.com`).
2. Add the following to **Redirect URLs**:
   - `http://localhost:3000/auth`
   - `https://your-domain.com/auth`
   - `https://*-your-project.vercel.app/auth` (if using Vercel preview deployments)
3. Ensure your Google OAuth client in Google Cloud Console includes `https://<project-ref>.supabase.co/auth/v1/callback`.

## Documentation

- [`docs/disaster-recovery.md`](./docs/disaster-recovery.md) — backups, restore, and disaster-recovery runbook
- [`docs/support.md`](./docs/support.md) — support channels, status monitoring, and service-level targets
- [`docs/enterprise-roadmap.md`](./docs/enterprise-roadmap.md) — status and recommended approach for LMS/LTI, SSO, branding, API/webhooks, and billing work
- [`docs/offline.md`](./docs/offline.md) — PWA offline architecture, sync/conflict policy, and device test checklist
- [`docs/sso-saml.md`](./docs/sso-saml.md) — school SSO/SAML setup guide
- [`docs/api-and-webhooks.md`](./docs/api-and-webhooks.md) — API keys, webhook endpoints, and deliveries
- [`docs/content-publishing.md`](./docs/content-publishing.md) — curriculum/content publishing workflow

## License

This repository is distributed under the [Apache License 2.0](./LICENSE); source files carry matching `SPDX-License-Identifier: Apache-2.0` headers.

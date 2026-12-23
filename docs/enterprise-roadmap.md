# HezaLab Enterprise & Ecosystem Roadmap

Status of the remaining enterprise/ecosystem gaps, what already exists in this
repository, and the recommended next step for each item. Items marked
**Decision needed** require a vendor or product choice before implementation
starts; the others are follow-up engineering tasks that need no new decisions.

## Already addressed in this repository

- **License** — [`LICENSE`](../LICENSE) applies Apache-2.0 to the repository
  (matching the SPDX headers already present in every source file), and
  `package.json` declares `"license": "Apache-2.0"`.
- **Accessibility, privacy, and safety documentation** — the `/trust` route
  (`src/components/legal/TrustAndPrivacyPage.tsx`) documents WCAG 2.1 AA
  accessibility modes, student-privacy protections for minors, data export and
  deletion, and consent handling; accessibility preferences (high contrast,
  large text, reduced motion, low bandwidth) are first-class app state.
- **Content publishing validation** — `src/data/mockData.test.ts` enforces
  catalog integrity (unique REB curriculum codes, educator review status,
  safety notes, misconceptions, quiz shape, offline-package experiment counts)
  and runs in CI on every push and pull request. Publishing new curriculum
  content should therefore always go through a pull request; CI fails on
  invalid catalog entries.
- **Status monitoring endpoint** — `/api/health` reports service name,
  version, timestamp, uptime, and AI/auth configuration booleans so external
  uptime monitors have a stable JSON contract (see
  [`docs/support.md`](./support.md)).
- **In-app status page** — the public `/status` route
  (`src/components/common/StatusPage.tsx`, linked from the footer) renders the
  live `/api/health` payload with component details and a manual recheck.
- **Telemetry parity** — `api/telemetry.ts` mirrors the Express
  `/api/telemetry` route on Vercel deployments; both accept only anonymized
  `web_vital`/`client_error` kinds and never persist payloads.
- **Support, status, and SLA runbook** — [`docs/support.md`](./support.md)
  defines support channels, monitoring guidance, a severity matrix with
  response targets, escalation steps, and procurement references.
- **Classroom invite deep links** — teachers can copy a shareable
  `/?join=<CODE>` link (`TeacherDashboard` → "Copy invite link") that
  auto-enrolls signed-in students on arrival (`App.tsx`). This is the
  vendor-free first step toward LMS integration.
- **Institution branding** — `school_branding` (migration
  `202612260001_enterprise_ecosystem.sql`) stores logo URL, display name, and
  primary color per school; school admins edit it under School dashboard →
  Overview → Institution Branding, and `DashboardShell` renders it for every
  same-school member. Subdomain routing remains deferred.
- **xAPI learning records** — `export_my_personal_data()` now includes a
  `learning_records` array of xAPI 1.0.3 statements derived from
  `progress_records`, so schools can ingest results into any LRS.
- **School-scoped API keys & webhooks schema** — `api_keys` (SHA-256 hashed,
  `hlk_` prefix, revocable), `webhook_endpoints`, and `webhook_deliveries`
  tables with school-admin RLS; contract documented in
  [`docs/api-and-webhooks.md`](./api-and-webhooks.md). The server-side
  dispatcher and read-only `/api/v1/*` endpoints are follow-up work.
- **School offboarding** — platform admins can deactivate all members of a
  school, revoke its API keys, disable webhooks, and remove branding via the
  Admin dashboard → School Offboarding tab (`offboard_school` RPC, audited in
  `platform_school_actions`).
- **SSO/SAML setup guide** — [`docs/sso-saml.md`](./sso-saml.md) documents the
  Supabase SAML connection flow, role mapping, domain routing, and
  offboarding hooks.
- **Curriculum publishing workflow** — [`docs/content-publishing.md`](./content-publishing.md)
  documents the PR-only publishing process on top of the existing CI catalog
  validation.

## Remaining items and recommended approach

### LMS integrations (Google Classroom, Microsoft Teams)

**Partially addressed:** share-to-Classroom deep links (`/?join=<CODE>` with
auto-enroll and a copy-link button in `TeacherDashboard`) are shipped. These
links paste cleanly into Google Classroom announcements, Teams messages, and
LMS assignment descriptions with no vendor approval.

**Decision needed:** which LMS to target first for structured integration.

Recommended sequencing for the next step:

1. For structured Google Classroom integration, add a server-side OAuth flow
   restricted to approved teachers, storing refresh tokens per school in a
   Supabase table protected by RLS (follow the least-privilege patterns in
   `202612220001_least_privilege_hardening.sql`).
2. Keep all LMS credentials server-side; never expose them through `VITE_`
   variables.

### LTI 1.3 / SCORM / xAPI (LRS)

**Partially addressed:** `export_my_personal_data()` now emits xAPI 1.0.3
`learning_records` statements built from `progress_records`, so schools can
push results into any LRS today (see "Already addressed" above).

**Decision needed:** LTI platform certification ambitions and LRS vendor.

Recommended approach for the remaining work:

- Prefer **LTI 1.3 (LTI Advantage)** over SCORM packaging; the app is a hosted
  web tool, and SCORM zip export adds little. Add a dedicated `/lti` launch
  route pair (JWK endpoint + launch handler) and map LTI roles onto the
  existing `student | teacher | school` roles with RLS.
- For direct LRS streaming, reuse the same statement shape produced by the
  export and let schools configure their LRS endpoint per institution via the
  `webhook_endpoints` table once the dispatcher ships.

### SSO / SAML for schools

**Partially addressed:** [`docs/sso-saml.md`](./sso-saml.md) documents the
Supabase SAML connection flow, role mapping onto the existing approval
workflow, per-domain routing, and offboarding hooks.

**Decision needed:** identity provider expectations per customer, and a
Supabase project tier that includes SAML.

Until then, Google OAuth plus email/password remains the supported path, and
the admin-approval workflow continues to gate staff access.

### Institution branding and tenant isolation

**Partially addressed:** `school_branding` (logo URL, display name, primary
color) is stored per school, editable by school admins in the School
dashboard, and rendered in `DashboardShell` for all same-school members.
Cross-school RLS isolation is unchanged.

Subdomain routing remains deferred until a customer requires it;
single-domain branding plus RLS delivers most of the value at far less risk.

### Public API and webhooks

**Partially addressed:** the `api_keys` (hashed, revocable, school-scoped),
`webhook_endpoints`, and `webhook_deliveries` schema plus the integration
contract in [`docs/api-and-webhooks.md`](./api-and-webhooks.md) are in place.

Remaining follow-up engineering:

- A server-side webhook dispatcher (`/api/webhooks/*` alongside the existing
  API handlers, mirrored for both deployment architectures) that signs
  payloads with HMAC-SHA256 and retries with backoff.
- Read-only `/api/v1/*` endpoints authenticated by `api_keys` (classroom
  outcome summaries, assignment completion) so schools can pull data into
  their own BI tools.
- A school-admin UI for key/endpoint management; until then rows are managed
  via the Supabase dashboard under the same RLS rules.

### Billing, plans, and procurement

Not present in the repository. **Decision needed:** pricing model and payment
provider for the target markets. When decided, keep checkout webhooks
server-side (`/api/billing/*` alongside the existing API handlers), mirror the
same handlers for both deployment architectures as done for AI and telemetry,
and store entitlement flags (for example seat counts per school) in Supabase
with RLS. Institutional procurement references are already captured in school
administrator profiles.

### Admin tooling

Platform administrators already have an approval dashboard with audited
decisions and a **School Offboarding** tab that deactivates members, revokes
API keys, disables webhooks, and removes branding (audited in
`platform_school_actions`). Remaining tooling to plan when needed: key
rotation for AI credentials, school data-deletion helpers alongside
`delete_my_account()`, and webhook delivery-failure inspection UI over
`webhook_deliveries`.

### Hosted status page

The in-app `/status` route covers self-serve health checks. A customer-facing
hosted status page on independent infrastructure (per `docs/support.md`)
remains an operational task, not a code change.

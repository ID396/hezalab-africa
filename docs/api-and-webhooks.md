# HezaLab School API Keys & Webhooks

This document describes the school-scoped integration surface added in
`supabase/migrations/202612260001_enterprise_ecosystem.sql`: API keys for
server-to-server reads and outbound webhooks for event notification. Both are
managed per school by approved school administrators (`role = 'school'`,
`role_approved`, matching `school_name`) through Postgres row-level security —
there is no platform-wide key.

## 1. API keys

Table: `public.api_keys`

| Column | Notes |
| --- | --- |
| `school_name` | Tenant scope; matches `profiles.school_name` |
| `name` | Human label (e.g. "District BI sync") |
| `key_prefix` | First characters of the plaintext key, for identification |
| `key_hash` | SHA-256 hex of the full key; the only value stored |
| `scopes` | Currently `'{read}'`; write scopes are not granted |
| `last_used_at` | Updated by the API gateway on each authenticated call |
| `revoked_at` | Non-null means the key is disabled |

### Key format

Generate a key as `hlk_` followed by 32 random bytes hex-encoded (66 chars
total). Hash it with SHA-256 and store only the hash:

```sql
-- Example (run as the school admin or via the app):
insert into public.api_keys (school_name, name, key_prefix, key_hash, scopes, created_by)
values (
  'Green Hills Academy',
  'District BI sync',
  'hlk_a1b2',
  encode(digest('hlk_<full-key>', 'sha256'), 'hex'),
  '{read}',
  auth.uid()
);
```

Show the plaintext key to the administrator exactly once at creation; it
cannot be recovered afterwards. Revoke by setting `revoked_at = now()`.

### Using a key

Send the key as a bearer token to read-only endpoints:

```
Authorization: Bearer hlk_<full-key>
```

The API gateway must:

1. Reject keys whose `revoked_at` is set or whose `school_name` does not match
   the requested resource's school.
2. Only expose read endpoints initially (classroom outcome summaries,
   assignment completion counts) — see "Recommended first endpoints" below.
3. Update `last_used_at` on successful authentication.

Recommended first endpoints (to be added server-side when a consumer is
identified):

- `GET /api/v1/schools/{school}/classrooms` — classroom roster counts.
- `GET /api/v1/schools/{school}/assignments` — assignment completion status.
- `GET /api/v1/schools/{school}/outcomes` — cohort mastery summary (same
  aggregates computed by `computeCohortReports` in
  `src/utils/analyticsEngine.ts`).

## 2. Webhooks

Tables: `public.webhook_endpoints`, `public.webhook_deliveries`

`webhook_endpoints` holds one HTTPS URL per subscription plus a signing
`secret` (shown once at creation). `events` is a `text[]` of event names; an
empty array means all events. `webhook_deliveries` is the delivery log written
by the server-side dispatcher — clients can read their school's deliveries but
cannot insert or update them.

### Event names

| Event | Fired when |
| --- | --- |
| `experiment.completed` | A student submits an experiment result |
| `assignment.completed` | An assignment's completed count reaches assigned count |
| `member.deactivated` | A school administrator deactivates a member |
| `member.offboarded` | Platform admin offboards the whole school |

### Payload shape

```json
{
  "id": "<delivery uuid>",
  "event": "experiment.completed",
  "school_name": "Green Hills Academy",
  "occurred_at": "2026-12-23T10:00:00.000Z",
  "data": {
    "classroom_id": "...",
    "student_id": "...",
    "experiment_id": "...",
    "score": 92
  }
}
```

### Signature verification

Each delivery includes:

```
X-HezaLab-Event: experiment.completed
X-HezaLab-Signature: sha256=<hex hmac of the raw request body using the endpoint secret>
X-HezaLab-Delivery: <delivery uuid>
```

Verify with HMAC-SHA256 over the **raw body bytes** (not re-serialized JSON)
and compare in constant time. Reject deliveries whose timestamp header is
older than 5 minutes (replay protection) once timestamping is enabled.

### Delivery guarantees

- At-least-once delivery with exponential backoff (1m, 5m, 30m, 2h, 12h).
- Any 2xx response marks the delivery `delivered`; anything else retries
  until `attempts` reaches 8, then marks it `failed`.
- Schools can inspect `webhook_deliveries` (status, attempts,
  `response_status`, `last_attempt_at`) to debug integrations.

## 3. Provisioning checklist for a school

1. School admin signs in and confirms `role_approved`.
2. Create `school_branding` row via the School dashboard → Overview →
   Institution Branding (logo, display name, primary color).
3. Insert `api_keys` / `webhook_endpoints` rows via the Supabase dashboard or
   a migration-reviewed script — RLS restricts writes to that school's admins.
4. Point the consumer at the read-only API contract above; store secrets in
   the school's own secret manager.

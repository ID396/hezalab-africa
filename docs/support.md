# HezaLab Support, Status Monitoring & Service Levels

This runbook defines how schools and teachers get help, how platform health is
monitored, and how incidents are escalated. It complements the restore and
disaster-recovery procedures in [`docs/disaster-recovery.md`](./disaster-recovery.md).

## 1. Support channels

Fill in the placeholders below before serving this page to customers; keep a
single owner per channel.

| Channel | Address / location | Owner | Hours |
| --- | --- | --- | --- |
| Email support | `support@REPLACE-WITH-DOMAIN` | REPLACE | School days, 08:00–17:00 EAT |
| Teacher onboarding help | `onboarding@REPLACE-WITH-DOMAIN` | REPLACE | School days, 08:00–17:00 EAT |
| Security / privacy reports | `security@REPLACE-WITH-DOMAIN` | REPLACE | Monitored continuously |
| In-app guidance | `/trust` route (safety, accessibility, privacy governance) | Product | Always available |
| Status page | `https://status.REPLACE-WITH-DOMAIN` | REPLACE | Always available |

## 2. Status monitoring

`GET /api/health` is the canonical machine-readable health endpoint on both
deployment architectures (Vercel serverless and the Node/Express server). It
returns:

```json
{
  "ok": true,
  "service": "hezalab-africa",
  "version": "0.0.0",
  "timestamp": "2026-12-23T00:00:00.000Z",
  "uptimeSeconds": 3600,
  "aiConfigured": true,
  "authConfigured": true
}
```

Monitoring guidance:

- Point an external uptime monitor (Vercel cron, Better Uptime, UptimeRobot,
  or a school-district probe) at `/api/health` and alert when `ok` is not
  `true`, `aiConfigured` is `false` for more than one probe interval while AI
  features are expected, or the endpoint stops returning JSON.
- Treat `authConfigured: false` as a deployment misconfiguration (missing
  Supabase environment variables); it is not a transient outage.
- Host the customer-facing status page on a domain and infrastructure
  independent of the application deployment so it stays reachable during an
  outage. Record incidents with timestamps, affected components, and resolution.

## 3. Severity matrix and response targets

These are initial targets for school-facing service levels; confirm them with
each institutional contract before quoting them in procurement documents.

| Severity | Definition | Target response | Target resolution |
| --- | --- | --- | --- |
| S1 | Production app down or login broken for all users | 1 hour | 4 hours |
| S2 | Core classroom workflows (assignments, result sync) broken | 4 business hours | 1 business day |
| S3 | Non-blocking defect or accessibility issue | 2 business days | Next release |
| S4 | Question, content request, or onboarding help | 2 business days | Best effort |

## 4. Incident escalation

1. Detect via the `/api/health` monitor, a teacher report, or the telemetry
   `client_error` stream logged by the server.
2. Classify severity and open an incident record with start time and symptoms.
3. For data or key compromise, follow the recovery scenarios in
   [`docs/disaster-recovery.md`](./disaster-recovery.md) (backup restore, AI key
   rotation, offline queue conflict handling).
4. Post a status-page update for S1/S2 incidents and at each meaningful change.
5. After resolution, verify `/api/health`, run the e2e suite
   (`npm run test:e2e`), and write a post-incident summary.

## 5. Procurement and institutional references

- Licensing: this repository is distributed under Apache-2.0 (see
  [`LICENSE`](../LICENSE)); commercial terms for hosted deployments are
  contract-specific and should reference the support channels above.
- Institution registration and license references are captured in school
  administrator profiles (see the role profile details migration) and can be
  quoted in support threads.

# HezaLab Backups, Restore & Disaster Recovery Runbook

## 1. Recovery Objectives
- **Database (Supabase Postgres) RPO / RTO:**
  - Production target: **RPO <= 24 hours** (daily automated snapshots) or **<= 5 minutes** when Supabase Point-in-Time Recovery (PITR) is enabled; **RTO <= 60 minutes**.
- **Static Frontend & Serverless AI Endpoints (Vercel / Node):** **RPO = 0** (Git-backed immutable deployments), **RTO <= 10 minutes** via deployment rollback.
- **Classroom Offline Progress (`localStorage` + JSON Packs):** Retained locally in `hezalab_offline_sync_queue_<userId>` with corruption quarantine (`hezalab_corrupt_backup_*`) and deterministic conflict resolution (`mergeOfflineSyncQueues`) upon reconnect.

## 2. Database Backup Procedures
1. **Managed Snapshots & PITR:** Enable Supabase Daily Backups (minimum) and PITR on production tiers.
2. **Pre-Release Logical Dump (`pg_dump`):** Before applying migrations, export schema + data cleanly:
   ```bash
   pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --no-privileges -f "backups/hezalab-$(date +%Y%m%d-%H%M%S).dump"
   ```
   Encrypt backup archives at rest before offsite storage and never commit `.dump` files into Git.
3. **Authoritative Migration Replay Order:** Apply files in `supabase/migrations/` strictly in lexicographical timestamp order:
   1. `202611290001_initial_schema.sql`
   2. `202612010001_role_dashboard_fixes.sql`
   3. `202612060001_google_oauth_onboarding.sql`
   4. `202612070001_admin_approval.sql`
   5. `202612080001_role_profile_details.sql`
   6. `202612140001_security_performance_and_crud.sql`
   7. `202612140002_authoritative_assignment_counts.sql`
   8. `202612220001_least_privilege_hardening.sql`
   9. `202612230001_teacher_school_workflows.sql`
   10. `202612240001_analytics_outcomes_and_privacy.sql`
   11. `202612250001_trust_privacy_export_delete.sql`

## 3. Restore Procedures

### Scenario A: Bad Migration or Accidental Data Loss
1. Put production into maintenance notice or pause destructive writes.
2. Restore to the latest clean PITR timestamp in Supabase Dashboard (**Database -> Backups**) or restore from logical backup into a verification database first:
   ```bash
   pg_restore --clean --if-exists --no-owner --no-privileges -d "$RESTORE_DB_URL" backups/hezalab-YYYYMMDD.dump
   ```
3. Verify RLS policies and triggers remain active (`profiles`, `classrooms`, `assignments`, `student_progress`, `audit_logs`, `school_data_policies`, `export_my_data()`, `delete_my_account()`).
4. Run `npm run test:e2e` and cross-role smoke checks before reopening classroom access.

### Scenario B: Compromised AI Key / Rate Spike / Backend Regression
1. Immediately revoke/rotate `GEMINI_API_KEY` in Google AI Studio and update Vercel / host environment variables (`vercel env rm` / `vercel env add`).
2. Redeploy (`vercel --prod`) or promote the previous healthy deployment in Vercel Dashboard.
3. Confirm `/api/health` returns `200` and deterministic simulations continue running offline/client-side without interruption.

### Scenario C: Client Offline Storage Corruption or Multi-Device Conflict
1. Malformed browser `localStorage` JSON is quarantined automatically under `hezalab_corrupt_backup_<key>` by `readStoredValueSafe` without blocking app boot.
2. Queued student lab results use `mergeOfflineSyncQueues` and server-side idempotent `p_client_record_id` in `submit_experiment_result`, keeping higher mastery score / newer completion timestamp on conflict.
3. Students and teachers can export personal records (`/trust` personal data export or workspace JSON backup) prior to device reset.

## 4. Quarterly Restore Verification Checklist
- [ ] Restore latest logical/PITR backup into an isolated staging Supabase project.
- [ ] Verify exact migration sequence (`202611290001` through `202612250001`) replays with zero SQL errors.
- [ ] Confirm cross-school RLS isolation (anonymous, student, teacher, school admin, platform admin).
- [ ] Verify `/api/health`, login/OAuth redirects, and Core Web Vitals (`npm run check:bundle`) pass on staging.
- [ ] Document measured RTO and update escalation contacts after each drill.

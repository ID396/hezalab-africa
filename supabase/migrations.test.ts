/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { PASS_SCORE_PCT } from '../src/utils/quizOutcome';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'supabase/migrations');

function readMigrations(): Array<{ filename: string; timestamp: string; sql: string }> {
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter(name => name.endsWith('.sql'))
    .sort();

  return files.map(filename => ({
    filename,
    timestamp: filename.split('_')[0] ?? '',
    sql: fs.readFileSync(path.join(MIGRATIONS_DIR, filename), 'utf8')
  }));
}

describe('supabase migrations ordering and security invariants', () => {
  const migrations = readMigrations();
  const combinedSql = migrations.map(m => m.sql).join('\n\n');
  const latestHardeningSql =
    migrations.find(m => m.filename === '202612220001_least_privilege_hardening.sql')?.sql ?? '';
  const workflowsSql =
    migrations.find(m => m.filename === '202612230001_teacher_school_workflows.sql')?.sql ?? '';
  const analyticsPrivacySql =
    migrations.find(m => m.filename === '202612240001_analytics_outcomes_and_privacy.sql')?.sql ?? '';
  const trustExportDeleteSql =
    migrations.find(m => m.filename === '202612250001_trust_privacy_export_delete.sql')?.sql ?? '';

  it('orders all migration files strictly by ascending 12-digit timestamp', () => {
    expect(migrations.length).toBeGreaterThanOrEqual(8);

    const timestamps = migrations.map(m => m.timestamp);
    for (const ts of timestamps) {
      expect(ts).toMatch(/^\d{12}$/);
    }

    const sorted = [...timestamps].sort();
    expect(timestamps).toEqual(sorted);
    expect(new Set(timestamps).size).toBe(timestamps.length);
  });

  it('enables row level security on every table created in public schema', () => {
    const tableMatches = [
      ...combinedSql.matchAll(/create\s+table\s+if\s+not\s+exists\s+public\.([a-z_]+)/gi)
    ].map(m => m[1]);

    expect(tableMatches.length).toBeGreaterThanOrEqual(10);
    for (const table of tableMatches) {
      const rlsRegex = new RegExp(`alter\\s+table\\s+public\\.${table}\\s+enable\\s+row\\s+level\\s+security`, 'i');
      expect(combinedSql).toMatch(rlsRegex);
    }
  });

  it('never uses deprecated auth.role() or client-editable user_metadata for authorization', () => {
    expect(combinedSql).not.toMatch(/\bauth\.role\s*\(/i);
    // is_platform_admin must read app_metadata, never raw_user_meta_data/user_metadata.
    const adminFnMatch = combinedSql.match(
      /create\s+or\s+replace\s+function\s+public\.is_platform_admin\(\)[\s\S]*?\$\$;/i
    );
    expect(adminFnMatch).not.toBeNull();
    expect(adminFnMatch![0]).toContain("auth.jwt() -> 'app_metadata' ->> 'hezalab_admin'");
    expect(adminFnMatch![0]).not.toContain('user_metadata');
  });

  it('hardens all SECURITY DEFINER functions with empty search_path and revokes public/anon execute', () => {
    const definerMatches = [
      ...combinedSql.matchAll(/create\s+(?:or\s+replace\s+)?function\s+public\.([a-z_]+)\s*\([^)]*\)[\s\S]*?as\s+\$\$[\s\S]*?\$\$\s*;/gi)
    ].filter(m => /security\s+definer/i.test(m[0]));

    expect(definerMatches.length).toBeGreaterThanOrEqual(10);
    for (const match of definerMatches) {
      const fnName = match[1];
      expect(match[0], `Missing search_path = '' on ${fnName}`).toMatch(/set\s+search_path\s*=\s*''/i);
      const revokeRegex = new RegExp(`revoke\\s+all\\s+on\\s+function\\s+public\\.${fnName}\\s*\\(`, 'i');
      expect(combinedSql, `Missing REVOKE on ${fnName}`).toMatch(revokeRegex);
    }
  });

  it('enforces cross-school isolation and restricts can_access_school to approved school admins', () => {
    expect(latestHardeningSql).toContain("and viewer.role = 'school'");
    expect(latestHardeningSql).toContain("nullif(trim(target_school_name), '') is not null");
    expect(latestHardeningSql).toMatch(
      /create\s+policy\s+"Class owners add memberships"[\s\S]*?lower\(trim\(s\.school_name\)\)\s*=\s*lower\(trim\(c\.school_name\)\)/i
    );
    expect(latestHardeningSql).toContain('This classroom invite belongs to another school');
  });

  it('enforces authoritative assignment counts, progress submission RPCs, and least-privilege grants', () => {
    expect(latestHardeningSql).toContain('revoke all on all tables in schema public from public, anon, authenticated');
    expect(latestHardeningSql).toContain('grant select on table public.experiment_catalog to anon, authenticated');
    expect(latestHardeningSql).toContain('drop policy if exists "Students submit their own progress" on public.progress_records');
    expect(latestHardeningSql).toContain('create trigger set_assignment_assigned_count_trigger');
    expect(latestHardeningSql).toMatch(
      /create\s+or\s+replace\s+function\s+public\.sync_classroom_assignment_counts\(\)[\s\S]*?completed_count\s*=/i
    );
  });

  it('enforces teacher/school workflows, draft hiding, onboarding, transfers, rubrics, and AI moderation RLS', () => {
    expect(workflowsSql).toContain("check (status in ('draft', 'active', 'completed', 'overdue'))");
    expect(workflowsSql).toContain("assignments.status <> 'draft'");
    expect(workflowsSql).toContain("check (moderation_status in ('pending_review', 'approved', 'changes_requested', 'rejected'))");
    expect(workflowsSql).toContain("ai_generated_labs.moderation_status = 'approved'");
    expect(workflowsSql).toContain('create or replace function public.bulk_onboard_students');
    expect(workflowsSql).toContain('create or replace function public.transfer_classroom_member');
    expect(workflowsSql).toContain('create or replace function public.set_school_member_active');
    expect(workflowsSql).toContain('grant update (teacher_feedback, teacher_score, rubric_scores, graded_at, graded_by)');
  });

  it('enforces analytics outcome columns, consent/minimization gating, and retention purge RPC', () => {
    expect(analyticsPrivacySql).toContain('analytics_consent boolean not null default false');
    expect(analyticsPrivacySql).toContain('telemetry_minimized boolean not null default true');
    expect(analyticsPrivacySql).toContain('attempt_number integer not null default 1');
    expect(analyticsPrivacySql).toContain('time_on_task_seconds integer not null default 0');
    expect(analyticsPrivacySql).toContain('misconceptions_detected text[] not null default');
    expect(analyticsPrivacySql).toContain('create or replace function public.cleanup_expired_analytics_records(p_school_name text)');
    expect(analyticsPrivacySql).toContain('if coalesce(learner_consent, false) and not coalesce(learner_minimized, true)');
  });

  it('supports minor age brackets, guardian consent, personal data export, and account deletion RPCs', () => {
    expect(trustExportDeleteSql).toContain("check (age_bracket in ('under_13', '13_to_15', '16_to_17', '18_plus'))");
    expect(trustExportDeleteSql).toContain('guardian_consent_confirmed boolean not null default false');
    expect(trustExportDeleteSql).toContain("check (preferred_locale in ('en', 'rw', 'fr', 'sw'))");
    expect(trustExportDeleteSql).toContain('create or replace function public.export_my_personal_data()');
    expect(trustExportDeleteSql).toContain('create or replace function public.delete_my_account()');
  });

  it('bases streaks on all activity and pays XP once, on the first pass, in the live submit function', () => {
    const live = [
      ...combinedSql.matchAll(/create or replace function public\.submit_experiment_result\([\s\S]*?\$\$;/g)
    ].at(-1)![0];

    expect(live).toMatch(
      /select max\(completed_at\) into previous_completion_date\s+from public\.progress_records where student_id = current_user_id;/
    );
    expect(live).toContain(`p_score >= ${PASS_SCORE_PCT} and not coalesce(bool_or(xp_awarded), false)`);
    expect(live).toContain('case when earns_xp then canonical_xp else 0 end');
  });
});

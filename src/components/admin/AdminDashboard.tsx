/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Building2,
  Check,
  History,
  LoaderCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  X
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { supabase } from '../../lib/supabase';
import { DashboardShell, type DashboardNavItem } from '../common/DashboardShell';

interface PendingStaffRequest {
  user_id: string;
  email: string | null;
  full_name: string;
  requested_role: 'teacher' | 'school';
  grade_level: string;
  school_name: string;
  teacher_title?: string;
  teacher_subjects?: string[];
  teacher_credential_reference?: string;
  admin_district?: string;
  school_type?: string;
  institution_registration_reference?: string;
  created_at: string;
}

interface AdminAuditEntry {
  id: number;
  target_user_id: string | null;
  target_name: string;
  target_email: string;
  requested_role: 'teacher' | 'school';
  decision: 'approved' | 'declined';
  created_at: string;
}

interface SchoolOffboardingRow {
  school_name: string;
  total_members: number;
  active_members: number;
  school_admins: number;
  oldest_member_at: string | null;
}

type AdminTab = 'pending' | 'teachers' | 'schools' | 'offboarding' | 'audit';

export const AdminDashboard: React.FC = () => {
  const { showToast, offboardSchool } = useApp();
  const [activeTab, setActiveTab] = useState<AdminTab>('pending');
  const [requests, setRequests] = useState<PendingStaffRequest[]>([]);
  const [auditEntries, setAuditEntries] = useState<AdminAuditEntry[]>([]);
  const [schools, setSchools] = useState<SchoolOffboardingRow[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [processingUserId, setProcessingUserId] = useState<string | null>(null);
  const [offboardTarget, setOffboardTarget] = useState<string | null>(null);
  const [offboarding, setOffboarding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    if (!supabase) {
      setError('Supabase is not configured. Add the project URL and public key to the app environment.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    const [requestRes, auditRes, schoolsRes] = await Promise.all([
      supabase.rpc('list_pending_staff_requests'),
      supabase.rpc('list_admin_audit_log'),
      supabase.rpc('list_schools_for_offboarding')
    ]);

    if (requestRes.error) {
      setError(requestRes.error.message);
      setLoading(false);
      return;
    }

    setRequests((requestRes.data ?? []) as PendingStaffRequest[]);
    if (!auditRes.error && Array.isArray(auditRes.data)) {
      setAuditEntries(auditRes.data as AdminAuditEntry[]);
    }
    if (!schoolsRes.error && Array.isArray(schoolsRes.data)) {
      setSchools(schoolsRes.data as SchoolOffboardingRow[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const reviewRequest = async (request: PendingStaffRequest, approve: boolean) => {
    if (!supabase) {
      setError('Supabase is not configured. Add the project URL and public key to the app environment.');
      return;
    }

    setProcessingUserId(request.user_id);
    setError(null);
    const { error: reviewError } = await supabase.rpc('review_staff_role_request', {
      p_user_id: request.user_id,
      p_approve: approve
    });

    if (reviewError) {
      setError(reviewError.message);
      setProcessingUserId(null);
      return;
    }

    showToast(
      approve
        ? `${request.full_name || request.email || 'Applicant'} approved as ${request.requested_role}.`
        : `${request.full_name || request.email || 'Applicant'}’s request was declined.`,
      approve ? 'success' : 'info'
    );
    setProcessingUserId(null);
    await loadRequests();
  };

  const handleOffboard = async (schoolName: string) => {
    setOffboarding(true);
    const result = await offboardSchool(schoolName);
    setOffboarding(false);
    setOffboardTarget(null);
    if (result) await loadRequests();
  };

  const pendingTeachers = useMemo(
    () => requests.filter(r => r.requested_role === 'teacher'),
    [requests]
  );
  const pendingSchools = useMemo(
    () => requests.filter(r => r.requested_role === 'school'),
    [requests]
  );
  const approvedCount = useMemo(
    () => auditEntries.filter(e => e.decision === 'approved').length,
    [auditEntries]
  );
  const declinedCount = useMemo(
    () => auditEntries.filter(e => e.decision === 'declined').length,
    [auditEntries]
  );

  const visibleRequests = useMemo(() => {
    const base =
      activeTab === 'teachers'
        ? pendingTeachers
        : activeTab === 'schools'
          ? pendingSchools
          : requests;
    const query = searchTerm.trim().toLowerCase();
    if (!query) return base;
    return base.filter(
      r =>
        (r.full_name || '').toLowerCase().includes(query) ||
        (r.email || '').toLowerCase().includes(query) ||
        (r.school_name || '').toLowerCase().includes(query)
    );
  }, [activeTab, pendingTeachers, pendingSchools, requests, searchTerm]);

  const visibleAudit = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return auditEntries;
    return auditEntries.filter(
      entry =>
        (entry.target_name || '').toLowerCase().includes(query) ||
        (entry.target_email || '').toLowerCase().includes(query) ||
        entry.decision.toLowerCase().includes(query)
    );
  }, [auditEntries, searchTerm]);

  const visibleSchools = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return schools;
    return schools.filter(s => s.school_name.toLowerCase().includes(query));
  }, [schools, searchTerm]);

  const navItems: DashboardNavItem[] = [
    { id: 'pending', label: 'All Pending', icon: ShieldCheck, count: requests.length },
    { id: 'teachers', label: 'Teacher Requests', icon: Users, count: pendingTeachers.length },
    { id: 'schools', label: 'School Requests', icon: Building2, count: pendingSchools.length },
    { id: 'offboarding', label: 'School Offboarding', icon: Archive, count: schools.length },
    { id: 'audit', label: 'Audit Log', icon: History, count: auditEntries.length }
  ];

  return (
    <DashboardShell
      roleTheme="admin"
      workspaceLabel="Platform Administration Console"
      title="Access governance & approvals"
      subtitle="Review teacher and school administrator applications and track role-change decisions."
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={tab => setActiveTab(tab as AdminTab)}
      onRefresh={() => void loadRequests()}
      refreshing={loading}
      actions={
        <button
          type="button"
          onClick={() => void loadRequests()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh queue</span>
        </button>
      }
    >
      {/* Governance Metric Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Pending teachers</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {pendingTeachers.length}
          </div>
          <div className="text-xs text-slate-500">Awaiting credential review</div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Pending schools</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
            {pendingSchools.length}
          </div>
          <div className="text-xs text-slate-500">Institutional admin requests</div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Approved (recent log)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {approvedCount}
          </div>
          <div className="text-xs text-slate-500">Last {auditEntries.length} decisions</div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Declined (recent log)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {declinedCount}
          </div>
          <div className="text-xs text-slate-500">Kept student-level access</div>
        </div>
      </div>

      {error && (
        <div
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
          role="alert"
        >
          <p className="font-semibold">Could not load governance data</p>
          <p className="mt-1 break-words text-xs">{error}</p>
        </div>
      )}

      {/* Search bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          {activeTab === 'audit'
            ? `Showing ${visibleAudit.length} audit log entr${visibleAudit.length === 1 ? 'y' : 'ies'}`
            : activeTab === 'offboarding'
              ? `Showing ${visibleSchools.length} school${visibleSchools.length === 1 ? '' : 's'}`
              : `Showing ${visibleRequests.length} pending request${visibleRequests.length === 1 ? '' : 's'}`}
        </p>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={activeTab === 'audit' ? 'Search applicant or decision…' : activeTab === 'offboarding' ? 'Search school name…' : 'Search name, email, or school…'}
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div
          className="flex items-center justify-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14 text-sm text-slate-500"
          role="status"
        >
          <LoaderCircle className="h-5 w-5 animate-spin" />
          Loading requests from Supabase…
        </div>
      ) : activeTab === 'audit' ? (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Role decision audit log</h2>
            <p className="text-xs text-slate-500">Most recent staff approval and decline actions recorded by the database</p>
          </div>
          {visibleAudit.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">No review decisions recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3">Applicant</th>
                    <th className="px-4 py-3">Requested role</th>
                    <th className="px-4 py-3">Decision</th>
                    <th className="px-5 py-3 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {visibleAudit.map(entry => (
                    <tr key={entry.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900 dark:text-white">
                          {entry.target_name || 'Account'}
                        </div>
                        <div className="text-xs text-slate-500 break-all">{entry.target_email || '—'}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs capitalize text-slate-600 dark:text-slate-400">
                        {entry.requested_role === 'school' ? 'School admin' : 'Teacher'}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold capitalize ${
                            entry.decision === 'approved'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {entry.decision === 'approved' ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <X className="h-3.5 w-3.5" />
                          )}
                          {entry.decision}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                        {new Date(entry.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : activeTab === 'offboarding' ? (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Institution offboarding</h2>
            <p className="text-xs text-slate-500">
              Deactivates every member profile, revokes API keys, disables webhook endpoints, and removes branding for the selected school. Records are retained per the school data-retention policy.
            </p>
          </div>
          {visibleSchools.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">No schools found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3">School</th>
                    <th className="px-4 py-3 text-right">Members</th>
                    <th className="px-4 py-3 text-right">Active</th>
                    <th className="px-4 py-3 text-right">Admins</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {visibleSchools.map(school => (
                    <tr key={school.school_name} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900 dark:text-white">{school.school_name}</div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          Since {school.oldest_member_at ? new Date(school.oldest_member_at).toLocaleDateString() : '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {school.total_members}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {school.active_members}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {school.school_admins}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {offboardTarget === school.school_name ? (
                          <span className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={offboarding}
                              onClick={() => void handleOffboard(school.school_name)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-600 disabled:opacity-50"
                            >
                              {offboarding ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                              Confirm offboard
                            </button>
                            <button
                              type="button"
                              disabled={offboarding}
                              onClick={() => setOffboardTarget(null)}
                              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setOffboardTarget(school.school_name)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Archive className="h-3.5 w-3.5" />
                            Offboard
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : visibleRequests.length === 0 ? (
        <section className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-6 py-14 text-center">
          <ShieldCheck className="mx-auto h-8 w-8 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">Queue is clear</h2>
          <p className="mt-1 text-xs text-slate-500">
            There are no matching staff access requests waiting for review.
          </p>
        </section>
      ) : (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
          {visibleRequests.map(request => (
            <article key={request.user_id} className="p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    {request.full_name || 'Name not provided'}
                  </h2>
                  <span className="text-xs font-medium text-rose-700 dark:text-rose-400 capitalize">
                    · Requesting {request.requested_role === 'school' ? 'School Admin' : 'Teacher'}
                  </span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 break-all">
                  {request.email || 'Email unavailable'}
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>School: {request.school_name || 'Not provided'}</span>
                  {request.grade_level && <span>Grade: {request.grade_level}</span>}
                  {request.teacher_title && <span>Title: {request.teacher_title}</span>}
                  {request.teacher_subjects && request.teacher_subjects.length > 0 && (
                    <span className="capitalize">Subjects: {request.teacher_subjects.join(', ')}</span>
                  )}
                  {request.teacher_credential_reference && (
                    <span className="font-mono">Credential: {request.teacher_credential_reference}</span>
                  )}
                  {request.admin_district && <span>District: {request.admin_district}</span>}
                  {request.school_type && <span className="capitalize">Type: {request.school_type}</span>}
                  {request.institution_registration_reference && (
                    <span className="font-mono">Reg ref: {request.institution_registration_reference}</span>
                  )}
                  <span className="font-mono tabular-nums">
                    Created {new Date(request.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => void reviewRequest(request, false)}
                  disabled={processingUserId !== null}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 whitespace-nowrap"
                >
                  {processingUserId === request.user_id ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <X className="h-3.5 w-3.5" />
                  )}
                  Decline
                </button>
                <button
                  type="button"
                  onClick={() => void reviewRequest(request, true)}
                  disabled={processingUserId !== null}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-emerald-500 disabled:opacity-50 whitespace-nowrap"
                >
                  {processingUserId === request.user_id ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  Approve
                </button>
              </div>
            </article>
          ))}
        </section>
      )}
    </DashboardShell>
  );
};

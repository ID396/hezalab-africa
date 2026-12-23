/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Battery,
  BatteryCharging,
  Building2,
  ClipboardList,
  Headphones,
  LayoutDashboard,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  Wrench
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DashboardShell, type DashboardNavItem } from '../common/DashboardShell';
import { RosterCsvImportPanel } from '../common/RosterCsvImportPanel';
import { ReportSchedulesPanel } from '../common/ReportSchedulesPanel';
import {
  buildAssignmentComplianceCsv,
  buildProgressCsv,
  buildSchoolReportHtml,
  triggerTextDownload
} from '../../utils/teacherWorkflows';
import {
  RETENTION_POLICY_PRINCIPLES,
  buildCohortAnalyticsCsv,
  classifyMasteryTier,
  computeCohortReports,
  computeOutcomeSummary
} from '../../utils/analyticsEngine';
import type { SchoolDataPolicy, UserRole, VRDevice } from '../../types';

const DEVICE_TYPES: VRDevice['type'][] = [
  'Meta Quest 2',
  'Pico Neo 3',
  'Google Cardboard / Mobile AR',
  'Computer Workstation'
];

const DEVICE_STATUSES: VRDevice['status'][] = ['available', 'in-use', 'charging', 'maintenance'];

type SchoolTab = 'overview' | 'equipment' | 'classrooms' | 'directory';

export const SchoolDashboard: React.FC = () => {
  const {
    vrDevices,
    registerDevice,
    updateDevice,
    deleteDevice,
    classrooms,
    schoolMembers,
    onboardingQueue,
    reportSchedules,
    schoolDataPolicy,
    schoolBranding,
    updateSchoolBranding,
    experiments,
    accountEmail,
    bulkOnboardStudents,
    updateOnboardingStatus,
    transferClassroomMember,
    setSchoolMemberActive,
    createReportSchedule,
    toggleReportSchedule,
    markReportScheduleRan,
    deleteReportSchedule,
    updateSchoolDataPolicy,
    runSchoolRetentionCleanup,
    showToast,
    studentProfile,
    accountProfileDetails,
    studentProgress,
    assignments,
    reloadAppData,
    dataLoading,
    setRoute
  } = useApp();

  const [activeTab, setActiveTab] = useState<SchoolTab>('overview');
  const [showForm, setShowForm] = useState(false);
  const [editingDeviceId, setEditingDeviceId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deviceStatusFilter, setDeviceStatusFilter] = useState<'all' | VRDevice['status']>('all');
  const [memberRoleFilter, setMemberRoleFilter] = useState<'all' | UserRole>('all');
  const [memberSearch, setMemberSearch] = useState('');
  const [transferTargets, setTransferTargets] = useState<Record<string, string>>({});
  const [device, setDevice] = useState({
    name: '',
    type: DEVICE_TYPES[0],
    serial: '',
    room: '',
    batteryPct: 100,
    status: 'available' as VRDevice['status'],
    assignedStudent: ''
  });
  const [saving, setSaving] = useState(false);
  const [policyDraft, setPolicyDraft] = useState<Omit<SchoolDataPolicy, 'schoolName' | 'updatedAt'>>(() => ({
    retentionDays: schoolDataPolicy?.retentionDays ?? 365,
    requireGuardianConsentUnder16: schoolDataPolicy?.requireGuardianConsentUnder16 ?? true,
    minimizeStudentTelemetry: schoolDataPolicy?.minimizeStudentTelemetry ?? true
  }));
  const [brandingDraft, setBrandingDraft] = useState({
    displayName: '',
    logoUrl: '',
    primaryColor: '#b45309'
  });
  const [brandingSaving, setBrandingSaving] = useState(false);

  useEffect(() => {
    setBrandingDraft({
      displayName: schoolBranding?.displayName ?? '',
      logoUrl: schoolBranding?.logoUrl ?? '',
      primaryColor: schoolBranding?.primaryColor ?? '#b45309'
    });
  }, [schoolBranding]);

  const schoolOutcomes = useMemo(
    () => computeOutcomeSummary(studentProgress, experiments.length),
    [studentProgress, experiments.length]
  );

  const cohortReports = useMemo(
    () =>
      computeCohortReports({
        classrooms,
        members: schoolMembers,
        records: studentProgress,
        experiments,
        assignments
      }),
    [classrooms, schoolMembers, studentProgress, experiments, assignments]
  );

  const exportSchoolProgress = () =>
    triggerTextDownload('hezalab-school-progress.csv', buildProgressCsv(studentProgress), 'text/csv;charset=utf-8');

  const exportSchoolCohortCsv = () =>
    triggerTextDownload(
      'hezalab-school-cohort-outcomes.csv',
      buildCohortAnalyticsCsv(cohortReports),
      'text/csv;charset=utf-8'
    );

  const exportSchoolCompliance = () =>
    triggerTextDownload(
      'hezalab-school-assignment-compliance.csv',
      buildAssignmentComplianceCsv(assignments, classrooms, experiments),
      'text/csv;charset=utf-8'
    );

  const exportSchoolReport = () =>
    triggerTextDownload(
      'hezalab-school-executive-report.html',
      buildSchoolReportHtml({
        title: `${studentProfile.school || 'School'} STEM Lab Executive Report`,
        schoolName: studentProfile.school,
        generatedAt: new Date().toISOString().slice(0, 10),
        classrooms,
        assignments,
        records: studentProgress,
        experiments
      }),
      'text/html;charset=utf-8'
    );

  const availableCount = vrDevices.filter(item => item.status === 'available').length;
  const inUseCount = vrDevices.filter(item => item.status === 'in-use').length;
  const chargingCount = vrDevices.filter(item => item.status === 'charging').length;
  const maintenanceCount = vrDevices.filter(item => item.status === 'maintenance').length;
  const studentCount = classrooms.reduce((sum, item) => sum + item.studentCount, 0);
  const teacherCount = schoolMembers.filter(m => m.role === 'teacher').length;
  const schoolAvgScore = studentProgress.length
    ? Math.round(studentProgress.reduce((sum, r) => sum + r.score, 0) / studentProgress.length)
    : null;

  const filteredDevices = useMemo(
    () =>
      deviceStatusFilter === 'all'
        ? vrDevices
        : vrDevices.filter(item => item.status === deviceStatusFilter),
    [vrDevices, deviceStatusFilter]
  );

  const filteredMembers = useMemo(() => {
    const query = memberSearch.trim().toLowerCase();
    return schoolMembers.filter(member => {
      if (memberRoleFilter !== 'all' && member.role !== memberRoleFilter) return false;
      if (!query) return true;
      return (
        member.fullName.toLowerCase().includes(query) ||
        member.gradeLevel.toLowerCase().includes(query) ||
        member.role.toLowerCase().includes(query)
      );
    });
  }, [schoolMembers, memberRoleFilter, memberSearch]);

  const resetForm = () => {
    setDevice({
      name: '',
      type: DEVICE_TYPES[0],
      serial: '',
      room: '',
      batteryPct: 100,
      status: 'available',
      assignedStudent: ''
    });
    setEditingDeviceId(null);
    setShowForm(false);
  };

  const saveDevice = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const ok = editingDeviceId
      ? await updateDevice(editingDeviceId, device)
      : await registerDevice(device);
    if (ok) resetForm();
    setSaving(false);
  };

  const startEditDevice = (item: VRDevice) => {
    setEditingDeviceId(item.id);
    setDevice({
      name: item.name,
      type: item.type,
      serial: item.serial,
      room: item.room,
      batteryPct: item.batteryPct,
      status: item.status,
      assignedStudent: item.assignedStudent ?? ''
    });
    setShowForm(true);
    setActiveTab('equipment');
  };

  const navItems: DashboardNavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'equipment', label: 'Equipment Inventory', icon: Headphones, count: vrDevices.length },
    { id: 'classrooms', label: 'Classrooms & Results', icon: ClipboardList, count: classrooms.length },
    { id: 'directory', label: 'School Directory', icon: Users, count: schoolMembers.length }
  ];

  const subtitleParts = [
    accountProfileDetails.schoolType ? `${accountProfileDetails.schoolType} school` : '',
    accountProfileDetails.adminDistrict,
    accountProfileDetails.institutionRegistrationReference
      ? `Reg ${accountProfileDetails.institutionRegistrationReference}`
      : ''
  ].filter(Boolean);

  return (
    <DashboardShell
      roleTheme="school"
      workspaceLabel="School Administration Portal"
      title={studentProfile.school || 'School Workspace'}
      subtitle={subtitleParts.join(' · ') || 'Manage campus hardware, classrooms, and staff directory'}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={tab => setActiveTab(tab as SchoolTab)}
      onRefresh={() => void reloadAppData()}
      refreshing={dataLoading}
      actions={
        <>
          <button
            type="button"
            onClick={() => setRoute('teacher')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-stone-50 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <Building2 className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
            <span>Teacher console</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('equipment');
              if (showForm && !editingDeviceId) resetForm();
              else {
                setEditingDeviceId(null);
                setShowForm(true);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Register device</span>
          </button>
        </>
      }
    >
      {/* Institutional Outcome KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Active classrooms &amp; cohort</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {classrooms.length} · {studentCount}
          </div>
          <div className="text-xs text-slate-500">{teacherCount} approved teachers · {assignments.length} tasks</div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">School mastery rate (≥80%)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
            {studentProgress.length ? `${schoolOutcomes.masteryRatePct}%` : '—'}
          </div>
          <div className="text-xs text-slate-500">
            {schoolOutcomes.improvementDeltaPct !== null
              ? `Retry gain: ${schoolOutcomes.improvementDeltaPct >= 0 ? '+' : ''}${schoolOutcomes.improvementDeltaPct}%`
              : schoolAvgScore === null
                ? 'No scores yet'
                : `${schoolAvgScore}% school average`}
          </div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Attempts &amp; time on task</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {schoolOutcomes.totalAttempts}
          </div>
          <div className="text-xs text-slate-500">
            {schoolOutcomes.avgTimeOnTaskMinutes !== null
              ? `Avg ${schoolOutcomes.avgTimeOnTaskMinutes} min/lab`
              : 'Telemetry minimized by default'}
          </div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Devices ready</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {availableCount}/{vrDevices.length}
          </div>
          <div className="text-xs text-slate-500">{maintenanceCount} in maintenance</div>
        </div>
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
            <div className="lg:col-span-7 space-y-6">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">Classroom oversight</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('classrooms')}
                    className="text-xs font-semibold text-amber-700 hover:underline dark:text-amber-400"
                  >
                    View all
                  </button>
                </div>
                {classrooms.length === 0 ? (
                  <p className="px-5 py-8 text-center text-sm text-slate-500">No classrooms created at this school yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-xs font-semibold text-slate-600 dark:text-slate-400">
                        <tr>
                          <th className="px-5 py-3">Classroom</th>
                          <th className="px-4 py-3">Subject</th>
                          <th className="px-4 py-3 text-right">Learners</th>
                          <th className="px-5 py-3 text-right">Avg score</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {classrooms.slice(0, 6).map(cls => (
                          <tr key={cls.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">
                              {cls.name}
                              <span className="ml-2 text-xs text-slate-500">{cls.grade}</span>
                            </td>
                            <td className="px-4 py-3 text-xs capitalize text-slate-600 dark:text-slate-400">{cls.subject}</td>
                            <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                              {cls.studentCount}
                            </td>
                            <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                              {cls.averageScore ? `${cls.averageScore}%` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">Hardware status summary</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('equipment')}
                    className="text-xs font-semibold text-amber-700 hover:underline dark:text-amber-400"
                  >
                    Manage fleet
                  </button>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-600 dark:text-slate-400">Available</span>
                    <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">{availableCount}</span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-600 dark:text-slate-400">In use</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">{inUseCount}</span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-600 dark:text-slate-400">Charging</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">{chargingCount}</span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-600 dark:text-slate-400">Maintenance</span>
                    <span className="font-mono font-semibold tabular-nums text-amber-700 dark:text-amber-400">{maintenanceCount}</span>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">Accounts breakdown</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('directory')}
                    className="text-xs font-semibold text-amber-700 hover:underline dark:text-amber-400"
                  >
                    Open directory
                  </button>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                  {schoolMembers.filter(m => m.role === 'student').length} students ·{' '}
                  {teacherCount} teachers ·{' '}
                  {schoolMembers.filter(m => m.role === 'school').length} admins
                </p>
              </section>
            </div>
          </div>

          <ReportSchedulesPanel
            classrooms={classrooms}
            schedules={reportSchedules}
            defaultEmail={accountEmail}
            onCreate={createReportSchedule}
            onToggle={toggleReportSchedule}
            onRunNow={async sched => {
              if (sched.reportType === 'assignment_compliance') exportSchoolCompliance();
              else if (sched.reportType === 'standards_mastery') exportSchoolReport();
              else exportSchoolProgress();
              await markReportScheduleRan(sched.id);
              showToast(`Generated "${sched.title}" report snapshot.`, 'success');
            }}
            onDelete={deleteReportSchedule}
            onExportGradesCsv={exportSchoolProgress}
            onExportComplianceCsv={exportSchoolCompliance}
            onExportHtmlReport={exportSchoolReport}
          />

          {/* Cohort Outcome Analytics Table */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Cohort &amp; Grade Outcome Analytics
                </h2>
                <p className="text-xs text-slate-500">
                  Completion, attempts, time-on-task, mastery rate, score improvement, and misconceptions per cohort
                </p>
              </div>
              <button
                type="button"
                onClick={exportSchoolCohortCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Export Cohort CSV
              </button>
            </div>
            {cohortReports.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">
                No classroom or grade cohorts recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 font-semibold text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3">Cohort</th>
                      <th className="px-3 py-3 text-right">Learners</th>
                      <th className="px-3 py-3 text-right">Completion</th>
                      <th className="px-3 py-3 text-right">Attempts</th>
                      <th className="px-3 py-3 text-right">Avg Time</th>
                      <th className="px-3 py-3 text-right">Mastery</th>
                      <th className="px-3 py-3 text-right">Improvement</th>
                      <th className="px-4 py-3">Top Misconception</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {cohortReports.map(cohort => (
                      <tr key={cohort.cohortId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3">
                          <div className="font-semibold text-slate-900 dark:text-white">{cohort.cohortName}</div>
                          <div className="text-[11px] uppercase text-slate-400">{cohort.cohortType}</div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono">{cohort.learnerCount}</td>
                        <td className="px-3 py-3 text-right font-mono">{cohort.completionRatePct}%</td>
                        <td className="px-3 py-3 text-right font-mono">
                          {cohort.totalAttempts} ({cohort.avgAttemptsPerLearner}/learner)
                        </td>
                        <td className="px-3 py-3 text-right font-mono">
                          {cohort.avgTimeOnTaskMinutes !== null ? `${cohort.avgTimeOnTaskMinutes}m` : 'Minimized'}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-amber-700 dark:text-amber-400">
                          {cohort.masteryRatePct}%
                        </td>
                        <td className="px-3 py-3 text-right font-mono">
                          {cohort.improvementDeltaPct !== null
                            ? `${cohort.improvementDeltaPct >= 0 ? '+' : ''}${cohort.improvementDeltaPct}%`
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300 max-w-[240px] truncate">
                          {cohort.topMisconception ?? 'None flagged'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Retention, Consent & Data Minimization Governance */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Data Minimization, Consent &amp; Retention Governance
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure institutional telemetry minimization, under-16 guardian consent checks, and retention sweep windows.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void runSchoolRetentionCleanup()}
                className="rounded-lg border border-rose-300 dark:border-rose-800 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                Purge Expired Telemetry
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {RETENTION_POLICY_PRINCIPLES.map(item => (
                <div key={item.title} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3 space-y-1">
                  <div className="font-semibold text-slate-900 dark:text-white">{item.title}</div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{item.detail}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <label className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                <span>Retention Window</span>
                <select
                  value={policyDraft.retentionDays}
                  onChange={e =>
                    setPolicyDraft(p => ({
                      ...p,
                      retentionDays: Number(e.target.value) as SchoolDataPolicy['retentionDays']
                    }))
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5"
                >
                  <option value={90}>90 days (Term)</option>
                  <option value={180}>180 days (Semester)</option>
                  <option value={365}>365 days (Academic Year)</option>
                  <option value={730}>730 days (Multi-Year)</option>
                </select>
              </label>

              <label className="flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={policyDraft.minimizeStudentTelemetry}
                  onChange={e =>
                    setPolicyDraft(p => ({ ...p, minimizeStudentTelemetry: e.target.checked }))
                  }
                  className="accent-amber-700"
                />
                <span>Minimize granular student time-on-task telemetry</span>
              </label>

              <label className="flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={policyDraft.requireGuardianConsentUnder16}
                  onChange={e =>
                    setPolicyDraft(p => ({ ...p, requireGuardianConsentUnder16: e.target.checked }))
                  }
                  className="accent-amber-700"
                />
                <span>Require guardian consent for under-16 optional analytics</span>
              </label>

              <button
                type="button"
                onClick={() => void updateSchoolDataPolicy(policyDraft)}
                className="ml-auto rounded-lg bg-amber-700 px-4 py-1.5 font-semibold text-white hover:bg-amber-600"
              >
                Save Policy
              </button>
            </div>
          </section>

          {/* Institution Branding */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Institution Branding
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Customize the display name, logo, and accent color shown to every member of {studentProfile.school || 'your school'} in their workspace sidebar.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>Display name</span>
                <input
                  type="text"
                  value={brandingDraft.displayName}
                  onChange={e => setBrandingDraft(d => ({ ...d, displayName: e.target.value }))}
                  placeholder={studentProfile.school || 'School name'}
                  maxLength={80}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>Logo URL (https)</span>
                <input
                  type="url"
                  value={brandingDraft.logoUrl}
                  onChange={e => setBrandingDraft(d => ({ ...d, logoUrl: e.target.value }))}
                  placeholder="https://example.org/logo.png"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>Primary color</span>
                <span className="flex items-center gap-2">
                  <input
                    type="color"
                    value={brandingDraft.primaryColor}
                    onChange={e => setBrandingDraft(d => ({ ...d, primaryColor: e.target.value }))}
                    className="h-9 w-12 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
                    aria-label="Primary color picker"
                  />
                  <input
                    type="text"
                    value={brandingDraft.primaryColor}
                    onChange={e => setBrandingDraft(d => ({ ...d, primaryColor: e.target.value }))}
                    placeholder="#b45309"
                    maxLength={7}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 font-mono text-sm text-slate-900 dark:text-white"
                  />
                </span>
              </label>
            </div>
            <div className="flex items-center justify-between gap-3 pt-1 border-t border-slate-200 dark:border-slate-800">
              <p className="text-[11px] text-slate-500">
                Logos are loaded from the URL you provide; host them on infrastructure your institution controls.
              </p>
              <button
                type="button"
                disabled={brandingSaving}
                onClick={async () => {
                  setBrandingSaving(true);
                  await updateSchoolBranding(brandingDraft);
                  setBrandingSaving(false);
                }}
                className="rounded-lg bg-amber-700 px-4 py-1.5 font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
              >
                {brandingSaving ? 'Saving…' : 'Save Branding'}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* EQUIPMENT INVENTORY TAB */}
      {activeTab === 'equipment' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', ...DEVICE_STATUSES] as const).map(status => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setDeviceStatusFilter(status)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize whitespace-nowrap ${
                    deviceStatusFilter === status
                      ? 'bg-amber-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {status === 'all' ? `All (${vrDevices.length})` : status}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                if (showForm) resetForm();
                else setShowForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600 whitespace-nowrap self-start md:self-auto"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showForm ? 'Cancel' : 'Add equipment'}</span>
            </button>
          </div>

          {showForm && (
            <form
              onSubmit={saveDevice}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 border-b border-slate-200 dark:border-slate-800 bg-stone-50 dark:bg-slate-800/40 p-5"
            >
              <Field label="Device name">
                <input required value={device.name} onChange={event => setDevice({ ...device, name: event.target.value })} />
              </Field>
              <Field label="Serial number">
                <input required value={device.serial} onChange={event => setDevice({ ...device, serial: event.target.value })} />
              </Field>
              <Field label="Room">
                <input required value={device.room} onChange={event => setDevice({ ...device, room: event.target.value })} />
              </Field>
              <Field label="Equipment type">
                <select value={device.type} onChange={event => setDevice({ ...device, type: event.target.value as VRDevice['type'] })}>
                  {DEVICE_TYPES.map(type => <option key={type}>{type}</option>)}
                </select>
              </Field>
              {editingDeviceId && (
                <>
                  <Field label="Status">
                    <select value={device.status} onChange={event => setDevice({ ...device, status: event.target.value as VRDevice['status'] })}>
                      {DEVICE_STATUSES.map(status => (
                        <option key={status} value={status}>{status}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Assigned student (optional)">
                    <input
                      list="school-student-options"
                      value={device.assignedStudent}
                      onChange={event => setDevice({ ...device, assignedStudent: event.target.value })}
                      placeholder="Student name"
                    />
                    <datalist id="school-student-options">
                      {schoolMembers
                        .filter(member => member.role === 'student')
                        .map(student => (
                          <option key={student.id} value={student.fullName} />
                        ))}
                    </datalist>
                  </Field>
                </>
              )}
              <Field label={`Battery: ${device.batteryPct}%`}>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={device.batteryPct}
                  onChange={event => setDevice({ ...device, batteryPct: Number(event.target.value) })}
                />
              </Field>
              <div className="flex items-end gap-2">
                <button
                  disabled={saving}
                  className="rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
                >
                  {saving ? 'Saving…' : editingDeviceId ? 'Save changes' : 'Add device'}
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {filteredDevices.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">
              {vrDevices.length === 0
                ? 'No equipment registered yet. Add headsets or workstations to track campus inventory.'
                : 'No devices match the selected status filter.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3">Device</th>
                    <th className="px-4 py-3">Room / Assignee</th>
                    <th className="px-4 py-3">Battery</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredDevices.map(item => (
                    <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900 dark:text-white">{item.name}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          {item.type} · {item.serial}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400">
                        <div>{item.room}</div>
                        {item.assignedStudent && <div className="text-slate-500">Assigned: {item.assignedStudent}</div>}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                          {item.status === 'charging' ? (
                            <BatteryCharging className="h-4 w-4 text-emerald-600" />
                          ) : item.status === 'maintenance' ? (
                            <Wrench className="h-4 w-4 text-amber-600" />
                          ) : (
                            <Battery className="h-4 w-4 text-slate-500" />
                          )}
                          {item.batteryPct}%
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          aria-label={`Status for ${item.name}`}
                          value={item.status}
                          onChange={event => void updateDevice(item.id, { status: event.target.value as VRDevice['status'] })}
                          className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold capitalize text-slate-800 dark:text-slate-100"
                        >
                          {DEVICE_STATUSES.map(status => (
                            <option key={status} value={status}>{status}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditDevice(item)}
                            aria-label={`Edit ${item.name}`}
                            className="rounded-md border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:text-amber-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {confirmDeleteId === item.id ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteDevice(item.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              aria-label={`Delete ${item.name}`}
                              className="rounded-md border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* CLASSROOMS & RESULTS TAB */}
      {activeTab === 'classrooms' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">All school classrooms</h2>
              <p className="text-xs text-slate-500">Live enrollment and practical progress across departments</p>
            </div>
            {classrooms.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate-500">No classrooms registered yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-xs font-semibold text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3">Classroom</th>
                      <th className="px-4 py-3">Grade</th>
                      <th className="px-4 py-3">Subject</th>
                      <th className="px-4 py-3 text-right">Learners</th>
                      <th className="px-4 py-3 text-right">Assignments</th>
                      <th className="px-5 py-3 text-right">Completion</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {classrooms.map(cls => {
                      const classTasks = assignments.filter(a => a.classroomId === cls.id);
                      const avgPct = classTasks.length
                        ? Math.round(
                            (classTasks.reduce(
                              (sum, a) => sum + a.completedCount / Math.max(a.assignedCount, 1),
                              0
                            ) /
                              classTasks.length) *
                              100
                          )
                        : 0;
                      return (
                        <tr key={cls.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">{cls.name}</td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{cls.grade}</td>
                          <td className="px-4 py-3 text-xs capitalize text-slate-600 dark:text-slate-400">{cls.subject}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{cls.studentCount}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{classTasks.length}</td>
                          <td className="px-5 py-3 text-right font-mono text-xs tabular-nums">{avgPct}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Recent student practical results</h2>
            </div>
            {studentProgress.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">No lab submissions recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-xs font-semibold text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3">Student</th>
                      <th className="px-4 py-3">Experiment</th>
                      <th className="px-4 py-3">Subject</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-5 py-3 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {studentProgress.slice(0, 15).map(rec => (
                      <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">{rec.studentName}</td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{rec.experimentTitle}</td>
                        <td className="px-4 py-3 text-xs capitalize text-slate-600 dark:text-slate-400">{rec.subject}</td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500">{rec.completedAt}</td>
                        <td className="px-5 py-3 text-right font-mono text-xs font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                          {rec.score}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* SCHOOL DIRECTORY, BULK CSV & ACCOUNT LIFECYCLE TAB */}
      {activeTab === 'directory' && (
        <div className="space-y-6">
          <RosterCsvImportPanel
            classrooms={classrooms}
            defaultClassroomId={classrooms[0]?.id}
            onboardingQueue={onboardingQueue}
            onImport={bulkOnboardStudents}
            onUpdateQueueStatus={updateOnboardingStatus}
          />

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'teacher', 'student', 'school'] as const).map(roleOpt => (
                  <button
                    key={roleOpt}
                    type="button"
                    onClick={() => setMemberRoleFilter(roleOpt)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize whitespace-nowrap ${
                      memberRoleFilter === roleOpt
                        ? 'bg-amber-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {roleOpt === 'all' ? 'All accounts' : roleOpt === 'school' ? 'Admins' : `${roleOpt}s`}
                  </button>
                ))}
              </div>
              <div className="relative w-full md:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search name or grade…"
                  value={memberSearch}
                  onChange={e => setMemberSearch(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {filteredMembers.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate-500">
                No school accounts match this filter.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-xs font-semibold text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3">Name</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Grade / class</th>
                      <th className="px-4 py-3">Class Transfer</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Lifecycle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredMembers.map(member => {
                      const currentClass = classrooms.find(c => c.memberStudentIds?.includes(member.id));
                      const targetClasses = classrooms.filter(c => c.id !== currentClass?.id);
                      const chosenTarget = transferTargets[member.id] ?? targetClasses[0]?.id ?? '';
                      const isActive = member.isActive !== false;
                      return (
                        <tr key={member.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-5 py-3">
                            <div className="font-medium text-slate-900 dark:text-white">{member.fullName}</div>
                            {member.role === 'student' && (() => {
                              const mRecs = studentProgress.filter(r => r.studentId === member.id);
                              if (!mRecs.length) return <div className="font-mono text-[11px] text-slate-400">No submissions</div>;
                              const avg = Math.round(mRecs.reduce((s, r) => s + (r.teacherScore ?? r.score), 0) / mRecs.length);
                              return (
                                <div className="font-mono text-[11px] text-slate-400">
                                  {mRecs.length} attempt(s) · {classifyMasteryTier(avg)} ({avg}%)
                                </div>
                              );
                            })()}
                          </td>
                          <td className="px-4 py-3 text-xs capitalize text-slate-600 dark:text-slate-400">
                            {member.role === 'school' ? 'School Admin' : member.role}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                            <div>{member.gradeLevel || '—'}</div>
                            {currentClass && <div className="text-[11px] text-slate-400">{currentClass.name}</div>}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {member.role === 'student' && currentClass && targetClasses.length > 0 ? (
                              <div className="flex items-center gap-1.5">
                                <select
                                  aria-label={`Transfer classroom for ${member.fullName}`}
                                  value={chosenTarget}
                                  onChange={e => setTransferTargets(prev => ({ ...prev, [member.id]: e.target.value }))}
                                  className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                                >
                                  {targetClasses.map(c => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    chosenTarget && void transferClassroomMember(member.id, currentClass.id, chosenTarget)
                                  }
                                  className="rounded border border-amber-300 dark:border-amber-700 px-2 py-1 font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-50"
                                >
                                  Transfer
                                </button>
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              isActive
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
                            }`}>
                              {isActive ? 'Active' : 'Deactivated'}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right">
                            {member.role !== 'school' && (
                              <button
                                type="button"
                                onClick={() => void setSchoolMemberActive(member.id, !isActive)}
                                className={`text-xs font-semibold hover:underline ${
                                  isActive
                                    ? 'text-rose-700 dark:text-rose-400'
                                    : 'text-emerald-700 dark:text-emerald-400'
                                }`}
                              >
                                {isActive ? 'Deactivate' : 'Reactivate'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </DashboardShell>
  );
};

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
    {label}
    <div className="mt-1.5 [&_input:not([type=range])]:w-full [&_input:not([type=range])]:rounded-lg [&_input:not([type=range])]:border [&_input:not([type=range])]:border-slate-300 dark:[&_input:not([type=range])]:border-slate-700 [&_input:not([type=range])]:bg-white dark:[&_input:not([type=range])]:bg-slate-900 [&_input:not([type=range])]:px-3 [&_input:not([type=range])]:py-2 [&_input:not([type=range])]:text-sm [&_select]:w-full [&_select]:rounded-lg [&_select]:border [&_select]:border-slate-300 dark:[&_select]:border-slate-700 [&_select]:bg-white dark:[&_select]:bg-slate-900 [&_select]:text-slate-900 dark:[&_select]:text-white [&_select]:px-3 [&_select]:py-2 [&_select]:text-sm">
      {children}
    </div>
  </label>
);

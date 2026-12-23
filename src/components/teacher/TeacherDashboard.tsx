/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import type { Assignment, RubricScoreEntry, Subject } from '../../types';
import type { AiModerationStatus } from '../../types/generatedLab';
import { DashboardShell, type DashboardNavItem } from '../common/DashboardShell';
import { RosterCsvImportPanel } from '../common/RosterCsvImportPanel';
import { ReportSchedulesPanel } from '../common/ReportSchedulesPanel';
import {
  buildAssignmentComplianceCsv,
  buildProgressCsv,
  buildSchoolReportHtml,
  computeRubricPercentage,
  triggerTextDownload
} from '../../utils/teacherWorkflows';
import {
  buildCohortAnalyticsCsv,
  classifyMasteryTier,
  computeCohortReports,
  computeOutcomeSummary,
  getEffectiveScore
} from '../../utils/analyticsEngine';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  X
} from 'lucide-react';

type TeacherTab = 'classrooms' | 'observations' | 'roster' | 'curriculum';

export const TeacherDashboard: React.FC = () => {
  const {
    classrooms,
    assignments,
    rubrics,
    onboardingQueue,
    reportSchedules,
    studentProgress,
    schoolMembers,
    experiments,
    generatedLabs,
    accountEmail,
    createAssignment,
    updateAssignment,
    deleteAssignment,
    createRubric,
    deleteRubric,
    bulkOnboardStudents,
    updateOnboardingStatus,
    transferClassroomMember,
    createReportSchedule,
    toggleReportSchedule,
    markReportScheduleRan,
    deleteReportSchedule,
    moderateGeneratedLab,
    createClassroom,
    updateClassroom,
    deleteClassroom,
    removeClassroomMember,
    getClassroomInviteCode,
    studentProfile,
    accountProfileDetails,
    showToast,
    updateProgressFeedback,
    reloadAppData,
    dataLoading,
    setRoute
  } = useApp();

  const [activeTab, setActiveTab] = useState<TeacherTab>('classrooms');
  const [selectedClassId, setSelectedClassId] = useState<string>(classrooms[0]?.id ?? '');
  const [showAssignModal, setShowAssignModal] = useState<boolean>(false);
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(null);
  const [showClassForm, setShowClassForm] = useState(false);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [confirmDeleteClassId, setConfirmDeleteClassId] = useState<string | null>(null);
  const [confirmDeleteAssignId, setConfirmDeleteAssignId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [scopeAllClasses, setScopeAllClasses] = useState(false);
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [showSchedules, setShowSchedules] = useState(false);
  const [classForm, setClassForm] = useState<{ name: string; grade: string; subject: Subject }>({
    name: '',
    grade: 'Senior 4',
    subject: 'physics'
  });
  const [inviteCode, setInviteCode] = useState<{ classroomId: string; code: string } | null>(null);
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [gradingRecordId, setGradingRecordId] = useState<string | null>(null);
  const [gradingRubricId, setGradingRubricId] = useState<string>('');
  const [rubricPointDrafts, setRubricPointDrafts] = useState<Record<string, number>>({});
  const [savingFeedbackId, setSavingFeedbackId] = useState<string>('');
  const [transferTargets, setTransferTargets] = useState<Record<string, string>>({});

  const [showRubricForm, setShowRubricForm] = useState(false);
  const [rubricForm, setRubricForm] = useState<{
    title: string;
    subject: Subject;
    standardCode: string;
    criteriaText: string;
  }>({
    title: '',
    subject: 'physics',
    standardCode: 'REB-PHY-S4-U5',
    criteriaText:
      'Experimental Setup & Isolation:25\nMeasurements & Uncertainty:25\nGraphing & Calculations:25\nConclusion & Error Analysis:25'
  });
  const [moderationNotes, setModerationNotes] = useState<Record<string, string>>({});
  const [modStatusFilter, setModStatusFilter] = useState<'all' | AiModerationStatus>('all');

  const [assignForm, setAssignForm] = useState<{
    title: string;
    classroomId: string;
    experimentId: string;
    dueDate: string;
    instructions: string;
    status: Assignment['status'];
    standardCode: string;
    rubricId: string;
  }>({
    title: '',
    classroomId: classrooms[0]?.id ?? '',
    experimentId: experiments[0].id,
    dueDate: new Date().toISOString().slice(0, 10),
    instructions: '',
    status: 'active',
    standardCode: experiments[0]?.curriculumCode ?? '',
    rubricId: ''
  });

  useEffect(() => {
    if ((!selectedClassId || !classrooms.some(c => c.id === selectedClassId)) && classrooms[0]) {
      setSelectedClassId(classrooms[0].id);
    }
  }, [classrooms, selectedClassId]);

  const activeClass = classrooms.find(c => c.id === selectedClassId);

  const enrolledStudents = useMemo(() => {
    return (activeClass?.memberStudentIds ?? []).map(studentId => {
      const member = schoolMembers.find(m => m.id === studentId);
      const recs = studentProgress.filter(r => r.studentId === studentId);
      const avg = recs.length ? Math.round(recs.reduce((s, r) => s + r.score, 0) / recs.length) : null;
      return {
        id: studentId,
        fullName: member?.fullName || recs[0]?.studentName || 'Student',
        gradeLevel: member?.gradeLevel || '',
        totalXp: member?.totalXp ?? 0,
        submissions: recs.length,
        avgScore: avg
      };
    });
  }, [activeClass, schoolMembers, studentProgress]);

  const selectedRecords = useMemo(() => {
    if (scopeAllClasses) return studentProgress;
    if (!activeClass?.memberStudentIds) return [];
    return studentProgress.filter(record => activeClass.memberStudentIds!.includes(record.studentId));
  }, [activeClass, scopeAllClasses, studentProgress]);

  const selectedAssignments = useMemo(
    () => assignments.filter(assignment => assignment.classroomId === selectedClassId),
    [assignments, selectedClassId]
  );

  const totalStudents = classrooms.reduce((acc, c) => acc + c.studentCount, 0);
  const overallAvg = Math.round(
    selectedRecords.length
      ? selectedRecords.reduce((acc, record) => acc + record.score, 0) / selectedRecords.length
      : 0
  );
  const completionPct = selectedAssignments.length
    ? Math.round(
        (selectedAssignments.reduce(
          (sum, item) => sum + item.completedCount / Math.max(item.assignedCount, 1),
          0
        ) /
          selectedAssignments.length) *
          100
      )
    : 0;
  const labsWithResults = new Set(studentProgress.map(record => record.experimentId)).size;
  const coveragePct = experiments.length ? Math.round((labsWithResults / experiments.length) * 100) : 0;

  const outcomeSummary = useMemo(
    () => computeOutcomeSummary(selectedRecords, experiments.length),
    [selectedRecords, experiments.length]
  );
  const teacherCohorts = useMemo(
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

  const exportCohortReport = () => {
    triggerTextDownload(
      'hezalab-teacher-cohort-outcomes.csv',
      buildCohortAnalyticsCsv(teacherCohorts),
      'text/csv;charset=utf-8'
    );
  };

  const filteredRecords = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return selectedRecords;
    return selectedRecords.filter(
      rec =>
        rec.studentName.toLowerCase().includes(query) ||
        rec.experimentTitle.toLowerCase().includes(query)
    );
  }, [selectedRecords, searchTerm]);

  const handleOpenAssignModal = () => {
    if (!activeClass) {
      showToast('Create a classroom before publishing an assignment.', 'info');
      return;
    }
    const defaultExp = experiments[0];
    const matchingRubric = rubrics.find(r => r.subject === defaultExp.subject) ?? rubrics[0];
    setEditingAssignmentId(null);
    setAssignForm({
      title: `Lab Assignment: ${defaultExp.title}`,
      classroomId: selectedClassId,
      experimentId: defaultExp.id,
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      instructions:
        'Complete procedural simulation, log at least 4 observation points, and achieve ≥80% on the assessment.',
      status: 'active',
      standardCode: defaultExp.curriculumCode,
      rubricId: matchingRubric?.id ?? ''
    });
    setShowAssignModal(true);
  };

  const handleEditAssignment = (assignment: Assignment) => {
    const exp = experiments.find(e => e.id === assignment.experimentId);
    setEditingAssignmentId(assignment.id);
    setAssignForm({
      title: assignment.title,
      classroomId: assignment.classroomId,
      experimentId: assignment.experimentId,
      dueDate: assignment.dueDate,
      instructions: assignment.instructions,
      status: assignment.status,
      standardCode: assignment.standardCode || exp?.curriculumCode || '',
      rubricId: assignment.rubricId ?? ''
    });
    setShowAssignModal(true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignForm.title.trim()) return;

    const rubricIdPayload =
      assignForm.rubricId && !assignForm.rubricId.startsWith('rubric-reb-') ? assignForm.rubricId : null;

    if (editingAssignmentId) {
      void updateAssignment(editingAssignmentId, {
        title: assignForm.title,
        experimentId: assignForm.experimentId,
        dueDate: assignForm.dueDate,
        instructions: assignForm.instructions,
        status: assignForm.status,
        standardCode: assignForm.standardCode,
        rubricId: rubricIdPayload
      }).then(updated => {
        if (updated) {
          setShowAssignModal(false);
          setEditingAssignmentId(null);
        }
      });
      return;
    }

    void createAssignment({
      title: assignForm.title,
      classroomId: assignForm.classroomId,
      experimentId: assignForm.experimentId,
      dueDate: assignForm.dueDate,
      instructions: assignForm.instructions,
      standardCode: assignForm.standardCode,
      rubricId: rubricIdPayload,
      status: assignForm.status === 'draft' ? 'draft' : 'active'
    }).then(created => {
      if (created) setShowAssignModal(false);
    });
  };

  const handlePublishDraft = async (assignment: Assignment) => {
    await updateAssignment(assignment.id, {
      title: assignment.title,
      experimentId: assignment.experimentId,
      dueDate: assignment.dueDate,
      instructions: assignment.instructions,
      status: 'active',
      standardCode: assignment.standardCode,
      rubricId: assignment.rubricId
    });
  };

  const handleCreateCustomRubric = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rubricForm.title.trim()) return;
    const criteria = rubricForm.criteriaText
      .split(/\r?\n/)
      .map((line, idx) => {
        const [rawLabel, rawPts] = line.split(':');
        const label = (rawLabel ?? '').trim();
        const maxPoints = Math.max(5, Math.min(100, Number(rawPts?.trim() || 25) || 25));
        return label
          ? {
              id: `crit-${idx + 1}`,
              label,
              maxPoints,
              description: `${label} (${maxPoints} pts)`
            }
          : null;
      })
      .filter((c): c is NonNullable<typeof c> => c !== null);

    if (criteria.length === 0) return;
    const maxPoints = criteria.reduce((s, c) => s + c.maxPoints, 0);
    const ok = await createRubric({
      title: rubricForm.title,
      subject: rubricForm.subject,
      standardCode: rubricForm.standardCode,
      criteria,
      maxPoints
    });
    if (ok) {
      setShowRubricForm(false);
      setRubricForm({ ...rubricForm, title: '' });
    }
  };

  const startRubricGrading = (recId: string, subject: Subject, experimentId: string, existing?: RubricScoreEntry[] | null) => {
    if (gradingRecordId === recId) {
      setGradingRecordId(null);
      return;
    }
    const linkedAssignment = assignments.find(a => a.experimentId === experimentId && a.rubricId);
    const chosen =
      rubrics.find(r => r.id === linkedAssignment?.rubricId) ??
      rubrics.find(r => r.subject === subject) ??
      rubrics[0];
    if (!chosen) return;
    const initialDrafts: Record<string, number> = {};
    for (const c of chosen.criteria) {
      const found = existing?.find(s => s.criterionId === c.id);
      initialDrafts[c.id] = found ? found.points : Math.round(c.maxPoints * 0.8);
    }
    setGradingRubricId(chosen.id);
    setRubricPointDrafts(initialDrafts);
    setGradingRecordId(recId);
  };

  const filteredGeneratedLabs = useMemo(() => {
    if (modStatusFilter === 'all') return generatedLabs;
    return generatedLabs.filter(
      lab => (lab.moderationStatus ?? (lab.reviewStatus === 'teacher-reviewed' ? 'approved' : 'pending_review')) === modStatusFilter
    );
  }, [generatedLabs, modStatusFilter]);

  const handleSaveClassroom = async (event: React.FormEvent) => {
    event.preventDefault();
    const ok = editingClassId
      ? await updateClassroom(editingClassId, classForm)
      : await createClassroom(classForm);
    if (ok) {
      setClassForm({ name: '', grade: 'Senior 4', subject: 'physics' });
      setEditingClassId(null);
      setShowClassForm(false);
    }
  };

  const showInvite = async (classroomId: string) => {
    try {
      const code = await getClassroomInviteCode(classroomId);
      setInviteCode({ classroomId, code });
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not load classroom invite.', 'warning');
    }
  };

  const exportProgress = () => {
    triggerTextDownload('hezalab-student-progress.csv', buildProgressCsv(filteredRecords), 'text/csv;charset=utf-8');
  };

  const exportCompliance = () => {
    triggerTextDownload(
      'hezalab-assignment-compliance.csv',
      buildAssignmentComplianceCsv(selectedAssignments, classrooms, experiments),
      'text/csv;charset=utf-8'
    );
  };

  const exportHtmlReport = () => {
    triggerTextDownload(
      'hezalab-teacher-report.html',
      buildSchoolReportHtml({
        title: `${activeClass?.name ?? 'Teacher'} Practical Mastery Report`,
        schoolName: studentProfile.school,
        generatedAt: new Date().toISOString().slice(0, 10),
        classrooms: activeClass ? [activeClass] : classrooms,
        assignments: selectedAssignments,
        records: filteredRecords,
        experiments
      }),
      'text/html;charset=utf-8'
    );
  };

  const navItems: DashboardNavItem[] = [
    { id: 'classrooms', label: 'Classrooms & Tasks', icon: ClipboardList, count: classrooms.length },
    { id: 'observations', label: 'Observations & Grading', icon: FileText, count: studentProgress.length },
    { id: 'roster', label: 'Student Roster', icon: Users, count: enrolledStudents.length },
    { id: 'curriculum', label: 'Curriculum Coverage', icon: BookOpen, count: experiments.length }
  ];

  const subtitleParts = [
    accountProfileDetails.teacherTitle,
    studentProfile.school || 'School not set',
    accountProfileDetails.teacherSubjects.length > 0
      ? accountProfileDetails.teacherSubjects.join(', ')
      : ''
  ].filter(Boolean);

  return (
    <DashboardShell
      roleTheme="teacher"
      workspaceLabel="Faculty & Grading Console"
      title={studentProfile.name || 'Teacher Workspace'}
      subtitle={subtitleParts.join(' · ')}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={tab => setActiveTab(tab as TeacherTab)}
      onRefresh={() => void reloadAppData()}
      refreshing={dataLoading}
      actions={
        <>
          <button
            type="button"
            onClick={() => setRoute('ai-studio')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            <span>Heza AI</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingClassId(null);
              setClassForm({ name: '', grade: 'Senior 4', subject: 'physics' });
              setShowClassForm(show => !show);
              setActiveTab('classrooms');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 px-3.5 py-2 text-xs font-semibold text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showClassForm ? 'Close form' : 'New class'}</span>
          </button>
          <button
            type="button"
            onClick={handleOpenAssignModal}
            disabled={!classrooms.length}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Assign lab</span>
          </button>
        </>
      }
      sidebarFooter={
        <button
          type="button"
          onClick={() => setRoute('ai-studio')}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-indigo-100/80 hover:bg-indigo-900/70 hover:text-white dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>Heza AI Studio</span>
        </button>
      }
    >
      {/* Outcome KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Completion &amp; attempts</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">{completionPct}%</div>
          <div className="text-xs text-slate-500">
            {totalStudents} learners · {outcomeSummary.totalAttempts} attempts
          </div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Mastery &amp; improvement</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-indigo-700 dark:text-indigo-400">
            {selectedRecords.length ? `${outcomeSummary.masteryRatePct}%` : '—'}
          </div>
          <div className="text-xs text-slate-500">
            {outcomeSummary.improvementDeltaPct !== null
              ? `Avg retry gain: ${outcomeSummary.improvementDeltaPct >= 0 ? '+' : ''}${outcomeSummary.improvementDeltaPct}%`
              : `Avg score: ${selectedRecords.length ? `${overallAvg}%` : '—'}`}
          </div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Avg time on task</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {outcomeSummary.avgTimeOnTaskMinutes !== null ? `${outcomeSummary.avgTimeOnTaskMinutes}m` : 'Minimized'}
          </div>
          <div className="text-xs text-slate-500">{coveragePct}% catalog coverage</div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Top misconception</div>
          <div className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2">
            {outcomeSummary.topMisconceptions[0]?.label ?? 'No repeated misconceptions yet'}
          </div>
          <div className="text-xs text-slate-500">
            {outcomeSummary.topMisconceptions[0]
              ? `${outcomeSummary.topMisconceptions[0].count} occurrences in view`
              : `${labsWithResults}/${experiments.length} labs recorded`}
          </div>
        </div>
      </div>

      {/* Shared Classroom Switcher (shown on classroom-scoped tabs) */}
      {(activeTab === 'classrooms' || activeTab === 'roster' || (activeTab === 'observations' && !scopeAllClasses)) && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 mr-1">Class:</span>
          {classrooms.map(cls => (
            <button
              key={cls.id}
              type="button"
              onClick={() => setSelectedClassId(cls.id)}
              className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedClassId === cls.id
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-indigo-300'
              }`}
            >
              <span>{cls.name}</span>
              <span className="ml-1.5 font-mono tabular-nums opacity-75">({cls.studentCount})</span>
            </button>
          ))}
          {classrooms.length === 0 && (
            <p className="text-sm text-slate-500">Create your first classroom to invite students and publish assignments.</p>
          )}
        </div>
      )}

      {/* CLASSROOMS & ASSIGNMENTS TAB */}
      {activeTab === 'classrooms' && (
        <div className="space-y-6">
          {showClassForm && (
            <form
              onSubmit={handleSaveClassroom}
              className="grid gap-4 sm:grid-cols-4 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-slate-900 p-5"
            >
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Classroom name
                <input
                  required
                  value={classForm.name}
                  onChange={event => setClassForm({ ...classForm, name: event.target.value })}
                  placeholder="e.g. S4 PCB Physics"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Grade
                <input
                  required
                  value={classForm.grade}
                  onChange={event => setClassForm({ ...classForm, grade: event.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Subject
                <select
                  value={classForm.subject}
                  onChange={event => setClassForm({ ...classForm, subject: event.target.value as Subject })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  <option value="physics">Physics</option>
                  <option value="chemistry">Chemistry</option>
                  <option value="biology">Biology</option>
                </select>
              </label>
              <div className="flex items-end gap-2">
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  {editingClassId ? 'Update class' : 'Save class'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowClassForm(false);
                    setEditingClassId(null);
                  }}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {activeClass && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-4">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">{activeClass.name}</span>
                  <span className="text-slate-500 capitalize"> · {activeClass.grade} · {activeClass.subject}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void showInvite(activeClass.id)}
                  className="rounded-lg border border-indigo-200 dark:border-indigo-800 px-3 py-1.5 font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                >
                  Show invite code
                </button>
                {inviteCode?.classroomId === activeClass.id && (
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <code className="rounded bg-slate-100 dark:bg-slate-800 px-3 py-1.5 font-mono font-bold tracking-widest text-slate-900 dark:text-white">
                      {inviteCode.code}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        const link = `${window.location.origin}/?join=${inviteCode.code}`;
                        void navigator.clipboard?.writeText(link).then(
                          () => showToast('Classroom invite link copied.', 'success'),
                          () => showToast(`Share this link: ${link}`, 'info')
                        );
                      }}
                      className="rounded-lg border border-indigo-200 dark:border-indigo-800 px-3 py-1.5 font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                    >
                      Copy invite link
                    </button>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setEditingClassId(activeClass.id);
                    setClassForm({ name: activeClass.name, grade: activeClass.grade, subject: activeClass.subject });
                    setShowClassForm(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                {confirmDeleteClassId === activeClass.id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteClassroom(activeClass.id);
                        setConfirmDeleteClassId(null);
                      }}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-500"
                    >
                      Confirm delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteClassId(null)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-slate-600 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteClassId(activeClass.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-900 px-3 py-1.5 font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                )}
              </div>
            </div>
          )}

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">Assigned lab practicals</h2>
                <p className="text-xs text-slate-500">
                  Deadlines and submission counts for {activeClass?.name ?? 'your classroom'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenAssignModal}
                disabled={!activeClass}
                className="text-xs font-semibold text-indigo-700 hover:underline disabled:opacity-50 dark:text-indigo-400"
              >
                + Assign practical
              </button>
            </div>
            {selectedAssignments.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate-500">
                No assignments published for this classroom yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {selectedAssignments.map(asg => {
                  const pct =
                    asg.assignedCount > 0
                      ? Math.min(100, Math.round((asg.completedCount / asg.assignedCount) * 100))
                      : 0;
                  return (
                    <div key={asg.id} className="px-5 py-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{asg.title}</h3>
                            {asg.status === 'draft' && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 text-[10px] font-bold uppercase">
                                Draft
                              </span>
                            )}
                            {asg.standardCode && (
                              <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-mono text-[10px] font-semibold">
                                {asg.standardCode}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400">{asg.instructions}</p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums capitalize">
                            Due {asg.dueDate} · Status: {asg.status}
                            {asg.rubricId
                              ? ` · Rubric: ${rubrics.find(r => r.id === asg.rubricId)?.title ?? 'Attached'}`
                              : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {asg.status === 'draft' && (
                            <button
                              type="button"
                              onClick={() => void handlePublishDraft(asg)}
                              className="rounded-md bg-teal-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-500"
                            >
                              Publish Now
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleEditAssignment(asg)}
                            aria-label={`Edit ${asg.title}`}
                            className="rounded-md border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:text-indigo-600"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {confirmDeleteAssignId === asg.id ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteAssignment(asg.id);
                                setConfirmDeleteAssignId(null);
                              }}
                              className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAssignId(asg.id)}
                              aria-label={`Delete ${asg.title}`}
                              className="rounded-md border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-mono tabular-nums text-slate-500">
                          <span>Submissions</span>
                          <span>
                            {asg.completedCount}/{asg.assignedCount} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div className="h-2 rounded-full bg-indigo-600" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* OBSERVATIONS & GRADING TAB */}
      {activeTab === 'observations' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setScopeAllClasses(false)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  !scopeAllClasses
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Selected class
              </button>
              <button
                type="button"
                onClick={() => setScopeAllClasses(true)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  scopeAllClasses
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                All submissions
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search student or lab…"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-56 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="button"
                onClick={exportProgress}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Grades CSV</span>
              </button>
              <button
                type="button"
                onClick={exportCohortReport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Cohort CSV</span>
              </button>
              <button
                type="button"
                onClick={() => setShowSchedules(s => !s)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 px-3 py-1.5 text-xs font-semibold text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 whitespace-nowrap"
              >
                <span>{showSchedules ? 'Hide Reports' : 'Reports & Schedules'}</span>
              </button>
            </div>
          </div>

          {showSchedules && (
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
              <ReportSchedulesPanel
                classrooms={classrooms}
                schedules={reportSchedules}
                defaultEmail={accountEmail}
                onCreate={createReportSchedule}
                onToggle={toggleReportSchedule}
                onRunNow={async sched => {
                  if (sched.reportType === 'assignment_compliance') exportCompliance();
                  else if (sched.reportType === 'standards_mastery') exportHtmlReport();
                  else exportProgress();
                  await markReportScheduleRan(sched.id);
                  showToast(`Generated "${sched.title}" report snapshot.`, 'success');
                }}
                onDelete={deleteReportSchedule}
                onExportGradesCsv={exportProgress}
                onExportComplianceCsv={exportCompliance}
                onExportHtmlReport={exportHtmlReport}
              />
            </div>
          )}

          {filteredRecords.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">
              No student submissions match your current filter.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredRecords.map(rec => {
                const isGrading = gradingRecordId === rec.id;
                const activeGradingRubric = rubrics.find(r => r.id === gradingRubricId) ?? rubrics[0];
                const rubricEntries: RubricScoreEntry[] = activeGradingRubric
                  ? activeGradingRubric.criteria.map(c => ({
                      criterionId: c.id,
                      points: rubricPointDrafts[c.id] ?? Math.round(c.maxPoints * 0.8)
                    }))
                  : [];
                const computedPct = activeGradingRubric
                  ? computeRubricPercentage(activeGradingRubric, rubricEntries)
                  : rec.score;

                return (
                  <article key={rec.id} className="px-5 py-4 space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">{rec.studentName}</span>
                        <span className="text-xs text-slate-500"> · {rec.experimentTitle} · {rec.completedAt}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-slate-500">Quiz: {rec.score}%</span>
                        {typeof rec.teacherScore === 'number' && (
                          <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 font-mono text-xs font-bold">
                            Graded: {rec.teacherScore}%
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => startRubricGrading(rec.id, rec.subject, rec.experimentId, rec.rubricScores)}
                          className="rounded-md border border-indigo-200 dark:border-indigo-800 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                        >
                          {isGrading ? 'Close Rubric' : 'Grade with Rubric'}
                        </button>
                      </div>
                    </div>
                    <p className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 font-mono whitespace-pre-wrap">
                      {rec.observations || 'No written observation provided.'}
                    </p>

                    {isGrading && activeGradingRubric && (
                      <div className="rounded-lg border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/20 p-3.5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <select
                            value={activeGradingRubric.id}
                            onChange={e => {
                              const next = rubrics.find(r => r.id === e.target.value);
                              if (!next) return;
                              setGradingRubricId(next.id);
                              const d: Record<string, number> = {};
                              next.criteria.forEach(c => {
                                d[c.id] = Math.round(c.maxPoints * 0.8);
                              });
                              setRubricPointDrafts(d);
                            }}
                            className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 font-semibold text-slate-900 dark:text-white"
                          >
                            {rubrics.map(r => (
                              <option key={r.id} value={r.id}>{r.title} ({r.standardCode})</option>
                            ))}
                          </select>
                          <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
                            Rubric Total: {computedPct}%
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {activeGradingRubric.criteria.map(crit => (
                            <label key={crit.id} className="flex items-center justify-between gap-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs">
                              <span className="text-slate-700 dark:text-slate-200 truncate">{crit.label}</span>
                              <div className="flex items-center gap-1 shrink-0 font-mono">
                                <input
                                  type="number"
                                  min={0}
                                  max={crit.maxPoints}
                                  value={rubricPointDrafts[crit.id] ?? 0}
                                  onChange={e =>
                                    setRubricPointDrafts(prev => ({
                                      ...prev,
                                      [crit.id]: Math.max(0, Math.min(crit.maxPoints, Number(e.target.value) || 0))
                                    }))
                                  }
                                  className="w-14 rounded border border-slate-300 dark:border-slate-700 bg-transparent px-1.5 py-0.5 text-right"
                                />
                                <span className="text-slate-400">/{crit.maxPoints}</span>
                              </div>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2">
                      <label htmlFor={`feedback-${rec.id}`} className="sr-only">
                        Feedback for {rec.studentName}
                      </label>
                      <input
                        id={`feedback-${rec.id}`}
                        value={feedbackDrafts[rec.id] ?? rec.teacherFeedback ?? ''}
                        onChange={event =>
                          setFeedbackDrafts(current => ({ ...current, [rec.id]: event.target.value }))
                        }
                        placeholder="Write grading remark or guidance…"
                        className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-xs text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        disabled={savingFeedbackId === rec.id}
                        onClick={async () => {
                          setSavingFeedbackId(rec.id);
                          const saved = await updateProgressFeedback(
                            rec.id,
                            feedbackDrafts[rec.id] ?? rec.teacherFeedback ?? '',
                            isGrading
                              ? { teacherScore: computedPct, rubricScores: rubricEntries }
                              : undefined
                          );
                          if (saved) {
                            setFeedbackDrafts(current => {
                              const next = { ...current };
                              delete next[rec.id];
                              return next;
                            });
                            if (isGrading) setGradingRecordId(null);
                          }
                          setSavingFeedbackId('');
                        }}
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 whitespace-nowrap"
                      >
                        {savingFeedbackId === rec.id ? 'Saving…' : isGrading ? `Save Grade (${computedPct}%)` : 'Save feedback'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* STUDENT ROSTER TAB */}
      {activeTab === 'roster' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  {activeClass ? `${activeClass.name} roster` : 'Enrolled student roster'}
                </h2>
                <p className="text-xs text-slate-500">
                  Enroll via invite code or CSV import, transfer between your classrooms, or remove learners
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs tabular-nums text-slate-500">{enrolledStudents.length} learners</span>
                <button
                  type="button"
                  onClick={() => setShowCsvImport(v => !v)}
                  className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
                >
                  {showCsvImport ? 'Hide CSV Import' : 'Bulk CSV Onboard'}
                </button>
              </div>
            </div>
            {!activeClass || enrolledStudents.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate-500">
                No students enrolled in this classroom yet. Share the invite code or import a CSV roster below.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-xs font-semibold text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3">Student</th>
                      <th className="px-4 py-3">Grade</th>
                      <th className="px-4 py-3 text-right">Attempts</th>
                      <th className="px-4 py-3 text-right">Avg score</th>
                      <th className="px-4 py-3">Mastery</th>
                      <th className="px-4 py-3">Transfer Class</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {enrolledStudents.map(student => {
                      const otherClasses = classrooms.filter(c => c.id !== activeClass.id);
                      const transferTarget = transferTargets[student.id] ?? otherClasses[0]?.id ?? '';
                      const learnerRecs = studentProgress.filter(r => r.studentId === student.id);
                      const effAvg = learnerRecs.length
                        ? Math.round(learnerRecs.reduce((s, r) => s + getEffectiveScore(r), 0) / learnerRecs.length)
                        : null;
                      return (
                        <tr key={student.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">{student.fullName}</td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{student.gradeLevel || '—'}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                            {student.submissions}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                            {effAvg === null ? '—' : `${effAvg}%`}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                              {effAvg === null ? 'Not assessed' : classifyMasteryTier(effAvg)}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {otherClasses.length > 0 ? (
                              <div className="flex items-center gap-1.5">
                                <select
                                  aria-label={`Transfer destination for ${student.fullName}`}
                                  value={transferTarget}
                                  onChange={e =>
                                    setTransferTargets(prev => ({ ...prev, [student.id]: e.target.value }))
                                  }
                                  className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                                >
                                  {otherClasses.map(c => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    transferTarget && void transferClassroomMember(student.id, activeClass.id, transferTarget)
                                  }
                                  className="rounded border border-indigo-300 dark:border-indigo-700 px-2 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50"
                                >
                                  Move
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">Single class</span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => void removeClassroomMember(activeClass.id, student.id)}
                              className="text-xs font-semibold text-rose-700 hover:underline dark:text-rose-400"
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {showCsvImport && (
            <RosterCsvImportPanel
              classrooms={classrooms}
              defaultClassroomId={selectedClassId}
              onboardingQueue={onboardingQueue}
              onImport={bulkOnboardStudents}
              onUpdateQueueStatus={updateOnboardingStatus}
            />
          )}
        </div>
      )}

      {/* CURRICULUM COVERAGE, RUBRICS & AI MODERATION TAB */}
      {activeTab === 'curriculum' && (
        <div className="space-y-6">
          <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/30 p-5">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Generate custom labs with Heza AI</h2>
              <p className="text-xs text-slate-700 dark:text-slate-300 max-w-2xl">
                Upload lesson PDFs, worksheets, or practical notes to convert them into interactive simulations, assignments, and quizzes aligned with REB CBC indicators.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRoute('ai-studio')}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Open Heza AI</span>
            </button>
          </section>

          {/* AI Content Moderation Queue */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">AI-Generated Content Moderation Queue</h2>
                <p className="text-xs text-slate-500">
                  Review AI-generated objectives, safety warnings, and equations before publishing to learners.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {(['all', 'pending_review', 'approved', 'changes_requested', 'rejected'] as const).map(st => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setModStatusFilter(st)}
                    className={`rounded-lg px-2.5 py-1 font-semibold capitalize ${
                      modStatusFilter === st
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {st.replaceAll('_', ' ')}
                  </button>
                ))}
              </div>
            </div>
            {filteredGeneratedLabs.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">
                No AI-generated labs in this moderation filter. Create or import drafts in Heza AI Studio.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredGeneratedLabs.map(lab => {
                  const status: AiModerationStatus =
                    lab.moderationStatus ?? (lab.reviewStatus === 'teacher-reviewed' ? 'approved' : 'pending_review');
                  return (
                    <div key={lab.id} className="px-5 py-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white">{lab.title}</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : status === 'rejected'
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
                                  : status === 'changes_requested'
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}>
                              {status.replaceAll('_', ' ')}
                            </span>
                            <span className="text-xs font-mono text-slate-500 capitalize">
                              {lab.subject} · {lab.gradeLevel} · {lab.generatedByModel}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400">{lab.summary}</p>
                          <p className="text-[11px] font-mono text-slate-500">
                            Formula: {lab.simulation.equationFormula || 'None'} · Safety Notes: {lab.safetyNotes?.length ?? 0} · Quiz Questions: {lab.questions.length}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={moderationNotes[lab.id] ?? lab.moderationNotes ?? ''}
                          onChange={e => setModerationNotes(prev => ({ ...prev, [lab.id]: e.target.value }))}
                          placeholder="Educator moderation notes (e.g., verify stoichiometric units or safety caution)…"
                          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                        />
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void moderateGeneratedLab(lab.id, 'approved', moderationNotes[lab.id] ?? lab.moderationNotes ?? '')
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void moderateGeneratedLab(lab.id, 'changes_requested', moderationNotes[lab.id] ?? lab.moderationNotes ?? '')
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-700 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-50"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" /> Needs Edits
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void moderateGeneratedLab(lab.id, 'rejected', moderationNotes[lab.id] ?? lab.moderationNotes ?? '')
                            }
                            className="rounded-lg border border-rose-300 dark:border-rose-800 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Reusable Assessment Rubrics Library */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">Reusable Rubrics &amp; Standards Templates</h2>
                <p className="text-xs text-slate-500">Attach standardized marking rubrics when publishing assignments</p>
              </div>
              <button
                type="button"
                onClick={() => setShowRubricForm(v => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{showRubricForm ? 'Close' : 'New Rubric'}</span>
              </button>
            </div>
            {showRubricForm && (
              <form onSubmit={e => void handleCreateCustomRubric(e)} className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-5 space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    required
                    value={rubricForm.title}
                    onChange={e => setRubricForm({ ...rubricForm, title: e.target.value })}
                    placeholder="Rubric title (e.g., Volumetric Precision)"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                  />
                  <select
                    value={rubricForm.subject}
                    onChange={e => setRubricForm({ ...rubricForm, subject: e.target.value as Subject })}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                  >
                    <option value="physics">Physics</option>
                    <option value="chemistry">Chemistry</option>
                    <option value="biology">Biology</option>
                  </select>
                  <input
                    value={rubricForm.standardCode}
                    onChange={e => setRubricForm({ ...rubricForm, standardCode: e.target.value })}
                    placeholder="Standard code (e.g. REB-CHE-S5-U4)"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono"
                  />
                </div>
                <textarea
                  rows={4}
                  value={rubricForm.criteriaText}
                  onChange={e => setRubricForm({ ...rubricForm, criteriaText: e.target.value })}
                  placeholder="One criterion per line as Label:Points"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 font-mono"
                />
                <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-500">
                  Save Reusable Rubric
                </button>
              </form>
            )}
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {rubrics.map(rubric => (
                <div key={rubric.id} className="px-5 py-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">{rubric.title}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                        {rubric.standardCode || rubric.subject}
                      </span>
                      <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                        {rubric.maxPoints} pts · {rubric.criteria.length} criteria
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {rubric.criteria.map(c => `${c.label} (${c.maxPoints})`).join(' · ')}
                    </p>
                  </div>
                  {!rubric.id.startsWith('rubric-reb-') && (
                    <button
                      type="button"
                      onClick={() => void deleteRubric(rubric.id)}
                      className="text-xs font-semibold text-rose-700 dark:text-rose-400 hover:underline"
                    >
                      Delete
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Curriculum Standards Mapping &amp; Coverage</h2>
              <p className="text-xs text-slate-500">Standard codes aligned to investigations, assigned rubrics, and mastery</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3">Standard Code</th>
                    <th className="px-4 py-3">Experiment</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Curriculum Ref</th>
                    <th className="px-4 py-3 text-right">Submissions</th>
                    <th className="px-5 py-3 text-right">Avg score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {experiments.map(exp => {
                    const recs = studentProgress.filter(r => r.experimentId === exp.id);
                    const avg = recs.length
                      ? Math.round(recs.reduce((s, r) => s + (r.teacherScore ?? r.score), 0) / recs.length)
                      : null;
                    return (
                      <tr key={exp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3 font-mono text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                          {exp.curriculumCode}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{exp.title}</td>
                        <td className="px-4 py-3 text-xs capitalize text-slate-600 dark:text-slate-400">{exp.subject}</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">{exp.curriculumRef}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                          {recs.length}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                          {avg === null ? '—' : `${avg}%`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Modal: Assign New / Edit Lab Practical */}
      {showAssignModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setShowAssignModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="assignment-dialog-title"
            className="bg-white dark:bg-slate-900 rounded-xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <h3 id="assignment-dialog-title" className="text-base font-bold text-slate-900 dark:text-white">
                {editingAssignmentId ? 'Edit laboratory assignment' : 'Assign laboratory practical'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAssignModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4 pt-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Assignment title
                </label>
                <input
                  type="text"
                  required
                  value={assignForm.title}
                  onChange={e => setAssignForm({ ...assignForm, title: e.target.value })}
                  className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Target classroom
                  </label>
                  <select
                    disabled={Boolean(editingAssignmentId)}
                    value={assignForm.classroomId}
                    onChange={e => setAssignForm({ ...assignForm, classroomId: e.target.value })}
                    className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    {classrooms.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Due date
                  </label>
                  <input
                    type="date"
                    required
                    value={assignForm.dueDate}
                    onChange={e => setAssignForm({ ...assignForm, dueDate: e.target.value })}
                    className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Lab investigation
                </label>
                <select
                  value={assignForm.experimentId}
                  onChange={e => {
                    const nextExp = experiments.find(x => x.id === e.target.value);
                    const nextRubric = nextExp ? rubrics.find(r => r.subject === nextExp.subject) : undefined;
                    setAssignForm({
                      ...assignForm,
                      experimentId: e.target.value,
                      standardCode: nextExp?.curriculumCode ?? assignForm.standardCode,
                      rubricId: nextRubric?.id ?? assignForm.rubricId
                    });
                  }}
                  className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  {experiments
                    .filter(
                      exp =>
                        exp.simulationType !== 'ai-generated' ||
                        exp.reviewStatus === 'teacher-reviewed'
                    )
                    .map(exp => (
                      <option key={exp.id} value={exp.id}>
                        {exp.title} ({exp.gradeLevel})
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Curriculum standard code
                  </label>
                  <input
                    type="text"
                    value={assignForm.standardCode}
                    onChange={e => setAssignForm({ ...assignForm, standardCode: e.target.value })}
                    placeholder="e.g. REB-PHY-S4-U5"
                    className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Attached rubric template
                  </label>
                  <select
                    value={assignForm.rubricId}
                    onChange={e => setAssignForm({ ...assignForm, rubricId: e.target.value })}
                    className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="">No rubric attached</option>
                    {rubrics.map(r => (
                      <option key={r.id} value={r.id}>{r.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Teacher instructions
                </label>
                <textarea
                  rows={3}
                  value={assignForm.instructions}
                  onChange={e => setAssignForm({ ...assignForm, instructions: e.target.value })}
                  className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <label className="mr-auto flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <span>Status:</span>
                  <select
                    value={assignForm.status}
                    onChange={e => setAssignForm({ ...assignForm, status: e.target.value as Assignment['status'] })}
                    className="rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs"
                  >
                    <option value="draft">Draft (Hidden from students)</option>
                    <option value="active">Active (Published)</option>
                    {editingAssignmentId && <option value="completed">Completed</option>}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setShowAssignModal(false);
                    setEditingAssignmentId(null);
                  }}
                  className="px-4 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg"
                >
                  {editingAssignmentId
                    ? 'Save changes'
                    : assignForm.status === 'draft'
                      ? 'Save as draft'
                      : 'Publish assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
};

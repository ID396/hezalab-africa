/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { DashboardShell, type DashboardNavItem } from '../common/DashboardShell';
import { classifyMasteryTier, computeOutcomeSummary, getEffectiveScore } from '../../utils/analyticsEngine';
import {
  ArrowRight,
  Award,
  BookOpen,
  ClipboardList,
  FlaskConical,
  LayoutDashboard,
  Play,
  RefreshCw,
  WifiOff
} from 'lucide-react';

type StudentTab = 'overview' | 'assignments' | 'mastery' | 'history';

export const StudentDashboard: React.FC = () => {
  const {
    studentProfile,
    accountProfileDetails,
    classrooms,
    experiments,
    assignments,
    studentProgress,
    offlineSyncQueue,
    isOfflineSimulated,
    syncOfflineData,
    reloadAppData,
    dataLoading,
    startExperiment,
    joinClassroom,
    leaveClassroom,
    setRoute,
    openSubjectLab
  } = useApp();

  const [activeTab, setActiveTab] = useState<StudentTab>('overview');
  const [inviteCode, setInviteCode] = useState('');
  const [isJoiningClass, setIsJoiningClass] = useState(false);
  const [leavingClassId, setLeavingClassId] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);

  const totalAvailable = experiments.length;
  const completedCount = studentProfile.completedExperimentIds.length;
  const progressPct = totalAvailable ? Math.round((completedCount / totalAvailable) * 100) : 0;

  const subjectStats = useMemo(() => {
    const subjects: Array<{ id: 'physics' | 'chemistry' | 'biology'; label: string; barColor: string; linkColor: string }> = [
      { id: 'physics', label: 'Physics', barColor: 'bg-teal-600', linkColor: 'text-teal-700 dark:text-teal-400' },
      { id: 'chemistry', label: 'Chemistry', barColor: 'bg-indigo-600', linkColor: 'text-indigo-700 dark:text-indigo-400' },
      { id: 'biology', label: 'Biology', barColor: 'bg-emerald-600', linkColor: 'text-emerald-700 dark:text-emerald-400' }
    ];
    return subjects.map(subject => {
      const list = experiments.filter(e => e.subject === subject.id);
      const done = list.filter(e => studentProfile.completedExperimentIds.includes(e.id)).length;
      const pct = list.length ? Math.round((done / list.length) * 100) : 0;
      return { ...subject, total: list.length, done, pct };
    });
  }, [experiments, studentProfile.completedExperimentIds]);

  const activeAssignments = useMemo(
    () => assignments.filter(a => a.status === 'active'),
    [assignments]
  );

  const myRecords = useMemo(
    () => studentProgress.filter(rec => rec.studentId === studentProfile.id),
    [studentProgress, studentProfile.id]
  );

  const avgScore = useMemo(() => {
    if (myRecords.length === 0) return null;
    return Math.round(myRecords.reduce((sum, rec) => sum + getEffectiveScore(rec), 0) / myRecords.length);
  }, [myRecords]);

  const outcomeSummary = useMemo(
    () => computeOutcomeSummary(myRecords, totalAvailable),
    [myRecords, totalAvailable]
  );

  const uncompletedExperiments = experiments.filter(
    exp => !studentProfile.completedExperimentIds.includes(exp.id)
  );
  const recommendedExperiment =
    uncompletedExperiments.find(exp => accountProfileDetails.studentInterests.includes(exp.subject)) ??
    uncompletedExperiments[0] ??
    experiments.find(exp => exp.id === 'physics-projectile') ??
    experiments[0];

  const navItems: DashboardNavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'assignments', label: 'Assignments', icon: ClipboardList, count: activeAssignments.length },
    { id: 'mastery', label: 'Subject Mastery', icon: FlaskConical, count: completedCount },
    { id: 'history', label: 'Lab History & Badges', icon: Award, count: myRecords.length }
  ];

  const handleJoinClass = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsJoiningClass(true);
    const joined = await joinClassroom(inviteCode);
    if (joined) setInviteCode('');
    setIsJoiningClass(false);
  };

  const handleSync = async () => {
    setIsSyncing(true);
    await syncOfflineData();
    setIsSyncing(false);
  };

  const subtitle = [studentProfile.gradeLevel, studentProfile.school].filter(Boolean).join(' · ') || 'Secondary Science Learner';

  return (
    <DashboardShell
      roleTheme="student"
      workspaceLabel="Student Learning Studio"
      title={`Muraho, ${studentProfile.name}`}
      subtitle={subtitle}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={tab => setActiveTab(tab as StudentTab)}
      onRefresh={() => void reloadAppData()}
      refreshing={dataLoading}
      actions={
        <>
          {offlineSyncQueue.length > 0 && (
            <button
              type="button"
              onClick={() => void handleSync()}
              disabled={isSyncing || isOfflineSimulated}
              className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60 whitespace-nowrap dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
            >
              {isOfflineSimulated ? <WifiOff className="h-3.5 w-3.5" /> : <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />}
              <span>Sync {offlineSyncQueue.length} queued</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setRoute('lab')}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-500 whitespace-nowrap transition-colors"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Enter Virtual Lab</span>
          </button>
        </>
      }
      sidebarFooter={
        <button
          type="button"
          onClick={() => setRoute('experiments')}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white whitespace-nowrap"
        >
          <BookOpen className="h-3.5 w-3.5 shrink-0" />
          <span>Experiment catalog</span>
        </button>
      }
    >
      {/* Top Metric Strip — meaningful learning outcomes */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Curriculum mastery</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
            {outcomeSummary.uniqueLabsAttempted ? `${outcomeSummary.masteryRatePct}%` : '—'}
          </div>
          <div className="text-xs text-slate-500">Labs meeting ≥80% mastery</div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Completion &amp; attempts</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {completedCount}/{totalAvailable}
          </div>
          <div className="text-xs text-slate-500">
            {progressPct}% complete · {outcomeSummary.totalAttempts} total attempts
          </div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Score improvement</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {outcomeSummary.improvementDeltaPct !== null
              ? `${outcomeSummary.improvementDeltaPct >= 0 ? '+' : ''}${outcomeSummary.improvementDeltaPct}%`
              : avgScore !== null
                ? `${avgScore}%`
                : '—'}
          </div>
          <div className="text-xs text-slate-500">
            {outcomeSummary.improvementDeltaPct !== null ? 'First-to-latest attempt delta' : 'First-attempt baseline'}
          </div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Avg time on task</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {outcomeSummary.avgTimeOnTaskMinutes !== null ? `${outcomeSummary.avgTimeOnTaskMinutes}m` : 'Minimized'}
          </div>
          <div className="text-xs text-slate-500">
            {outcomeSummary.topMisconceptions.length > 0
              ? `${outcomeSummary.topMisconceptions.length} concept gap(s) flagged`
              : 'Telemetry respects consent'}
          </div>
        </div>
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          <div className="lg:col-span-8 space-y-6">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">Active assignments</h2>
                  <p className="text-xs text-slate-500">Practicals assigned by your enrolled classroom teachers</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('assignments')}
                  className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400 whitespace-nowrap"
                >
                  Manage classes
                </button>
              </div>
              {activeAssignments.length === 0 ? (
                <div className="px-5 py-8 text-center space-y-2">
                  <p className="text-sm text-slate-600 dark:text-slate-400">No active assignments yet.</p>
                  <p className="text-xs text-slate-500">Join a teacher classroom using an invite code to receive assigned labs.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {activeAssignments.slice(0, 5).map(asg => {
                    const targetExp = experiments.find(e => e.id === asg.experimentId);
                    const isDone = studentProfile.completedExperimentIds.includes(asg.experimentId);
                    return (
                      <div key={asg.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4">
                        <div className="min-w-0 space-y-1">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{asg.title}</h3>
                          <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{asg.instructions}</p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            Due {asg.dueDate}
                            {targetExp?.gradeLevel ? ` · ${targetExp.gradeLevel}` : ''}
                            {` · ${isDone ? 'Completed' : 'Pending'}`}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => startExperiment(asg.experimentId)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            isDone
                              ? 'border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                              : 'bg-teal-600 text-white hover:bg-teal-500'
                          }`}
                        >
                          <span>{isDone ? 'Review lab' : 'Start lab'}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Compact Subject Progress */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">Subject mastery</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('mastery')}
                  className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400 whitespace-nowrap"
                >
                  View breakdown
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {subjectStats.map(sub => (
                  <div key={sub.id} className="space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">{sub.label}</span>
                      <span className="text-xs font-mono tabular-nums text-slate-500">{sub.done}/{sub.total}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div className={`h-2 rounded-full ${sub.barColor}`} style={{ width: `${sub.pct}%` }} />
                    </div>
                    <button
                      type="button"
                      onClick={() => openSubjectLab(sub.id)}
                      className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline ${sub.linkColor}`}
                    >
                      <span>Open {sub.label} lab</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="lg:col-span-4 space-y-6">
            {recommendedExperiment && (
              <section className="rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50/70 dark:bg-teal-950/30 p-5 space-y-3">
                <p className="text-xs font-semibold text-teal-800 dark:text-teal-300">
                  {accountProfileDetails.studentInterests.length > 0 ? 'Recommended for your interests' : 'Suggested next practical'}
                </p>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {recommendedExperiment.title}
                </h2>
                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {recommendedExperiment.summary}
                </p>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs font-mono tabular-nums text-teal-800 dark:text-teal-300">
                    +{recommendedExperiment.xpReward} XP · {recommendedExperiment.estimatedMinutes} min
                  </span>
                  <button
                    type="button"
                    onClick={() => startExperiment(recommendedExperiment.id)}
                    className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-600 whitespace-nowrap"
                  >
                    Launch
                  </button>
                </div>
              </section>
            )}

            {outcomeSummary.topMisconceptions.length > 0 && (
              <section className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-5 space-y-3">
                <h2 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                  Concepts to review ({outcomeSummary.topMisconceptions.length})
                </h2>
                <ul className="space-y-2 text-xs text-amber-900 dark:text-amber-100">
                  {outcomeSummary.topMisconceptions.map(item => (
                    <li key={item.label} className="flex items-start justify-between gap-2">
                      <span>{item.label}</span>
                      <span className="font-mono font-semibold shrink-0">{item.count}×</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Recent badges</h2>
                <span className="text-xs font-mono tabular-nums text-slate-500">{studentProfile.achievements.length} unlocked</span>
              </div>
              {studentProfile.achievements.length === 0 ? (
                <p className="text-xs text-slate-500">Complete your first virtual practical to earn a skill badge.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {studentProfile.achievements.slice(0, 4).map(ach => (
                    <div key={ach.id} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                      <div className="text-sm font-medium text-slate-900 dark:text-white">{ach.title}</div>
                      <div className="text-xs text-slate-500">{ach.description}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ASSIGNMENTS & CLASSROOMS TAB */}
      {activeTab === 'assignments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          <div className="lg:col-span-8">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">All classroom assignments</h2>
                <p className="text-xs text-slate-500">Active and completed tasks synced from your enrolled classrooms</p>
              </div>
              {assignments.length === 0 ? (
                <div className="px-5 py-10 text-center text-sm text-slate-500">
                  No assignments yet. Enter a teacher invite code on the right to enroll.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-xs font-semibold text-slate-600 dark:text-slate-400">
                      <tr>
                        <th className="px-5 py-3">Practical</th>
                        <th className="px-4 py-3">Due date</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {assignments.map(asg => {
                        const isDone = studentProfile.completedExperimentIds.includes(asg.experimentId);
                        return (
                          <tr key={asg.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="px-5 py-3.5">
                              <div className="font-medium text-slate-900 dark:text-white">{asg.title}</div>
                              <div className="text-xs text-slate-500 line-clamp-1">{asg.instructions}</div>
                            </td>
                            <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              {asg.dueDate}
                            </td>
                            <td className="px-4 py-3.5 text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {isDone ? 'Completed' : asg.status === 'overdue' ? 'Overdue' : 'Assigned'}
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => startExperiment(asg.experimentId)}
                                className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
                              >
                                {isDone ? 'Review' : 'Start'}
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
          </div>

          <div className="lg:col-span-4 space-y-6">
            {outcomeSummary.topMisconceptions.length > 0 && (
              <section className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-5 space-y-3">
                <h2 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                  Concepts to review ({outcomeSummary.topMisconceptions.length})
                </h2>
                <ul className="space-y-2 text-xs text-amber-900 dark:text-amber-100">
                  {outcomeSummary.topMisconceptions.map(item => (
                    <li key={item.label} className="flex items-start justify-between gap-2">
                      <span>{item.label}</span>
                      <span className="font-mono font-semibold shrink-0">{item.count}×</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Join a classroom</h2>
                <p className="text-xs text-slate-500 mt-1">Enter the 6–10 character invite code from your teacher.</p>
              </div>
              <form onSubmit={handleJoinClass} className="space-y-3">
                <label htmlFor="class-invite-code" className="sr-only">Classroom invite code</label>
                <input
                  id="class-invite-code"
                  required
                  minLength={6}
                  maxLength={10}
                  value={inviteCode}
                  onChange={event => setInviteCode(event.target.value.toUpperCase())}
                  placeholder="e.g. PHY4A9"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono uppercase tracking-wider text-slate-900 dark:text-white"
                />
                <button
                  disabled={isJoiningClass}
                  type="submit"
                  className="w-full rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                >
                  {isJoiningClass ? 'Joining…' : 'Join classroom'}
                </button>
              </form>
            </section>

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-3.5 flex items-baseline justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Enrolled classrooms</h2>
                <span className="text-xs font-mono tabular-nums text-slate-500">{classrooms.length}</span>
              </div>
              {classrooms.length === 0 ? (
                <p className="px-5 py-6 text-xs text-slate-500">You have not joined any classrooms yet.</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {classrooms.map(cls => (
                    <div key={cls.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{cls.name}</div>
                        <div className="text-xs text-slate-500 capitalize">{cls.grade} · {cls.subject}</div>
                      </div>
                      <button
                        type="button"
                        disabled={leavingClassId === cls.id}
                        onClick={async () => {
                          setLeavingClassId(cls.id);
                          await leaveClassroom(cls.id);
                          setLeavingClassId('');
                        }}
                        className="shrink-0 rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50"
                      >
                        {leavingClassId === cls.id ? 'Leaving…' : 'Leave'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* SUBJECT MASTERY TAB */}
      {activeTab === 'mastery' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {subjectStats.map(sub => (
              <section key={sub.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{sub.label}</h2>
                  <span className="font-mono text-sm tabular-nums font-semibold text-slate-700 dark:text-slate-300">{sub.pct}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div className={`h-2.5 rounded-full ${sub.barColor}`} style={{ width: `${sub.pct}%` }} />
                </div>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  {sub.done} of {sub.total} curriculum experiments completed
                </p>
                <button
                  type="button"
                  onClick={() => openSubjectLab(sub.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <span>Open {sub.label} Lab</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </section>
            ))}
          </div>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Experiment checklist</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3">Experiment</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Level</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {experiments.map(exp => {
                    const done = studentProfile.completedExperimentIds.includes(exp.id);
                    return (
                      <tr key={exp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">{exp.title}</td>
                        <td className="px-4 py-3 text-xs capitalize text-slate-600 dark:text-slate-400">{exp.subject}</td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{exp.gradeLevel}</td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                          {done ? 'Completed' : 'Not started'}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => startExperiment(exp.id)}
                            className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                          >
                            {done ? 'Practice again' : 'Start'}
                          </button>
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

      {/* HISTORY & BADGES TAB */}
      {activeTab === 'history' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          <div className="lg:col-span-8">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">Submitted lab results & teacher feedback</h2>
                <p className="text-xs text-slate-500">Your recorded practical scores and remarks from teachers</p>
              </div>
              {myRecords.length === 0 ? (
                <div className="px-5 py-10 text-center text-sm text-slate-500">
                  No submissions recorded yet. Complete any virtual lab to log your results here.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {myRecords.map(rec => (
                    <article key={rec.id} className="px-5 py-4 space-y-2">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{rec.experimentTitle}</h3>
                          <p className="text-xs text-slate-500 capitalize font-mono tabular-nums">
                            {rec.subject} · {rec.completedAt} · Attempt #{rec.attemptNumber ?? 1}
                            {typeof rec.timeOnTaskSeconds === 'number' && rec.timeOnTaskSeconds > 0
                              ? ` · ${(rec.timeOnTaskSeconds / 60).toFixed(1)}m`
                              : ''}
                            {` · ${classifyMasteryTier(getEffectiveScore(rec))}`}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="font-mono text-sm font-bold tabular-nums text-teal-700 dark:text-teal-400">
                            {typeof rec.teacherScore === 'number' ? `${rec.teacherScore}%` : `${rec.score}%`}
                          </span>
                          {typeof rec.teacherScore === 'number' && (
                            <div className="font-mono text-[10px] text-slate-400">
                              Teacher graded (Quiz: {rec.score}%)
                            </div>
                          )}
                        </div>
                      </div>
                      {rec.observations && (
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          Notes: {rec.observations}
                        </p>
                      )}
                      {rec.teacherFeedback && (
                        <p className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs text-slate-700 dark:text-slate-200">
                          Teacher feedback: {rec.teacherFeedback}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="lg:col-span-4 space-y-6">
            {outcomeSummary.topMisconceptions.length > 0 && (
              <section className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-5 space-y-3">
                <h2 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                  Concepts to review ({outcomeSummary.topMisconceptions.length})
                </h2>
                <ul className="space-y-2 text-xs text-amber-900 dark:text-amber-100">
                  {outcomeSummary.topMisconceptions.map(item => (
                    <li key={item.label} className="flex items-start justify-between gap-2">
                      <span>{item.label}</span>
                      <span className="font-mono font-semibold shrink-0">{item.count}×</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Earned skill badges</h2>
                <span className="font-mono text-xs tabular-nums text-slate-500">{studentProfile.achievements.length}</span>
              </div>
              {studentProfile.achievements.length === 0 ? (
                <p className="text-xs text-slate-500">No badges unlocked yet.</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {studentProfile.achievements.map(ach => (
                    <div key={ach.id} className="py-3 first:pt-0 last:pb-0 space-y-0.5">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">{ach.title}</div>
                      <p className="text-xs text-slate-500">{ach.description}</p>
                      {ach.unlockedAt && (
                        <p className="text-xs font-mono tabular-nums text-slate-400">Unlocked {ach.unlockedAt}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Offline sync queue</h2>
              <p className="text-xs text-slate-500">
                {offlineSyncQueue.length === 0
                  ? 'All recorded lab work is synchronized.'
                  : `${offlineSyncQueue.length} result${offlineSyncQueue.length === 1 ? '' : 's'} saved locally waiting to sync.`}
              </p>
              <button
                type="button"
                onClick={() => void handleSync()}
                disabled={offlineSyncQueue.length === 0 || isSyncing || isOfflineSimulated}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                {isSyncing ? 'Syncing…' : 'Sync now'}
              </button>
            </section>
          </div>
        </div>
      )}
    </DashboardShell>
  );
};

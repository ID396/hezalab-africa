/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  Assignment,
  Classroom,
  CohortOutcomeReport,
  Experiment,
  MasteryTier,
  OutcomeAnalyticsSummary,
  SchoolMemberSummary,
  StudentProgressRecord
} from '../types';

export const MASTERY_THRESHOLD_PCT = 80;
export const DEVELOPING_THRESHOLD_PCT = 60;

export const RETENTION_POLICY_PRINCIPLES = [
  {
    title: 'Data Minimization',
    detail:
      'HezaLab only requires full name, grade level, and school name for workspace identity. Behavioral time-on-task telemetry is minimized (stored as 0 s) by default unless explicitly opted in.'
  },
  {
    title: 'Explicit Consent & Revocation',
    detail:
      'Learners and school guardians may opt in or revoke optional time-on-task analytics at any time from Account Settings without losing access to simulations or grading.'
  },
  {
    title: 'Bounded Retention & Purge',
    detail:
      'Schools choose a retention window (90, 180, 365, or 730 days). Expired granular telemetry and closed onboarding records can be purged on demand while preserving core mastery transcripts.'
  }
] as const;

export function classifyMasteryTier(scorePct: number): MasteryTier {
  if (scorePct >= MASTERY_THRESHOLD_PCT) return 'Mastered';
  if (scorePct >= DEVELOPING_THRESHOLD_PCT) return 'Developing';
  return 'Needs Intervention';
}

export function getEffectiveScore(record: StudentProgressRecord): number {
  return typeof record.teacherScore === 'number' ? record.teacherScore : record.score;
}

/**
 * Computes learning outcome metrics across completion, multi-attempt improvement,
 * mastery attainment, time-on-task, and recurring conceptual misconceptions.
 */
export function computeOutcomeSummary(
  records: StudentProgressRecord[],
  totalExperimentsAvailable: number
): OutcomeAnalyticsSummary {
  if (records.length === 0) {
    return {
      totalAttempts: 0,
      uniqueLabsAttempted: 0,
      completionRatePct: 0,
      masteryRatePct: 0,
      avgScorePct: null,
      avgTimeOnTaskMinutes: null,
      improvementDeltaPct: null,
      topMisconceptions: []
    };
  }

  const byLab = new Map<string, StudentProgressRecord[]>();
  const misconceptionCounts = new Map<string, number>();
  let totalScore = 0;
  let timedCount = 0;
  let timedSeconds = 0;

  for (const rec of records) {
    const list = byLab.get(rec.experimentId) ?? [];
    list.push(rec);
    byLab.set(rec.experimentId, list);
    totalScore += getEffectiveScore(rec);

    if (typeof rec.timeOnTaskSeconds === 'number' && rec.timeOnTaskSeconds > 0) {
      timedCount++;
      timedSeconds += rec.timeOnTaskSeconds;
    }

    for (const tag of rec.misconceptionsDetected ?? []) {
      const cleaned = tag.trim();
      if (cleaned) {
        misconceptionCounts.set(cleaned, (misconceptionCounts.get(cleaned) ?? 0) + 1);
      }
    }
  }

  let masteredLabs = 0;
  const improvementDeltas: number[] = [];

  for (const list of byLab.values()) {
    const ordered = [...list].sort((a, b) => {
      const dateCmp = a.completedAt.localeCompare(b.completedAt);
      if (dateCmp !== 0) return dateCmp;
      return (a.attemptNumber ?? 1) - (b.attemptNumber ?? 1);
    });
    const bestScore = Math.max(...ordered.map(getEffectiveScore));
    if (bestScore >= MASTERY_THRESHOLD_PCT) masteredLabs++;

    if (ordered.length >= 2) {
      const first = getEffectiveScore(ordered[0]);
      const latest = getEffectiveScore(ordered[ordered.length - 1]);
      improvementDeltas.push(latest - first);
    }
  }

  const uniqueLabsAttempted = byLab.size;
  const completionRatePct =
    totalExperimentsAvailable > 0
      ? Math.min(100, Math.round((uniqueLabsAttempted / totalExperimentsAvailable) * 100))
      : 0;

  const topMisconceptions = [...misconceptionCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, count]) => ({ label, count }));

  return {
    totalAttempts: records.length,
    uniqueLabsAttempted,
    completionRatePct,
    masteryRatePct: Math.round((masteredLabs / uniqueLabsAttempted) * 100),
    avgScorePct: Math.round(totalScore / records.length),
    avgTimeOnTaskMinutes: timedCount > 0 ? Number((timedSeconds / timedCount / 60).toFixed(1)) : null,
    improvementDeltaPct:
      improvementDeltas.length > 0
        ? Math.round(improvementDeltas.reduce((s, d) => s + d, 0) / improvementDeltas.length)
        : null,
    topMisconceptions
  };
}

/**
 * Computes per-classroom and per-grade cohort reports for school leadership and teachers.
 */
export function computeCohortReports(params: {
  classrooms: Classroom[];
  members: SchoolMemberSummary[];
  records: StudentProgressRecord[];
  experiments: Experiment[];
  assignments: Assignment[];
}): CohortOutcomeReport[] {
  const reports: CohortOutcomeReport[] = [];

  const summarizeCohort = (
    cohortId: string,
    cohortName: string,
    cohortType: CohortOutcomeReport['cohortType'],
    studentIds: string[],
    cohortAssignments: Assignment[]
  ): CohortOutcomeReport => {
    const idSet = new Set(studentIds);
    const cohortRecords = params.records.filter(r => idSet.has(r.studentId));
    const summary = computeOutcomeSummary(cohortRecords, params.experiments.length);

    let completionRatePct = summary.completionRatePct;
    if (cohortAssignments.length > 0) {
      const assignedTotal = cohortAssignments.reduce((s, a) => s + Math.max(a.assignedCount, studentIds.length), 0);
      const completedTotal = cohortAssignments.reduce((s, a) => s + a.completedCount, 0);
      if (assignedTotal > 0) {
        completionRatePct = Math.min(100, Math.round((completedTotal / assignedTotal) * 100));
      }
    }

    return {
      cohortId,
      cohortName,
      cohortType,
      learnerCount: studentIds.length,
      completionRatePct,
      totalAttempts: summary.totalAttempts,
      avgAttemptsPerLearner:
        studentIds.length > 0 ? Number((summary.totalAttempts / studentIds.length).toFixed(1)) : 0,
      avgTimeOnTaskMinutes: summary.avgTimeOnTaskMinutes,
      masteryRatePct: summary.masteryRatePct,
      avgScorePct: summary.avgScorePct,
      improvementDeltaPct: summary.improvementDeltaPct,
      topMisconception: summary.topMisconceptions[0]?.label ?? null
    };
  };

  for (const cls of params.classrooms) {
    const studentIds = cls.memberStudentIds ?? [];
    const clsAssignments = params.assignments.filter(a => a.classroomId === cls.id && a.status !== 'draft');
    reports.push(summarizeCohort(cls.id, cls.name, 'classroom', studentIds, clsAssignments));
  }

  const gradeBuckets = new Map<string, Set<string>>();
  for (const m of params.members) {
    if (m.role !== 'student') continue;
    const label = m.gradeLevel?.trim() || 'Unspecified Grade';
    const set = gradeBuckets.get(label) ?? new Set<string>();
    set.add(m.id);
    gradeBuckets.set(label, set);
  }
  for (const [grade, idSet] of gradeBuckets.entries()) {
    const clsIdsForGrade = new Set(
      params.classrooms.filter(c => c.grade.trim() === grade).map(c => c.id)
    );
    const gradeAssignments = params.assignments.filter(
      a => clsIdsForGrade.has(a.classroomId) && a.status !== 'draft'
    );
    reports.push(summarizeCohort(`grade:${grade}`, `${grade} Cohort`, 'grade', [...idSet], gradeAssignments));
  }

  return reports;
}

export function buildCohortAnalyticsCsv(cohorts: CohortOutcomeReport[]): string {
  const esc = (v: string | number | null | undefined) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const rows = [
    [
      'Cohort Name',
      'Type',
      'Learners',
      'Completion %',
      'Total Attempts',
      'Avg Attempts / Learner',
      'Avg Time on Task (min)',
      'Mastery Rate % (>=80%)',
      'Avg Effective Score %',
      'Avg Improvement Delta %',
      'Top Misconception'
    ],
    ...cohorts.map(c => [
      c.cohortName,
      c.cohortType,
      c.learnerCount,
      `${c.completionRatePct}%`,
      c.totalAttempts,
      c.avgAttemptsPerLearner,
      c.avgTimeOnTaskMinutes ?? 'Minimized',
      `${c.masteryRatePct}%`,
      c.avgScorePct !== null ? `${c.avgScorePct}%` : '—',
      c.improvementDeltaPct !== null ? `${c.improvementDeltaPct >= 0 ? '+' : ''}${c.improvementDeltaPct}%` : '—',
      c.topMisconception ?? 'None logged'
    ])
  ];
  return rows.map(r => r.map(esc).join(',')).join('\r\n');
}

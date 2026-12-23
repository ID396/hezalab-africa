/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { EXPERIMENTS_DATA } from '../data/mockData';
import type { Classroom, SchoolMemberSummary, StudentProgressRecord } from '../types';
import {
  RETENTION_POLICY_PRINCIPLES,
  buildCohortAnalyticsCsv,
  classifyMasteryTier,
  computeCohortReports,
  computeOutcomeSummary
} from './analyticsEngine';

const sampleRecords: StudentProgressRecord[] = [
  {
    id: 'r1',
    studentId: 's1',
    studentName: 'Alice',
    experimentId: 'physics-ohms-law',
    experimentTitle: "Ohm's Law & Circuit Analysis",
    subject: 'physics',
    completedAt: '2026-12-10',
    attemptNumber: 1,
    score: 55,
    timeOnTaskSeconds: 300,
    misconceptionsDetected: ['Assuming resistance drops when voltage drops', 'Open switch current confusion'],
    observations: 'Attempt 1'
  },
  {
    id: 'r2',
    studentId: 's1',
    studentName: 'Alice',
    experimentId: 'physics-ohms-law',
    experimentTitle: "Ohm's Law & Circuit Analysis",
    subject: 'physics',
    completedAt: '2026-12-12',
    attemptNumber: 2,
    score: 85,
    teacherScore: 90,
    timeOnTaskSeconds: 420,
    misconceptionsDetected: ['Assuming resistance drops when voltage drops'],
    observations: 'Attempt 2'
  },
  {
    id: 'r3',
    studentId: 's2',
    studentName: 'Bob',
    experimentId: 'chemistry-titration',
    experimentTitle: 'Acid-Base Titration (HCl & NaOH)',
    subject: 'chemistry',
    completedAt: '2026-12-14',
    attemptNumber: 1,
    score: 65,
    timeOnTaskSeconds: 0, // Minimized / telemetry opt-out
    misconceptionsDetected: ['Assuming resistance drops when voltage drops'],
    observations: 'Attempt 1'
  }
];

describe('analyticsEngine outcome metrics and cohort reporting', () => {
  it('computes mastery tier, multi-attempt improvement, non-zero time on task, and misconception ranking', () => {
    expect(classifyMasteryTier(85)).toBe('Mastered');
    expect(classifyMasteryTier(65)).toBe('Developing');
    expect(classifyMasteryTier(45)).toBe('Needs Intervention');

    const summary = computeOutcomeSummary(sampleRecords, EXPERIMENTS_DATA.length);
    expect(summary.totalAttempts).toBe(3);
    expect(summary.uniqueLabsAttempted).toBe(2);
    // Ohm's law reached 90 (>=80 -> Mastered), Titration reached 65 (<80) => 50% mastery rate
    expect(summary.masteryRatePct).toBe(50);
    // Improvement delta on Ohm's law: teacherScore 90 - attempt1 55 = +35%
    expect(summary.improvementDeltaPct).toBe(35);
    // Zero-second minimized records are excluded from time-on-task mean: (300 + 420) / 2 / 60 = 6.0m
    expect(summary.avgTimeOnTaskMinutes).toBe(6.0);
    expect(summary.topMisconceptions[0]).toEqual({
      label: 'Assuming resistance drops when voltage drops',
      count: 3
    });
  });

  it('builds classroom and grade cohorts and exports CSV without vanity XP metrics', () => {
    const classrooms: Classroom[] = [
      {
        id: 'c1',
        name: 'S4 Physics A',
        grade: 'Senior 4 (S4)',
        subject: 'physics',
        studentCount: 2,
        averageScore: 78,
        completionRate: 50,
        memberStudentIds: ['s1', 's2']
      }
    ];
    const members: SchoolMemberSummary[] = [
      { id: 's1', fullName: 'Alice', role: 'student', requestedRole: 'student', gradeLevel: 'Senior 4 (S4)', totalXp: 300 },
      { id: 's2', fullName: 'Bob', role: 'student', requestedRole: 'student', gradeLevel: 'Senior 4 (S4)', totalXp: 150 }
    ];

    const cohorts = computeCohortReports({
      classrooms,
      members,
      records: sampleRecords,
      experiments: EXPERIMENTS_DATA,
      assignments: []
    });

    expect(cohorts).toHaveLength(2); // 1 classroom cohort + 1 grade cohort
    expect(cohorts[0].cohortType).toBe('classroom');
    expect(cohorts[0].avgAttemptsPerLearner).toBe(1.5);
    expect(cohorts[1].cohortName).toBe('Senior 4 (S4) Cohort');

    const csv = buildCohortAnalyticsCsv(cohorts);
    expect(csv).toContain('Mastery Rate % (>=80%)');
    expect(csv).toContain('Avg Improvement Delta %');
    expect(csv).toContain('Top Misconception');
    expect(csv).not.toContain('XP');
  });

  it('documents retention, consent, and data minimization policy principles', () => {
    expect(RETENTION_POLICY_PRINCIPLES.map(p => p.title)).toEqual([
      'Data Minimization',
      'Explicit Consent & Revocation',
      'Bounded Retention & Purge'
    ]);
  });
});

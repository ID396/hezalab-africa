/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import type {
  AssessmentRubric,
  Assignment,
  Classroom,
  PendingStudentOnboarding,
  RubricScoreEntry,
  StudentProgressRecord,
  UserRole
} from '../types';
import type { AiModerationStatus } from '../types/generatedLab';
import { EXPERIMENTS_DATA } from '../data/mockData';
import { parseStudentRosterCsv, SAMPLE_STUDENT_CSV } from '../utils/csvRoster';
import {
  DEFAULT_ASSESSMENT_RUBRICS,
  buildAssignmentComplianceCsv,
  buildProgressCsv,
  buildSchoolReportHtml,
  computeNextScheduleDate,
  computeRubricPercentage
} from '../utils/teacherWorkflows';

interface Actor {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  roleApproved: boolean;
  schoolName: string;
  isActive: boolean;
}

interface AiLabRow {
  id: string;
  schoolName: string;
  title: string;
  moderationStatus: AiModerationStatus;
  moderationNotes: string;
}

/**
 * Stateful cross-role simulation enforcing the exact RLS, ownership, school isolation,
 * draft visibility, due-date status, authoritative submission count, rubric grading,
 * CSV onboarding, transfer, deactivation, and AI moderation rules from Postgres.
 */
class CrossRoleLabHarness {
  actors = new Map<string, Actor>();
  classrooms = new Map<string, Classroom & { ownerId: string; schoolName: string; inviteCode: string }>();
  memberships: Array<{ classroomId: string; studentId: string }> = [];
  onboardingQueue: PendingStudentOnboarding[] = [];
  rubrics = new Map<string, AssessmentRubric>(DEFAULT_ASSESSMENT_RUBRICS.map(r => [r.id, r]));
  assignments = new Map<string, Assignment & { createdBy: string }>();
  progressRecords: StudentProgressRecord[] = [];
  submissions = new Set<string>(); // `${assignmentId}:${studentId}`
  aiLabs = new Map<string, AiLabRow>();

  registerUser(actor: Actor) {
    this.actors.set(actor.id, { ...actor });
    const pendingIdx = this.onboardingQueue.findIndex(
      q =>
        q.email.toLowerCase() === actor.email.toLowerCase() &&
        q.status === 'pending' &&
        (!actor.schoolName || actor.schoolName.toLowerCase() === q.schoolName.toLowerCase())
    );
    if (pendingIdx >= 0) {
      const queued = this.onboardingQueue[pendingIdx];
      const stored = this.actors.get(actor.id)!;
      stored.schoolName = queued.schoolName;
      if (queued.classroomId) {
        this.memberships.push({ classroomId: queued.classroomId, studentId: actor.id });
        this.syncCounts(queued.classroomId);
      }
      this.onboardingQueue[pendingIdx] = { ...queued, status: 'claimed' };
    }
  }

  private getActor(actorId: string): Actor {
    const actor = this.actors.get(actorId);
    if (!actor || !actor.isActive) {
      throw new Error('Unauthorized or deactivated account');
    }
    return actor;
  }

  createClassroom(actorId: string, name: string, grade: string, subject: Classroom['subject']) {
    const actor = this.getActor(actorId);
    if (!actor.roleApproved || !['teacher', 'school'].includes(actor.role)) {
      throw new Error('Only approved staff can create classrooms');
    }
    const id = `cls-${this.classrooms.size + 1}`;
    const inviteCode = `CLS${this.classrooms.size + 101}`;
    this.classrooms.set(id, {
      id,
      name,
      grade,
      subject,
      studentCount: 0,
      averageScore: 0,
      completionRate: 0,
      memberStudentIds: [],
      ownerId: actor.id,
      schoolName: actor.schoolName,
      inviteCode
    });
    return this.classrooms.get(id)!;
  }

  joinByInviteCode(studentId: string, inviteCode: string) {
    const student = this.getActor(studentId);
    if (student.role !== 'student' || !student.roleApproved) {
      throw new Error('Only approved student accounts can join');
    }
    const cls = [...this.classrooms.values()].find(c => c.inviteCode === inviteCode);
    if (!cls) throw new Error('Invite code not found');
    if (cls.schoolName.toLowerCase() !== student.schoolName.toLowerCase()) {
      throw new Error('This classroom invite belongs to another school');
    }
    if (!this.memberships.some(m => m.classroomId === cls.id && m.studentId === student.id)) {
      this.memberships.push({ classroomId: cls.id, studentId: student.id });
      this.syncCounts(cls.id);
    }
    return cls.id;
  }

  bulkOnboard(actorId: string, csvText: string, fallbackClassId?: string) {
    const actor = this.getActor(actorId);
    if (!actor.roleApproved || !['teacher', 'school'].includes(actor.role)) {
      throw new Error('Approved active staff required');
    }
    const parsed = parseStudentRosterCsv(csvText);
    let enrolledExisting = 0;
    let queuedPending = 0;

    for (const row of parsed.rows) {
      const targetClass =
        [...this.classrooms.values()].find(
          c =>
            c.schoolName.toLowerCase() === actor.schoolName.toLowerCase() &&
            c.name.toLowerCase() === row.classroomName.toLowerCase()
        ) ?? (fallbackClassId ? this.classrooms.get(fallbackClassId) : undefined);

      if (targetClass && targetClass.schoolName.toLowerCase() !== actor.schoolName.toLowerCase()) {
        throw new Error('Cross-school classroom denied');
      }

      const existing = [...this.actors.values()].find(
        u =>
          u.email.toLowerCase() === row.email.toLowerCase() &&
          u.role === 'student' &&
          u.isActive &&
          u.schoolName.toLowerCase() === actor.schoolName.toLowerCase()
      );
      if (existing) {
        if (targetClass && !this.memberships.some(m => m.classroomId === targetClass.id && m.studentId === existing.id)) {
          this.memberships.push({ classroomId: targetClass.id, studentId: existing.id });
          this.syncCounts(targetClass.id);
        }
        enrolledExisting++;
      } else {
        this.onboardingQueue.push({
          id: `onb-${this.onboardingQueue.length + 1}`,
          schoolName: actor.schoolName,
          classroomId: targetClass?.id ?? null,
          fullName: row.fullName,
          email: row.email,
          gradeLevel: row.gradeLevel,
          status: 'pending',
          createdAt: '2026-12-22T00:00:00Z'
        });
        queuedPending++;
      }
    }
    return { enrolledExisting, queuedPending, errors: parsed.errors };
  }

  transferStudent(actorId: string, studentId: string, fromClassId: string, toClassId: string) {
    const actor = this.getActor(actorId);
    const fromCls = this.classrooms.get(fromClassId);
    const toCls = this.classrooms.get(toClassId);
    const student = this.actors.get(studentId);
    if (!fromCls || !toCls || !student) throw new Error('Record not found');
    if (
      fromCls.schoolName.toLowerCase() !== toCls.schoolName.toLowerCase() ||
      student.schoolName.toLowerCase() !== toCls.schoolName.toLowerCase()
    ) {
      throw new Error('Transfers are only allowed within the same school');
    }
    const allowed =
      (actor.role === 'school' && actor.schoolName.toLowerCase() === toCls.schoolName.toLowerCase()) ||
      (fromCls.ownerId === actor.id && toCls.ownerId === actor.id);
    if (!allowed) throw new Error('Not authorized to transfer between these classrooms');

    this.memberships = this.memberships.filter(
      m => !(m.classroomId === fromClassId && m.studentId === studentId)
    );
    if (!this.memberships.some(m => m.classroomId === toClassId && m.studentId === studentId)) {
      this.memberships.push({ classroomId: toClassId, studentId });
    }
    this.syncCounts(fromClassId);
    this.syncCounts(toClassId);
  }

  setMemberActive(adminId: string, targetUserId: string, active: boolean) {
    const admin = this.getActor(adminId);
    const target = this.actors.get(targetUserId);
    if (admin.role !== 'school' || !admin.roleApproved) {
      throw new Error('Approved school admin required');
    }
    if (!target || target.schoolName.toLowerCase() !== admin.schoolName.toLowerCase()) {
      throw new Error('Cannot modify account from another school');
    }
    target.isActive = active;
    if (!active) {
      const affected = this.memberships.filter(m => m.studentId === targetUserId).map(m => m.classroomId);
      this.memberships = this.memberships.filter(m => m.studentId !== targetUserId);
      affected.forEach(cid => this.syncCounts(cid));
    }
  }

  moderateAiLab(teacherId: string, labId: string, status: AiModerationStatus, notes: string) {
    const teacher = this.getActor(teacherId);
    const lab = this.aiLabs.get(labId);
    if (!lab || !['teacher', 'school'].includes(teacher.role) || !teacher.roleApproved) {
      throw new Error('Unauthorized');
    }
    if (lab.schoolName.toLowerCase() !== teacher.schoolName.toLowerCase()) {
      throw new Error('Cross-school moderation blocked');
    }
    lab.moderationStatus = status;
    lab.moderationNotes = notes;
  }

  listVisibleAiLabs(viewerId: string): AiLabRow[] {
    const viewer = this.getActor(viewerId);
    return [...this.aiLabs.values()].filter(lab => {
      if (lab.schoolName.toLowerCase() !== viewer.schoolName.toLowerCase()) return false;
      if (viewer.role === 'student') return lab.moderationStatus === 'approved';
      return true;
    });
  }

  createAssignment(
    actorId: string,
    input: {
      title: string;
      classroomId: string;
      experimentId: string;
      dueDate: string;
      instructions: string;
      status: 'draft' | 'active';
      standardCode?: string;
      rubricId?: string | null;
      today?: string;
    }
  ) {
    const actor = this.getActor(actorId);
    const cls = this.classrooms.get(input.classroomId);
    if (!cls || cls.ownerId !== actor.id || !actor.roleApproved) {
      throw new Error('Only the classroom owner may create assignments');
    }
    const coreExp = EXPERIMENTS_DATA.find(e => e.id === input.experimentId);
    const aiExp = this.aiLabs.get(input.experimentId);
    if (!coreExp && (!aiExp || aiExp.moderationStatus !== 'approved')) {
      throw new Error('Assignments must reference a core experiment or an educator-approved AI lab');
    }
    const today = input.today ?? '2026-12-22';
    const memberTotal = this.memberships.filter(m => m.classroomId === cls.id).length;
    const status: Assignment['status'] =
      input.status === 'draft' ? 'draft' : input.dueDate < today ? 'overdue' : 'active';
    const id = `asg-${this.assignments.size + 1}`;
    this.assignments.set(id, {
      id,
      title: input.title,
      classroomId: cls.id,
      experimentId: input.experimentId,
      dueDate: input.dueDate,
      status,
      instructions: input.instructions,
      standardCode: input.standardCode ?? coreExp?.curriculumCode ?? '',
      rubricId: input.rubricId ?? null,
      publishedAt: status === 'draft' ? null : today,
      assignedCount: memberTotal,
      completedCount: 0,
      createdBy: actor.id
    });
    return this.assignments.get(id)!;
  }

  publishAssignment(actorId: string, assignmentId: string, today = '2026-12-22') {
    const actor = this.getActor(actorId);
    const asg = this.assignments.get(assignmentId);
    if (!asg || asg.createdBy !== actor.id) throw new Error('Unauthorized');
    asg.status = asg.dueDate < today ? 'overdue' : 'active';
    asg.publishedAt = today;
  }

  listVisibleAssignments(viewerId: string): Assignment[] {
    const viewer = this.getActor(viewerId);
    return [...this.assignments.values()].filter(asg => {
      const cls = this.classrooms.get(asg.classroomId);
      if (!cls) return false;
      if (asg.createdBy === viewer.id) return true;
      if (viewer.role === 'school' && viewer.schoolName.toLowerCase() === cls.schoolName.toLowerCase()) return true;
      return (
        asg.status !== 'draft' &&
        this.memberships.some(m => m.classroomId === cls.id && m.studentId === viewer.id)
      );
    });
  }

  submitResult(studentId: string, experimentId: string, score: number, observations: string, today = '2026-12-22') {
    const student = this.getActor(studentId);
    if (student.role !== 'student') throw new Error('Student only');
    const exp = EXPERIMENTS_DATA.find(e => e.id === experimentId);
    if (!exp) throw new Error('Unknown experiment');
    const rec: StudentProgressRecord = {
      id: `rec-${this.progressRecords.length + 1}`,
      studentId: student.id,
      studentName: student.fullName,
      experimentId,
      experimentTitle: exp.title,
      subject: exp.subject,
      completedAt: today,
      score,
      observations
    };
    this.progressRecords.push(rec);

    for (const asg of this.assignments.values()) {
      if (
        asg.experimentId === experimentId &&
        asg.status !== 'draft' &&
        this.memberships.some(m => m.classroomId === asg.classroomId && m.studentId === student.id)
      ) {
        this.submissions.add(`${asg.id}:${student.id}`);
        this.syncCounts(asg.classroomId, today);
      }
    }
    return rec;
  }

  gradeSubmission(
    teacherId: string,
    recordId: string,
    rubricId: string,
    rubricScores: RubricScoreEntry[],
    feedback: string
  ) {
    const teacher = this.getActor(teacherId);
    const rec = this.progressRecords.find(r => r.id === recordId);
    if (!rec) throw new Error('Record not found');
    const ownsStudentClass = this.memberships.some(m => {
      const cls = this.classrooms.get(m.classroomId);
      return m.studentId === rec.studentId && cls?.ownerId === teacher.id;
    });
    if (!ownsStudentClass) throw new Error('Only owning class teacher may grade submission');
    const rubric = this.rubrics.get(rubricId);
    if (!rubric) throw new Error('Rubric not found');
    rec.rubricScores = rubricScores;
    rec.teacherScore = computeRubricPercentage(rubric, rubricScores);
    rec.teacherFeedback = feedback;
    rec.gradedAt = '2026-12-22T12:00:00Z';
  }

  private syncCounts(classroomId: string, today = '2026-12-22') {
    const cls = this.classrooms.get(classroomId);
    if (!cls) return;
    const memberIds = this.memberships.filter(m => m.classroomId === classroomId).map(m => m.studentId);
    cls.studentCount = memberIds.length;
    cls.memberStudentIds = memberIds;
    for (const asg of this.assignments.values()) {
      if (asg.classroomId !== classroomId) continue;
      asg.assignedCount = memberIds.length;
      asg.completedCount = memberIds.filter(sid => this.submissions.has(`${asg.id}:${sid}`)).length;
      if (asg.status !== 'draft') {
        asg.status =
          asg.assignedCount > 0 && asg.completedCount >= asg.assignedCount
            ? 'completed'
            : asg.dueDate < today
              ? 'overdue'
              : 'active';
      }
    }
  }
}

describe('cross-role teacher, student, and school workflows', () => {
  it('enforces assignment draft/publish visibility, due dates, authoritative completion, and rubric grading across roles', () => {
    const lab = new CrossRoleLabHarness();
    lab.registerUser({
      id: 't1',
      email: 'teacher@kigaliscience.rw',
      fullName: 'Ms. Mukamana',
      role: 'teacher',
      roleApproved: true,
      schoolName: 'Kigali Science High',
      isActive: true
    });
    lab.registerUser({
      id: 's1',
      email: 'alice@kigaliscience.rw',
      fullName: 'Alice Uwimana',
      role: 'student',
      roleApproved: true,
      schoolName: 'Kigali Science High',
      isActive: true
    });
    lab.registerUser({
      id: 's_other',
      email: 'intruder@otherschool.rw',
      fullName: 'Other Student',
      role: 'student',
      roleApproved: true,
      schoolName: 'Other High School',
      isActive: true
    });
    lab.registerUser({
      id: 'adm1',
      email: 'principal@kigaliscience.rw',
      fullName: 'Principal Habimana',
      role: 'school',
      roleApproved: true,
      schoolName: 'Kigali Science High',
      isActive: true
    });

    const cls = lab.createClassroom('t1', 'S4 Physics A', 'Senior 4', 'physics');
    expect(() => lab.joinByInviteCode('s_other', cls.inviteCode)).toThrow('another school');
    lab.joinByInviteCode('s1', cls.inviteCode);

    // 1. Draft assignment must stay invisible to students until published
    const draft = lab.createAssignment('t1', {
      title: 'Draft Ohm Law Verification',
      classroomId: cls.id,
      experimentId: 'physics-ohms-law',
      dueDate: '2026-12-30',
      instructions: 'Measure voltage and current across 100 Ohm resistor.',
      status: 'draft',
      standardCode: 'REB-PHY-S4-U5',
      rubricId: 'rubric-reb-physics-experimental',
      today: '2026-12-22'
    });
    expect(lab.listVisibleAssignments('s1')).toHaveLength(0);
    expect(lab.listVisibleAssignments('t1')).toHaveLength(1);
    expect(lab.listVisibleAssignments('adm1')).toHaveLength(1);

    // 2. Publishing makes it active & visible to enrolled student
    lab.publishAssignment('t1', draft.id, '2026-12-22');
    const studentView = lab.listVisibleAssignments('s1');
    expect(studentView).toHaveLength(1);
    expect(studentView[0].status).toBe('active');
    expect(studentView[0].standardCode).toBe('REB-PHY-S4-U5');

    // Past-due assignment starts as overdue
    const overdueAsg = lab.createAssignment('t1', {
      title: 'Past Projectile Practical',
      classroomId: cls.id,
      experimentId: 'physics-projectile',
      dueDate: '2026-12-15',
      instructions: 'Verify 45 degree max range.',
      status: 'active',
      today: '2026-12-22'
    });
    expect(overdueAsg.status).toBe('overdue');

    // 3. Student submits work -> counts update authoritatively
    const submission = lab.submitResult('s1', 'physics-ohms-law', 85, 'Measured R = 100.1 Ohm across 5 trials.', '2026-12-22');
    expect(lab.assignments.get(draft.id)!.completedCount).toBe(1);
    expect(lab.assignments.get(draft.id)!.status).toBe('completed');

    // 4. Cross-role grading: student cannot grade; teacher grades with rubric
    expect(() =>
      lab.gradeSubmission('s1', submission.id, 'rubric-reb-physics-experimental', [], 'Self grade')
    ).toThrow('Only owning class teacher');

    lab.gradeSubmission(
      't1',
      submission.id,
      'rubric-reb-physics-experimental',
      [
        { criterionId: 'setup-isolation', points: 25 },
        { criterionId: 'measurements', points: 22 },
        { criterionId: 'analysis', points: 23 },
        { criterionId: 'conclusion', points: 20 }
      ],
      'Clear uncertainty propagation and linear graph slope.'
    );
    expect(submission.teacherScore).toBe(90);
    expect(submission.teacherFeedback).toContain('uncertainty propagation');
  });

  it('supports CSV bulk student onboarding, class transfer, and deactivation lifecycle', () => {
    const parsed = parseStudentRosterCsv(SAMPLE_STUDENT_CSV);
    expect(parsed.errors).toHaveLength(0);
    expect(parsed.rows).toHaveLength(3);

    const badCsv = parseStudentRosterCsv(
      'full_name,email\nValid Student,valid@school.rw\n,missingname@school.rw\nDup Student,valid@school.rw\nBad Email,not-an-email'
    );
    expect(badCsv.rows).toHaveLength(1);
    expect(badCsv.errors).toHaveLength(3);

    const lab = new CrossRoleLabHarness();
    lab.registerUser({
      id: 'adm1',
      email: 'admin@kigali.rw',
      fullName: 'Dean Mugisha',
      role: 'school',
      roleApproved: true,
      schoolName: 'Kigali College',
      isActive: true
    });
    const clsA = lab.createClassroom('adm1', 'S4 PCB Physics', 'Senior 4', 'physics');
    const clsB = lab.createClassroom('adm1', 'S5 Chemistry Lab', 'Senior 5', 'chemistry');

    // Existing learner enrolls immediately; new learner gets queued and auto-claimed on signup
    lab.registerUser({
      id: 's_existing',
      email: 'aline.uwase@school.rw',
      fullName: 'Aline Uwase',
      role: 'student',
      roleApproved: true,
      schoolName: 'Kigali College',
      isActive: true
    });

    const summary = lab.bulkOnboard(
      'adm1',
      'full_name,email,grade_level,classroom_name\nAline Uwase,aline.uwase@school.rw,Senior 4,S4 PCB Physics\nNew Student,new.learner@school.rw,Senior 4,S4 PCB Physics',
      clsA.id
    );
    expect(summary.enrolledExisting).toBe(1);
    expect(summary.queuedPending).toBe(1);
    expect(lab.classrooms.get(clsA.id)!.studentCount).toBe(1);

    // Queued learner registers -> auto-claimed & enrolled into S4 PCB Physics
    lab.registerUser({
      id: 's_new',
      email: 'new.learner@school.rw',
      fullName: 'New Student',
      role: 'student',
      roleApproved: true,
      schoolName: '',
      isActive: true
    });
    expect(lab.classrooms.get(clsA.id)!.studentCount).toBe(2);
    expect(lab.onboardingQueue[0].status).toBe('claimed');

    // Transfer student from clsA to clsB
    lab.transferStudent('adm1', 's_new', clsA.id, clsB.id);
    expect(lab.classrooms.get(clsA.id)!.studentCount).toBe(1);
    expect(lab.classrooms.get(clsB.id)!.studentCount).toBe(1);

    // Deactivating student removes membership and blocks future submissions
    lab.setMemberActive('adm1', 's_new', false);
    expect(lab.classrooms.get(clsB.id)!.studentCount).toBe(0);
    expect(() => lab.submitResult('s_new', 'physics-ohms-law', 100, 'Attempt')).toThrow('deactivated');
  });

  it('requires educator moderation before AI-generated labs are visible to students or assignable', () => {
    const lab = new CrossRoleLabHarness();
    lab.registerUser({
      id: 't1',
      email: 't1@school.rw',
      fullName: 'Teacher One',
      role: 'teacher',
      roleApproved: true,
      schoolName: 'GSO Butare',
      isActive: true
    });
    lab.registerUser({
      id: 's1',
      email: 's1@school.rw',
      fullName: 'Student One',
      role: 'student',
      roleApproved: true,
      schoolName: 'GSO Butare',
      isActive: true
    });
    const cls = lab.createClassroom('t1', 'S5 Bio', 'Senior 5', 'biology');
    lab.aiLabs.set('ai-enzyme-1', {
      id: 'ai-enzyme-1',
      schoolName: 'GSO Butare',
      title: 'Catalase Enzyme Kinetics',
      moderationStatus: 'pending_review',
      moderationNotes: ''
    });

    expect(lab.listVisibleAiLabs('s1')).toHaveLength(0);
    expect(() =>
      lab.createAssignment('t1', {
        title: 'AI Enzyme Lab',
        classroomId: cls.id,
        experimentId: 'ai-enzyme-1',
        dueDate: '2026-12-30',
        instructions: 'Run simulation.',
        status: 'active'
      })
    ).toThrow('educator-approved');

    lab.moderateAiLab('t1', 'ai-enzyme-1', 'approved', 'Verified Km/Vmax bounds and hydrogen peroxide safety note.');
    expect(lab.listVisibleAiLabs('s1')).toHaveLength(1);
    const asg = lab.createAssignment('t1', {
      title: 'AI Enzyme Lab',
      classroomId: cls.id,
      experimentId: 'ai-enzyme-1',
      dueDate: '2026-12-30',
      instructions: 'Run simulation.',
      status: 'active'
    });
    expect(asg.experimentId).toBe('ai-enzyme-1');
  });

  it('generates multi-format exports and computes recurring schedule dates', () => {
    const csv = buildProgressCsv([
      {
        id: 'r1',
        studentId: 's1',
        studentName: 'Alice Uwimana',
        experimentId: 'physics-ohms-law',
        experimentTitle: "Ohm's Law & Circuit Analysis",
        subject: 'physics',
        completedAt: '2026-12-22',
        score: 85,
        teacherScore: 90,
        observations: 'Linear I-V curve.',
        teacherFeedback: 'Well done.'
      }
    ]);
    expect(csv).toContain('Teacher Grade (%)');
    expect(csv).toContain('90');

    const compCsv = buildAssignmentComplianceCsv(
      [
        {
          id: 'a1',
          title: 'Ohm Practical',
          classroomId: 'c1',
          experimentId: 'physics-ohms-law',
          dueDate: '2026-12-30',
          status: 'active',
          instructions: 'Test R=100',
          standardCode: 'REB-PHY-S4-U5',
          assignedCount: 10,
          completedCount: 7
        }
      ],
      [{ id: 'c1', name: 'S4 Physics', grade: 'Senior 4', subject: 'physics', studentCount: 10, averageScore: 88, completionRate: 70 }],
      EXPERIMENTS_DATA
    );
    expect(compCsv).toContain('REB-PHY-S4-U5');
    expect(compCsv).toContain('70%');

    const html = buildSchoolReportHtml({
      title: 'Term 1 Lab Audit',
      schoolName: 'Kigali Science High',
      generatedAt: '2026-12-22',
      classrooms: [],
      assignments: [],
      records: [],
      experiments: EXPERIMENTS_DATA
    });
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('REB-PHY-S4-U5');

    expect(computeNextScheduleDate('weekly', new Date('2026-12-22T00:00:00Z'))).toBe('2026-12-29');
    expect(computeNextScheduleDate('monthly', new Date('2026-12-01T00:00:00Z'))).toBe('2026-12-31');
  });
});

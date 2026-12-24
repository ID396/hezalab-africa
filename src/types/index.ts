/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'student' | 'teacher' | 'school';

export type Subject = 'physics' | 'chemistry' | 'biology';

export type Difficulty = 'foundational' | 'intermediate' | 'advanced';

export interface AccountProfileDetails {
  studentInterests: Subject[];
  teacherTitle: string;
  teacherSubjects: Subject[];
  teacherCredentialReference: string;
  adminDistrict: string;
  schoolType: '' | 'primary' | 'secondary' | 'combined' | 'technical' | 'other';
  institutionRegistrationReference: string;
}

export type ScreenRoute = 
  | 'landing' 
  | 'student' 
  | 'lab' 
  | 'experiments' 
  | 'teacher' 
  | 'school' 
  | 'immersive' 
  | 'offline'
  | 'auth'
  | 'account'
  | 'admin'
  | 'ai-studio'
  | 'trust'
  | 'status'
  | 'not-found';

export type Locale = 'en' | 'rw' | 'fr' | 'sw';

export type AgeBracket = 'under_13' | '13_to_15' | '16_to_17' | '18_plus';

export interface AccessibilityPreferences {
  highContrast: boolean;
  largeText: boolean;
  reducedMotion: boolean;
  lowBandwidth: boolean;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export type SimulationType = 'deterministic' | 'ai-generated';

export type PedagogicalReviewStatus = 'educator-reviewed' | 'teacher-reviewed' | 'ai-unreviewed';

export interface MisconceptionNote {
  misconception: string;
  correction: string;
}

export interface Experiment {
  id: string;
  title: string;
  subject: Subject;
  gradeLevel: string; // e.g., "Senior 4 (S4)", "Senior 5 (S5)", "Senior 3 (S3)"
  difficulty: Difficulty;
  estimatedMinutes: number;
  curriculumCode: string; // Explicit REB / curriculum unit code e.g. "REB-PHY-S4-U5"
  curriculumRef: string; // Rwanda REB Curriculum reference
  simulationType: SimulationType;
  reviewStatus: PedagogicalReviewStatus;
  reviewedBy?: string;
  summary: string;
  learningObjectives: string[];
  equipmentList: string[];
  safetyNotes: string[];
  commonMisconceptions: MisconceptionNote[];
  instructions: string[];
  questions: QuizQuestion[];
  xpReward: number;
  featured?: boolean;
}

export interface StudentProfile {
  id: string;
  name: string;
  avatar: string;
  gradeLevel: string;
  school: string;
  streakDays: number;
  totalXp: number;
  completedExperimentIds: string[];
  achievements: Achievement[];
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  subject: Subject | 'general';
  unlockedAt?: string;
  icon: string;
}

export interface RubricCriterion {
  id: string;
  label: string;
  maxPoints: number;
  description: string;
}

export interface AssessmentRubric {
  id: string;
  schoolName: string;
  ownerId: string;
  title: string;
  subject: Subject;
  standardCode: string;
  criteria: RubricCriterion[];
  maxPoints: number;
  createdAt: string;
}

export interface RubricScoreEntry {
  criterionId: string;
  points: number;
}

export interface Assignment {
  id: string;
  title: string;
  classroomId: string;
  experimentId: string;
  dueDate: string;
  status: 'draft' | 'active' | 'completed' | 'overdue';
  instructions: string;
  standardCode?: string;
  rubricId?: string | null;
  publishedAt?: string | null;
  assignedCount: number;
  completedCount: number;
}

export interface StudentProgressRecord {
  id: string;
  studentId: string;
  studentName: string;
  experimentId: string;
  experimentTitle: string;
  subject: Subject;
  completedAt: string;
  score: number;
  teacherScore?: number | null;
  rubricScores?: RubricScoreEntry[] | null;
  gradedAt?: string | null;
  attemptNumber?: number;
  xpAwarded?: boolean;
  timeOnTaskSeconds?: number;
  misconceptionsDetected?: string[];
  observations: string;
  teacherFeedback?: string;
}

export type MasteryTier = 'Mastered' | 'Developing' | 'Needs Intervention';

export interface OutcomeAnalyticsSummary {
  totalAttempts: number;
  uniqueLabsAttempted: number;
  completionRatePct: number;
  masteryRatePct: number;
  avgScorePct: number | null;
  avgTimeOnTaskMinutes: number | null;
  improvementDeltaPct: number | null;
  topMisconceptions: Array<{ label: string; count: number }>;
}

export interface CohortOutcomeReport {
  cohortId: string;
  cohortName: string;
  cohortType: 'classroom' | 'grade';
  learnerCount: number;
  completionRatePct: number;
  totalAttempts: number;
  avgAttemptsPerLearner: number;
  avgTimeOnTaskMinutes: number | null;
  masteryRatePct: number;
  avgScorePct: number | null;
  improvementDeltaPct: number | null;
  topMisconception: string | null;
}

export interface PrivacyPreferences {
  analyticsConsent: boolean;
  analyticsConsentAt: string | null;
  telemetryMinimized: boolean;
  dataRetentionDays: 90 | 180 | 365 | 730;
  ageBracket?: AgeBracket;
  guardianConsentConfirmed?: boolean;
}

export interface SchoolDataPolicy {
  schoolName: string;
  retentionDays: 90 | 180 | 365 | 730;
  requireGuardianConsentUnder16: boolean;
  minimizeStudentTelemetry: boolean;
  updatedAt?: string;
}

export interface PendingStudentOnboarding {
  id: string;
  schoolName: string;
  classroomId: string | null;
  fullName: string;
  email: string;
  gradeLevel: string;
  status: 'pending' | 'claimed' | 'deactivated';
  createdAt: string;
}

export interface ReportSchedule {
  id: string;
  schoolName: string;
  title: string;
  reportType: 'progress_summary' | 'assignment_compliance' | 'standards_mastery';
  frequency: 'weekly' | 'biweekly' | 'monthly';
  dayOfWeek: string;
  recipientEmail: string;
  classroomId?: string | null;
  isActive: boolean;
  lastRunAt?: string | null;
  nextRunAt: string;
}

export interface Classroom {
  id: string;
  name: string;
  grade: string;
  subject: Subject;
  studentCount: number;
  averageScore: number;
  completionRate: number;
  memberStudentIds?: string[];
}

export interface VRDevice {
  id: string;
  name: string;
  type: 'Meta Quest 2' | 'Pico Neo 3' | 'Google Cardboard / Mobile AR' | 'Computer Workstation';
  serial: string;
  batteryPct: number;
  status: 'available' | 'in-use' | 'charging' | 'maintenance';
  room: string;
  assignedStudent?: string;
}

export interface OfflinePackage {
  id: string;
  title: string;
  subject: Subject;
  sizeMb: number;
  isDownloaded: boolean;
  experimentsCount: number;
  lastUpdated: string;
}

export interface SchoolBranding {
  schoolName: string;
  displayName: string;
  logoUrl: string;
  primaryColor: string;
  updatedAt?: string;
}

export interface SchoolMemberSummary {
  id: string;
  fullName: string;
  role: UserRole;
  requestedRole: UserRole;
  gradeLevel: string;
  totalXp: number;
  isActive?: boolean;
}

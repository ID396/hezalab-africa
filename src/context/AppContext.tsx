import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  UserRole,
  ScreenRoute,
  Subject,
  AccountProfileDetails,
  Experiment,
  StudentProfile,
  Classroom,
  Assignment,
  StudentProgressRecord,
  VRDevice,
  OfflinePackage,
  SchoolMemberSummary,
  AssessmentRubric,
  RubricScoreEntry,
  PendingStudentOnboarding,
  ReportSchedule,
  PrivacyPreferences,
  SchoolBranding,
  SchoolDataPolicy,
  Locale,
  AgeBracket,
  AccessibilityPreferences
} from '../types';
import { EXPERIMENTS_DATA, INITIAL_OFFLINE_PACKAGES } from '../data/mockData';
import type { AiModerationStatus, GeneratedLabPackage } from '../types/generatedLab';
import { DEFAULT_ASSESSMENT_RUBRICS, computeNextScheduleDate } from '../utils/teacherWorkflows';
import type { CsvRosterRow } from '../utils/csvRoster';
import {
  mergeOfflineSyncQueues,
  readStoredValue,
  readStoredValueSafe,
  writeStoredValue
} from '../utils/storage';
import {
  countCachedPackAssets,
  evictSubjectCache,
  prefetchSubjectModules
} from '../utils/offlineCache';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const experimentModuleLoaders = import.meta.glob('../components/experiments/**/*.tsx');

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'info' | 'warning';
}

interface ProfileRow {
  id: string;
  full_name: string;
  role: UserRole;
  requested_role: UserRole;
  role_approved: boolean;
  is_active?: boolean;
  grade_level: string;
  school_name: string;
  student_interests: Subject[];
  teacher_title: string;
  teacher_subjects: Subject[];
  teacher_credential_reference: string;
  admin_district: string;
  school_type: AccountProfileDetails['schoolType'];
  institution_registration_reference: string;
  total_xp: number;
  streak_days: number;
  analytics_consent?: boolean;
  analytics_consent_at?: string | null;
  telemetry_minimized?: boolean;
  data_retention_days?: 90 | 180 | 365 | 730;
  age_bracket?: AgeBracket;
  guardian_consent_confirmed?: boolean;
  preferred_locale?: Locale;
}

interface OnboardingDetails {
  fullName: string;
  requestedRole: UserRole;
  gradeLevel: string;
  schoolName: string;
}

interface SignUpDetails extends OnboardingDetails {
  email: string;
  password: string;
  ageBracket?: AgeBracket;
  guardianConsentConfirmed?: boolean;
}

interface AppContextType {
  role: UserRole;
  requestedRole: UserRole;
  setRequestedRole: (role: UserRole) => void;
  isAuthenticated: boolean;
  isPlatformAdmin: boolean;
  needsOnboarding: boolean;
  isPasswordRecovery: boolean;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  dataLoading: boolean;
  dataError: string | null;
  supabaseConfigured: boolean;
  accountEmail: string;
  signIn: (email: string, password: string) => Promise<UserRole>;
  signInWithGoogle: () => Promise<void>;
  signUp: (details: SignUpDetails) => Promise<boolean>;
  completeOnboarding: (details: OnboardingDetails) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  signOut: () => Promise<void>;
  route: ScreenRoute;
  setRoute: (route: ScreenRoute) => void;
  selectedExperimentId: string;
  setSelectedExperimentId: (id: string) => void;
  selectedSubject: Subject;
  setSelectedSubject: (subject: Subject) => void;
  openSubjectLab: (subject: Subject) => void;
  experiments: Experiment[];
  generatedLabs: GeneratedLabPackage[];
  addGeneratedLab: (lab: GeneratedLabPackage) => void;
  moderateGeneratedLab: (
    labId: string,
    status: AiModerationStatus,
    notes?: string,
    updatedPackage?: GeneratedLabPackage
  ) => Promise<boolean>;
  removeGeneratedLab: (labId: string) => void;
  studentProfile: StudentProfile;
  accountProfileDetails: AccountProfileDetails;
  classrooms: Classroom[];
  assignments: Assignment[];
  rubrics: AssessmentRubric[];
  onboardingQueue: PendingStudentOnboarding[];
  reportSchedules: ReportSchedule[];
  studentProgress: StudentProgressRecord[];
  vrDevices: VRDevice[];
  schoolMembers: SchoolMemberSummary[];
  offlinePackages: OfflinePackage[];
  isOfflineSimulated: boolean;
  offlineSyncQueue: StudentProgressRecord[];
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  toasts: Toast[];
  showToast: (message: string, type?: 'success' | 'info' | 'warning') => void;
  completeExperiment: (
    experimentId: string,
    score: number,
    observations: string,
    telemetry?: { timeOnTaskSeconds?: number; misconceptionsDetected?: string[] }
  ) => void;
  privacyPreferences: PrivacyPreferences;
  schoolDataPolicy: SchoolDataPolicy | null;
  schoolBranding: SchoolBranding | null;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  accessibility: AccessibilityPreferences;
  updateAccessibility: (patch: Partial<AccessibilityPreferences>) => void;
  updatePrivacyPreferences: (prefs: Partial<PrivacyPreferences>) => Promise<boolean>;
  exportMyAccountData: () => Promise<Record<string, unknown> | null>;
  deleteMyAccount: () => Promise<boolean>;
  updateSchoolDataPolicy: (policy: Omit<SchoolDataPolicy, 'schoolName' | 'updatedAt'>) => Promise<boolean>;
  updateSchoolBranding: (branding: Omit<SchoolBranding, 'schoolName' | 'updatedAt'>) => Promise<boolean>;
  offboardSchool: (schoolName: string) => Promise<Record<string, unknown> | null>;
  runSchoolRetentionCleanup: () => Promise<{ minimizedTelemetryRecords: number; purgedOnboardingRows: number } | null>;
  createAssignment: (
    newAssignment: Omit<Assignment, 'id' | 'status' | 'assignedCount' | 'completedCount'> & {
      status?: Assignment['status'];
    }
  ) => Promise<boolean>;
  updateAssignment: (
    assignmentId: string,
    details: {
      title: string;
      experimentId: string;
      dueDate: string;
      instructions: string;
      status: Assignment['status'];
      standardCode?: string;
      rubricId?: string | null;
    }
  ) => Promise<boolean>;
  deleteAssignment: (assignmentId: string) => Promise<boolean>;
  createRubric: (
    rubric: Omit<AssessmentRubric, 'id' | 'schoolName' | 'ownerId' | 'createdAt'>
  ) => Promise<boolean>;
  deleteRubric: (rubricId: string) => Promise<boolean>;
  bulkOnboardStudents: (
    rows: CsvRosterRow[],
    fallbackClassroomId?: string
  ) => Promise<{ enrolledExisting: number; queuedPending: number } | null>;
  updateOnboardingStatus: (queueId: string, status: PendingStudentOnboarding['status']) => Promise<boolean>;
  transferClassroomMember: (
    studentId: string,
    fromClassroomId: string,
    toClassroomId: string
  ) => Promise<boolean>;
  setSchoolMemberActive: (userId: string, active: boolean) => Promise<boolean>;
  createReportSchedule: (
    schedule: Omit<ReportSchedule, 'id' | 'schoolName' | 'lastRunAt' | 'nextRunAt'>
  ) => Promise<boolean>;
  toggleReportSchedule: (scheduleId: string, isActive: boolean) => Promise<boolean>;
  markReportScheduleRan: (scheduleId: string) => Promise<void>;
  deleteReportSchedule: (scheduleId: string) => Promise<boolean>;
  createClassroom: (details: { name: string; grade: string; subject: Subject }) => Promise<boolean>;
  updateClassroom: (classroomId: string, details: { name: string; grade: string; subject: Subject }) => Promise<boolean>;
  deleteClassroom: (classroomId: string) => Promise<boolean>;
  removeClassroomMember: (classroomId: string, studentId: string) => Promise<boolean>;
  leaveClassroom: (classroomId: string) => Promise<boolean>;
  joinClassroom: (inviteCode: string) => Promise<boolean>;
  getClassroomInviteCode: (classroomId: string) => Promise<string>;
  updateAccount: (details: { fullName: string; gradeLevel: string } & AccountProfileDetails) => Promise<boolean>;
  updateProgressFeedback: (
    recordId: string,
    feedback: string,
    grading?: { teacherScore?: number | null; rubricScores?: RubricScoreEntry[] | null }
  ) => Promise<boolean>;
  toggleDeviceStatus: (deviceId: string) => void;
  registerDevice: (device: { name: string; type: VRDevice['type']; serial: string; room: string; batteryPct: number }) => Promise<boolean>;
  updateDevice: (deviceId: string, updates: { name?: string; type?: VRDevice['type']; serial?: string; room?: string; batteryPct?: number; status?: VRDevice['status']; assignedStudent?: string | null }) => Promise<boolean>;
  deleteDevice: (deviceId: string) => Promise<boolean>;
  togglePackageDownload: (packageId: string) => void;
  downloadAllOfflinePackages: () => Promise<void>;
  syncOfflineData: () => Promise<void>;
  reloadAppData: () => Promise<void>;
  startExperiment: (experimentId: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const getAuthRedirectUrl = (): string => {
  const configuredOrigin = (import.meta.env.VITE_AUTH_REDIRECT_ORIGIN as string | undefined)?.trim();
  const origin = configuredOrigin ? configuredOrigin.replace(/\/+$/, '') : window.location.origin;
  return `${origin}/auth`;
};

const readAuthCallbackError = (): string | null => {
  if (typeof window === 'undefined') return null;
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const message =
    searchParams.get('error_description') ||
    hashParams.get('error_description') ||
    searchParams.get('error') ||
    hashParams.get('error');
  return message ? message.trim() : null;
};

const isKnownExperimentId = (experimentId: string | undefined): boolean => {
  if (!experimentId) return false;
  if (EXPERIMENTS_DATA.some(experiment => experiment.id === experimentId)) return true;
  const savedLabs = readStoredValue<GeneratedLabPackage[]>('hezalab_generated_labs', []);
  return savedLabs.some(lab => lab.id === experimentId);
};

const getRouteFromLocation = (): ScreenRoute => {
  const [path, experimentId] = window.location.pathname.split('/').filter(Boolean);
  const routes: ScreenRoute[] = [
    'landing', 'student', 'lab', 'experiments', 'teacher', 'school',
    'immersive', 'offline', 'auth', 'account', 'admin', 'ai-studio', 'trust', 'status', 'not-found'
  ];
  if (!path) return 'landing';
  if (path === 'lab' && experimentId) {
    if (isKnownExperimentId(experimentId)) {
      return 'lab';
    }
    return 'not-found';
  }
  return routes.includes(path as ScreenRoute) ? (path as ScreenRoute) : 'not-found';
};

const makeStudentProfile = (profile: ProfileRow, records: StudentProgressRecord[]): StudentProfile => ({
  id: profile.id,
  name: profile.full_name || 'Student',
  avatar: '',
  gradeLevel: profile.grade_level,
  school: profile.school_name,
  streakDays: profile.streak_days,
  totalXp: profile.total_xp,
  completedExperimentIds: [...new Set(
    records.filter(record => record.studentId === profile.id).map(record => record.experimentId)
  )],
  achievements: [
    ...(new Set(records.filter(record => record.studentId === profile.id).map(record => record.experimentId)).size > 0
      ? [{
          id: 'first-investigation',
          title: 'First Investigation',
          description: 'Completed your first virtual practical.',
          subject: 'general' as const,
          unlockedAt: records.find(record => record.studentId === profile.id)?.completedAt,
          icon: 'FlaskConical'
        }]
      : []),
    ...(records.some(record => record.studentId === profile.id && record.score >= 90)
      ? [{
          id: 'precision-investigator',
          title: 'Precision Investigator',
          description: 'Scored 90% or higher on a practical assessment.',
          subject: 'general' as const,
          unlockedAt: records.find(record => record.studentId === profile.id && record.score >= 90)?.completedAt,
          icon: 'Award'
        }]
      : []),
    ...(new Set(records.filter(record => record.studentId === profile.id).map(record => record.subject)).size === 3
      ? [{
          id: 'three-subject-explorer',
          title: 'Three-Subject Explorer',
          description: 'Recorded practical results in physics, chemistry, and biology.',
          subject: 'general' as const,
          unlockedAt: records[0]?.completedAt,
          icon: 'Sparkles'
        }]
      : [])
  ]
});

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(() => readAuthCallbackError());
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    (window.location.hash.includes('type=recovery') || window.location.search.includes('type=recovery'))
  );
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [roleRequest, setRoleRequest] = useState<UserRole>('student');
  const [route, setRouteState] = useState<ScreenRoute>(() =>
    typeof window === 'undefined' ? 'landing' : getRouteFromLocation()
  );
  const [selectedExperimentId, setSelectedExperimentId] = useState<string>(() => {
    if (typeof window === 'undefined') return 'physics-ohms-law';
    const experimentId = window.location.pathname.split('/').filter(Boolean)[1];
    return isKnownExperimentId(experimentId)
      ? experimentId!
      : 'physics-ohms-law';
  });
  const [selectedSubject, setSelectedSubject] = useState<Subject>('physics');
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    readStoredValue<'light' | 'dark'>('hezalab_theme', 'light')
  );
  const [locale, setLocaleState] = useState<Locale>(() =>
    readStoredValue<Locale>('hezalab_locale', 'en')
  );
  const [accessibility, setAccessibility] = useState<AccessibilityPreferences>(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const navConn =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
        : undefined;
    const saveData = Boolean(
      navConn?.saveData || navConn?.effectiveType === '2g' || navConn?.effectiveType === 'slow-2g'
    );
    return readStoredValue<AccessibilityPreferences>('hezalab_accessibility_v1', {
      highContrast: false,
      largeText: false,
      reducedMotion: prefersReduced,
      lowBandwidth: saveData
    });
  });

  useEffect(() => {
    document.documentElement.lang = locale;
    writeStoredValue('hezalab_locale', locale);
  }, [locale]);

  useEffect(() => {
    const root = document.documentElement;
    if (accessibility.highContrast) root.dataset.contrast = 'high';
    else delete root.dataset.contrast;
    if (accessibility.largeText) root.dataset.textSize = 'large';
    else delete root.dataset.textSize;
    if (accessibility.reducedMotion) root.dataset.reducedMotion = 'true';
    else delete root.dataset.reducedMotion;
    writeStoredValue('hezalab_accessibility_v1', accessibility);
  }, [accessibility]);

  const setLocale = useCallback(
    (nextLocale: Locale) => {
      setLocaleState(nextLocale);
      if (supabase && session?.user) {
        void supabase.from('profiles').update({ preferred_locale: nextLocale }).eq('id', session.user.id);
      }
    },
    [session?.user]
  );

  const updateAccessibility = useCallback((patch: Partial<AccessibilityPreferences>) => {
    setAccessibility(prev => ({ ...prev, ...patch }));
  }, []);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [rubrics, setRubrics] = useState<AssessmentRubric[]>(DEFAULT_ASSESSMENT_RUBRICS);
  const [onboardingQueue, setOnboardingQueue] = useState<PendingStudentOnboarding[]>([]);
  const [reportSchedules, setReportSchedules] = useState<ReportSchedule[]>([]);
  const [schoolDataPolicy, setSchoolDataPolicy] = useState<SchoolDataPolicy | null>(null);
  const [schoolBranding, setSchoolBranding] = useState<SchoolBranding | null>(null);
  const [studentProgress, setStudentProgress] = useState<StudentProgressRecord[]>([]);
  const [vrDevices, setVrDevices] = useState<VRDevice[]>([]);
  const [schoolMembers, setSchoolMembers] = useState<SchoolMemberSummary[]>([]);
  const [offlinePackages, setOfflinePackages] = useState<OfflinePackage[]>(() =>
    readStoredValue('hezalab_offline_packages_v2', INITIAL_OFFLINE_PACKAGES.map(item => ({ ...item, isDownloaded: false })))
  );
  const [offlineSyncQueue, setOfflineSyncQueue] = useState<StudentProgressRecord[]>(() =>
    []
  );
  const activeUserIdRef = useRef<string | null>(null);
  const initialLoadStartedRef = useRef<string | null>(null);
  const [isOfflineSimulated, setIsOfflineSimulated] = useState<boolean>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine
  );
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [generatedLabs, setGeneratedLabs] = useState<GeneratedLabPackage[]>(() =>
    readStoredValue<GeneratedLabPackage[]>('hezalab_generated_labs', [])
  );

  const addGeneratedLab = useCallback((lab: GeneratedLabPackage) => {
    const normalized: GeneratedLabPackage = {
      ...lab,
      moderationStatus:
        lab.moderationStatus ??
        (lab.reviewStatus === 'teacher-reviewed' ? 'approved' : 'pending_review')
    };
    setGeneratedLabs(prev => {
      const next = [normalized, ...prev.filter(item => item.id !== normalized.id)].slice(0, 25);
      writeStoredValue('hezalab_generated_labs', next);
      return next;
    });
    if (supabase && session?.user && profile?.school_name?.trim()) {
      void supabase
        .from('ai_generated_labs')
        .upsert(
          {
            id: normalized.id,
            school_name: profile.school_name,
            created_by: session.user.id,
            title: normalized.title,
            subject: normalized.subject,
            grade_level: normalized.gradeLevel,
            curriculum_ref: normalized.curriculumRef,
            package_json: normalized,
            moderation_status: normalized.moderationStatus ?? 'pending_review',
            moderation_notes: normalized.moderationNotes ?? '',
            moderated_by_name: normalized.reviewedBy ?? ''
          },
          { onConflict: 'id' }
        );
    }
  }, [profile?.school_name, session?.user]);

  const moderateGeneratedLab = useCallback(
    async (
      labId: string,
      status: AiModerationStatus,
      notes = '',
      updatedPackage?: GeneratedLabPackage
    ): Promise<boolean> => {
      const current = updatedPackage ?? generatedLabs.find(item => item.id === labId);
      if (!current) return false;
      const reviewStatus = status === 'approved' ? 'teacher-reviewed' : 'ai-unreviewed';
      const reviewerName = profile?.full_name || 'Educator';
      const nowIso = new Date().toISOString();
      const nextLab: GeneratedLabPackage = {
        ...current,
        reviewStatus,
        moderationStatus: status,
        moderationNotes: notes.trim(),
        reviewedBy: status === 'pending_review' ? undefined : reviewerName,
        reviewedAt: status === 'pending_review' ? undefined : nowIso
      };

      setGeneratedLabs(prev => {
        const next = prev.map(item => (item.id === labId ? nextLab : item));
        writeStoredValue('hezalab_generated_labs', next);
        return next;
      });

      if (supabase && session?.user) {
        const { error } = await supabase
          .from('ai_generated_labs')
          .upsert(
            {
              id: nextLab.id,
              school_name: profile?.school_name ?? '',
              created_by: session.user.id,
              title: nextLab.title,
              subject: nextLab.subject,
              grade_level: nextLab.gradeLevel,
              curriculum_ref: nextLab.curriculumRef,
              package_json: nextLab,
              moderation_status: status,
              moderation_notes: notes.trim(),
              moderated_by: session.user.id,
              moderated_by_name: reviewerName,
              moderated_at: nowIso
            },
            { onConflict: 'id' }
          );
        if (error) {
          showToast(`Saved locally; remote moderation sync deferred (${error.message}).`, 'info');
        }
      }

      showToast(
        status === 'approved'
          ? `Approved "${nextLab.title}" for classroom delivery.`
          : status === 'changes_requested'
            ? `Requested revisions on "${nextLab.title}".`
            : status === 'rejected'
              ? `Rejected "${nextLab.title}".`
              : `Returned "${nextLab.title}" to moderation queue.`,
        status === 'approved' ? 'success' : 'info'
      );
      return true;
    },
    [generatedLabs, profile?.full_name, profile?.school_name, session?.user]
  );

  const removeGeneratedLab = useCallback((labId: string) => {
    setGeneratedLabs(prev => {
      const next = prev.filter(item => item.id !== labId);
      writeStoredValue('hezalab_generated_labs', next);
      return next;
    });
    if (supabase && session?.user) {
      void supabase.from('ai_generated_labs').delete().eq('id', labId);
    }
  }, [session?.user]);

  const allExperiments = useMemo<Experiment[]>(() => {
    const mapped: Experiment[] = generatedLabs.map(lab => ({
      id: lab.id,
      title: lab.title,
      subject: lab.subject,
      gradeLevel: lab.gradeLevel,
      difficulty: lab.difficulty,
      estimatedMinutes: lab.estimatedMinutes,
      curriculumCode: 'AI-DRAFT',
      curriculumRef: lab.curriculumRef,
      simulationType: 'ai-generated',
      reviewStatus: lab.reviewStatus ?? 'ai-unreviewed',
      reviewedBy: lab.reviewedBy,
      summary: lab.summary,
      learningObjectives: lab.learningObjectives,
      equipmentList: lab.equipmentList,
      safetyNotes: lab.safetyNotes ?? [],
      commonMisconceptions: lab.commonMisconceptions ?? [],
      instructions: lab.instructions,
      questions: lab.questions,
      xpReward: lab.xpReward
    }));
    return [...EXPERIMENTS_DATA, ...mapped];
  }, [generatedLabs]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const showToast = (message: string, type: Toast['type'] = 'success') => {
    const id = crypto.randomUUID();
    setToasts(current => [...current, { id, message, type }]);
    window.setTimeout(() => setToasts(current => current.filter(toast => toast.id !== id)), 4000);
  };

  const clearPrivateData = useCallback(() => {
      setProfile(null);
    setClassrooms([]);
    setAssignments([]);
    setRubrics(DEFAULT_ASSESSMENT_RUBRICS);
    setOnboardingQueue([]);
    setReportSchedules([]);
    setSchoolDataPolicy(null);
    setSchoolBranding(null);
    setStudentProgress([]);
    setVrDevices([]);
    setSchoolMembers([]);
    setOfflineSyncQueue([]);
  }, []);

  const loadAuthenticatedData = useCallback(async (userId: string) => {
    if (!supabase || activeUserIdRef.current !== userId) return;
    setDataLoading(true);
    setDataError(null);
    try {
      const [profileResult, classroomResult, assignmentResult, progressResult, deviceResult, memberResult] =
        await Promise.all([
          supabase.from('profiles').select('*').eq('id', userId).single(),
          supabase.from('classrooms').select('id,name,grade,subject,owner_id,school_name').order('created_at', { ascending: false }),
          supabase.from('assignments').select('*').order('due_date', { ascending: true }),
          supabase.from('progress_records').select('*').order('completed_at', { ascending: false }),
          supabase.from('vr_devices').select('id,name,type,serial,battery_pct,status,room,assigned_student,owner_id').order('created_at', { ascending: false }),
          supabase.from('classroom_members').select('classroom_id,student_id')
        ]);

      const resultErrors = [profileResult, classroomResult, assignmentResult, progressResult, deviceResult, memberResult]
        .map(result => result.error)
        .filter(Boolean);
      if (resultErrors.length) throw resultErrors[0];
      if (activeUserIdRef.current !== userId) return;

      const profileRow = profileResult.data as ProfileRow;
      const records: StudentProgressRecord[] = (progressResult.data ?? []).map((row: Record<string, unknown>) => ({
        id: String(row.id),
        studentId: String(row.student_id),
        studentName: '',
        experimentId: String(row.experiment_id),
        experimentTitle: String(row.experiment_title),
        subject: row.subject as Subject,
        completedAt: String(row.completed_at),
        score: Number(row.score),
        teacherScore: typeof row.teacher_score === 'number' ? row.teacher_score : null,
        rubricScores: Array.isArray(row.rubric_scores) ? (row.rubric_scores as RubricScoreEntry[]) : null,
        gradedAt: typeof row.graded_at === 'string' ? row.graded_at : null,
        attemptNumber: typeof row.attempt_number === 'number' ? row.attempt_number : 1,
        xpAwarded: typeof row.xp_awarded === 'boolean' ? row.xp_awarded : undefined,
        timeOnTaskSeconds: typeof row.time_on_task_seconds === 'number' ? row.time_on_task_seconds : 0,
        misconceptionsDetected: Array.isArray(row.misconceptions_detected)
          ? (row.misconceptions_detected as string[])
          : [],
        observations: String(row.observations ?? ''),
        teacherFeedback: typeof row.teacher_feedback === 'string' ? row.teacher_feedback : undefined
      }));
      const studentIds = [...new Set([
        ...records.map(record => record.studentId),
        ...(memberResult.data ?? []).map(member => member.student_id)
      ])];
      const profileNamesResult = studentIds.length
        ? await supabase.from('profiles').select('id,full_name,role,requested_role,grade_level,total_xp').in('id', studentIds)
        : { data: [], error: null };
      if (profileNamesResult.error) throw profileNamesResult.error;

      let directoryRows: Array<{
        id: string;
        full_name: string;
        role: UserRole;
        requested_role: UserRole;
        grade_level: string;
        total_xp: number;
        is_active?: boolean;
      }> = (profileNamesResult.data ?? []) as Array<{
        id: string;
        full_name: string;
        role: UserRole;
        requested_role: UserRole;
        grade_level: string;
        total_xp: number;
        is_active?: boolean;
      }>;

      if (profileRow.role === 'school' && profileRow.school_name.trim()) {
        const schoolProfilesResult = await supabase
          .from('profiles')
          .select('id,full_name,role,requested_role,grade_level,total_xp,is_active')
          .eq('school_name', profileRow.school_name)
          .order('full_name', { ascending: true });
        if (!schoolProfilesResult.error && schoolProfilesResult.data) {
          const byId = new Map<string, (typeof directoryRows)[number]>();
          for (const item of directoryRows) byId.set(item.id, item);
          for (const item of schoolProfilesResult.data as typeof directoryRows) byId.set(item.id, item);
          directoryRows = [...byId.values()];
        } else {
          const fallbackSchoolProfiles = await supabase
            .from('profiles')
            .select('id,full_name,role,requested_role,grade_level,total_xp')
            .eq('school_name', profileRow.school_name)
            .order('full_name', { ascending: true });
          if (!fallbackSchoolProfiles.error && fallbackSchoolProfiles.data) {
            const byId = new Map<string, (typeof directoryRows)[number]>();
            for (const item of directoryRows) byId.set(item.id, item);
            for (const item of fallbackSchoolProfiles.data as typeof directoryRows) byId.set(item.id, item);
            directoryRows = [...byId.values()];
          }
        }
      }

      const studentNames = new Map(directoryRows.map(row => [row.id, row.full_name]));
      records.forEach(record => {
        record.studentName = studentNames.get(record.studentId) ?? 'Student';
      });
      setSchoolMembers(directoryRows.map(row => ({
        id: row.id,
        fullName: row.full_name || 'Member',
        role: row.role,
        requestedRole: row.requested_role,
        gradeLevel: row.grade_level,
        totalXp: row.total_xp,
        isActive: row.is_active ?? true
      })));
      const memberCounts = new Map<string, number>();
      const memberIds = new Map<string, string[]>();
      for (const member of memberResult.data ?? []) {
        memberCounts.set(member.classroom_id, (memberCounts.get(member.classroom_id) ?? 0) + 1);
        memberIds.set(member.classroom_id, [
          ...(memberIds.get(member.classroom_id) ?? []),
          member.student_id
        ]);
      }

      setProfile(profileRow);
      setOfflineSyncQueue(readStoredValue(`hezalab_offline_sync_queue_${userId}`, []));
      setStudentProgress(records);
      setClassrooms((classroomResult.data ?? []).map(row => {
        const ids = memberIds.get(row.id) ?? [];
        const classRecords = records.filter(record => ids.includes(record.studentId));
        const averageScore = classRecords.length
          ? Math.round(classRecords.reduce((sum, record) => sum + (record.teacherScore ?? record.score), 0) / classRecords.length)
          : 0;
        const classAssignments = (assignmentResult.data ?? []).filter(assignment => assignment.classroom_id === row.id);
        const assignedCount = classAssignments.reduce((sum, assignment) => sum + Number(assignment.assigned_count), 0);
        const completedCount = classAssignments.reduce((sum, assignment) => sum + Number(assignment.completed_count), 0);
        return {
          id: row.id,
          name: row.name,
          grade: row.grade,
          subject: row.subject as Subject,
          studentCount: memberCounts.get(row.id) ?? 0,
          averageScore,
          completionRate: assignedCount ? Math.round((completedCount / assignedCount) * 100) : 0,
          memberStudentIds: ids
        };
      }));
      setAssignments((assignmentResult.data ?? []).map((row: Record<string, unknown>) => ({
        id: String(row.id),
        title: String(row.title),
        classroomId: String(row.classroom_id),
        experimentId: String(row.experiment_id),
        dueDate: String(row.due_date),
        status: row.status === 'active' && String(row.due_date) < new Date().toISOString().slice(0, 10)
          ? 'overdue'
          : (row.status as Assignment['status']),
        instructions: String(row.instructions ?? ''),
        standardCode: typeof row.standard_code === 'string' ? row.standard_code : undefined,
        rubricId: typeof row.rubric_id === 'string' ? row.rubric_id : null,
        publishedAt: typeof row.published_at === 'string' ? row.published_at : null,
        assignedCount: Number(row.assigned_count ?? 0),
        completedCount: Number(row.completed_count ?? 0)
      })));
      setVrDevices((deviceResult.data ?? []).map(row => ({
        id: row.id,
        name: row.name,
        type: row.type as VRDevice['type'],
        serial: row.serial,
        batteryPct: row.battery_pct,
        status: row.status as VRDevice['status'],
        room: row.room,
        assignedStudent: row.assigned_student ?? undefined
      })));

      // Load extended teacher/school tables gracefully (in case newer migrations are pending on a test DB)
      const [rubricRes, queueRes, scheduleRes, aiLabsRes, policyRes, brandingRes] = await Promise.all([
        supabase.from('assessment_rubrics').select('*').order('created_at', { ascending: false }),
        supabase.from('student_onboarding_queue').select('*').order('created_at', { ascending: false }),
        supabase.from('report_schedules').select('*').order('created_at', { ascending: false }),
        supabase.from('ai_generated_labs').select('*').order('created_at', { ascending: false }),
        profileRow.school_name.trim()
          ? supabase.from('school_data_policies').select('*').eq('school_name', profileRow.school_name).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        profileRow.school_name.trim()
          ? supabase.from('school_branding').select('*').eq('school_name', profileRow.school_name).maybeSingle()
          : Promise.resolve({ data: null, error: null })
      ]);

      if (!policyRes.error && policyRes.data) {
        const p = policyRes.data as Record<string, unknown>;
        setSchoolDataPolicy({
          schoolName: String(p.school_name ?? profileRow.school_name),
          retentionDays: ([90, 180, 365, 730].includes(Number(p.retention_days))
            ? Number(p.retention_days)
            : 365) as SchoolDataPolicy['retentionDays'],
          requireGuardianConsentUnder16: Boolean(p.require_guardian_consent_under_16 ?? true),
          minimizeStudentTelemetry: Boolean(p.minimize_student_telemetry ?? true),
          updatedAt: typeof p.updated_at === 'string' ? p.updated_at : undefined
        });
      } else {
        setSchoolDataPolicy(null);
      }

      if (!brandingRes.error && brandingRes.data) {
        const b = brandingRes.data as Record<string, unknown>;
        setSchoolBranding({
          schoolName: String(b.school_name ?? profileRow.school_name),
          displayName: String(b.display_name ?? ''),
          logoUrl: String(b.logo_url ?? ''),
          primaryColor: String(b.primary_color ?? '#b45309'),
          updatedAt: typeof b.updated_at === 'string' ? b.updated_at : undefined
        });
      } else {
        setSchoolBranding(null);
      }

      if (!rubricRes.error && rubricRes.data) {
        const remoteRubrics: AssessmentRubric[] = rubricRes.data.map((r: Record<string, unknown>) => ({
          id: String(r.id),
          schoolName: String(r.school_name ?? ''),
          ownerId: String(r.owner_id ?? ''),
          title: String(r.title ?? ''),
          subject: r.subject as Subject,
          standardCode: String(r.standard_code ?? ''),
          criteria: Array.isArray(r.criteria) ? r.criteria : [],
          maxPoints: Number(r.max_points ?? 100),
          createdAt: String(r.created_at ?? '')
        }));
        setRubrics([...remoteRubrics, ...DEFAULT_ASSESSMENT_RUBRICS]);
      }

      if (!queueRes.error && queueRes.data) {
        setOnboardingQueue(
          queueRes.data.map((q: Record<string, unknown>) => ({
            id: String(q.id),
            schoolName: String(q.school_name ?? ''),
            classroomId: typeof q.classroom_id === 'string' ? q.classroom_id : null,
            fullName: String(q.full_name ?? ''),
            email: String(q.email ?? ''),
            gradeLevel: String(q.grade_level ?? ''),
            status: (q.status as PendingStudentOnboarding['status']) ?? 'pending',
            createdAt: String(q.created_at ?? '')
          }))
        );
      }

      if (!scheduleRes.error && scheduleRes.data) {
        setReportSchedules(
          scheduleRes.data.map((s: Record<string, unknown>) => ({
            id: String(s.id),
            schoolName: String(s.school_name ?? ''),
            title: String(s.title ?? ''),
            reportType: (s.report_type as ReportSchedule['reportType']) ?? 'progress_summary',
            frequency: (s.frequency as ReportSchedule['frequency']) ?? 'weekly',
            dayOfWeek: String(s.day_of_week ?? 'Friday'),
            recipientEmail: String(s.recipient_email ?? ''),
            classroomId: typeof s.classroom_id === 'string' ? s.classroom_id : null,
            isActive: Boolean(s.is_active ?? true),
            lastRunAt: typeof s.last_run_at === 'string' ? s.last_run_at : null,
            nextRunAt: String(s.next_run_at ?? '')
          }))
        );
      }

      if (!aiLabsRes.error && aiLabsRes.data && aiLabsRes.data.length > 0) {
        const remoteLabs = aiLabsRes.data
          .map((row: Record<string, unknown>) => {
            const pkg = row.package_json as GeneratedLabPackage | undefined;
            if (!pkg || typeof pkg !== 'object') return null;
            const modStatus = (row.moderation_status as AiModerationStatus) ?? 'pending_review';
            return {
              ...pkg,
              moderationStatus: modStatus,
              moderationNotes: typeof row.moderation_notes === 'string' ? row.moderation_notes : pkg.moderationNotes,
              reviewStatus: modStatus === 'approved' ? 'teacher-reviewed' : 'ai-unreviewed',
              reviewedBy: typeof row.moderated_by_name === 'string' && row.moderated_by_name ? row.moderated_by_name : pkg.reviewedBy,
              reviewedAt: typeof row.moderated_at === 'string' ? row.moderated_at : pkg.reviewedAt
            } as GeneratedLabPackage;
          })
          .filter((item): item is GeneratedLabPackage => item !== null);
        if (remoteLabs.length > 0) {
          setGeneratedLabs(prev => {
            const remoteIds = new Set(remoteLabs.map(l => l.id));
            const merged = [...remoteLabs, ...prev.filter(l => !remoteIds.has(l.id))].slice(0, 25);
            writeStoredValue('hezalab_generated_labs', merged);
            return merged;
          });
        }
      }
    } catch (error) {
      if (activeUserIdRef.current !== userId) return;
      const message = error instanceof Error ? error.message : 'Unable to load your Supabase workspace.';
      setDataError(message);
      showToast(message, 'warning');
    } finally {
      if (activeUserIdRef.current === userId) setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    writeStoredValue('hezalab_theme', theme);
  }, [theme]);

  useEffect(() => {
    writeStoredValue('hezalab_offline_packages_v2', offlinePackages);
  }, [offlinePackages]);
  useEffect(() => {
    if (session?.user.id) {
      writeStoredValue(`hezalab_offline_sync_queue_${session.user.id}`, offlineSyncQueue);
    }
  }, [offlineSyncQueue, session?.user.id]);

  useEffect(() => {
    const handleOnline = () => setIsOfflineSimulated(false);
    const handleOffline = () => setIsOfflineSimulated(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const syncRoute = () => {
      setRouteState(getRouteFromLocation());
      const experimentId = window.location.pathname.split('/').filter(Boolean)[1];
      if (isKnownExperimentId(experimentId)) {
        setSelectedExperimentId(experimentId!);
      }
    };
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }
    const handleSessionChange = (event: string, nextSession: Session | null) => {
      setSession(nextSession);
      setAuthError(null);
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
        setRouteState('auth');
      }
      const nextUserId = nextSession?.user.id ?? null;
      if (activeUserIdRef.current !== nextUserId) {
        activeUserIdRef.current = nextUserId;
        initialLoadStartedRef.current = null;
        clearPrivateData();
        if (nextUserId) {
          const restored = readStoredValueSafe<unknown[]>(
            `hezalab_offline_sync_queue_${nextUserId}`,
            [],
            Array.isArray
          );
          const reconciled = mergeOfflineSyncQueues(restored.value);
          setOfflineSyncQueue(reconciled.merged);
        }
      }
      if (nextSession?.user) {
        if (initialLoadStartedRef.current !== nextSession.user.id) {
          initialLoadStartedRef.current = nextSession.user.id;
          setDataLoading(true);
          window.setTimeout(() => void loadAuthenticatedData(nextSession.user.id), 0);
        }
      } else {
        clearPrivateData();
        setDataLoading(false);
      }
      setAuthLoading(false);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      handleSessionChange(event, nextSession);
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) throw error;
      handleSessionChange('INITIAL_SESSION', data.session);
    }).catch(error => {
      setAuthError(error instanceof Error ? error.message : 'Could not restore your sign-in session.');
      setAuthLoading(false);
    });
    return () => subscription.unsubscribe();
  }, [clearPrivateData, loadAuthenticatedData]);

  const role: UserRole = profile?.role ?? 'student';
  const studentProfile = useMemo((): StudentProfile => profile
    ? makeStudentProfile(profile, studentProgress)
    : {
        id: '',
        name: '',
        avatar: '',
        gradeLevel: '',
        school: '',
        streakDays: 0,
        totalXp: 0,
        completedExperimentIds: [],
        achievements: []
      }, [profile, studentProgress]);

  const setRoute = (nextRoute: ScreenRoute) => {
    setRouteState(nextRoute);
    const path = nextRoute === 'landing' ? '/' : `/${nextRoute}`;
    if (`${window.location.pathname}${window.location.search}` !== path) {
      window.history.pushState({ route: nextRoute }, '', path);
    }
    window.scrollTo({ top: 0, behavior: accessibility.reducedMotion ? 'auto' : 'smooth' });
  };

  const signIn = async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
    setAuthError(null);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthError(error.message);
      throw error;
    }
    const { data: accountProfile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .single();
    if (profileError) throw profileError;
    return accountProfile.role as UserRole;
  };

  const signInWithGoogle = async () => {
    if (!supabase) throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
    setAuthError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: getAuthRedirectUrl()
      }
    });
    if (error) {
      setAuthError(error.message);
      throw error;
    }
  };

  const signUp = async (details: SignUpDetails): Promise<boolean> => {
    if (!supabase) throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
    setAuthError(null);
    const { data, error } = await supabase.auth.signUp({
      email: details.email,
      password: details.password,
      options: {
        emailRedirectTo: getAuthRedirectUrl(),
        data: {
          full_name: details.fullName,
          requested_role: details.requestedRole,
          grade_level: details.gradeLevel,
          school_name: details.schoolName,
          age_bracket: details.ageBracket ?? '13_to_15',
          guardian_consent_confirmed: Boolean(details.guardianConsentConfirmed),
          preferred_locale: locale
        }
      }
    });
    if (error) {
      setAuthError(error.message);
      throw error;
    }
    setRoleRequest(details.requestedRole);
    return Boolean(data.session);
  };

  const completeOnboarding = async (details: OnboardingDetails) => {
    if (!supabase || !session?.user) return false;
    setAuthError(null);
    const { error } = await supabase.rpc('complete_workspace_onboarding', {
      p_full_name: details.fullName.trim(),
      p_requested_role: details.requestedRole,
      p_grade_level: details.requestedRole === 'student' ? details.gradeLevel.trim() : '',
      p_school_name: details.schoolName.trim()
    });
    if (error) {
      setAuthError(error.message);
      showToast(`Could not complete registration: ${error.message}`, 'warning');
      return false;
    }
    setRoleRequest(details.requestedRole);
    await loadAuthenticatedData(session.user.id);
    return true;
  };

  const sendPasswordReset = async (email: string) => {
    if (!supabase) throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
    setAuthError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: getAuthRedirectUrl()
    });
    if (error) {
      setAuthError(error.message);
      throw error;
    }
  };

  const updatePassword = async (password: string) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    setAuthError(null);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setAuthError(error.message);
      throw error;
    }
    setIsPasswordRecovery(false);
    if (typeof window !== 'undefined' && window.location.hash.includes('type=recovery')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const signOut = async () => {
    if (!supabase) return;
    setAuthError(null);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAuthError(error.message);
      showToast(`Could not sign out: ${error.message}`, 'warning');
      return;
    }
    setIsPasswordRecovery(false);
    setRoute('landing');
    showToast('Signed out successfully.', 'info');
  };

  const startExperiment = (experimentId: string) => {
    const experiment = allExperiments.find(item => item.id === experimentId);
    if (!experiment) return;
    setSelectedExperimentId(experiment.id);
    setSelectedSubject(experiment.subject);
    setRouteState('lab');
    window.history.pushState({ route: 'lab', experimentId }, '', `/lab/${experimentId}`);
    window.scrollTo({ top: 0, behavior: accessibility.reducedMotion ? 'auto' : 'smooth' });
  };

  const openSubjectLab = (subject: Subject) => {
    const experiment = allExperiments.find(item => item.subject === subject);
    if (experiment) {
      startExperiment(experiment.id);
      return;
    }
    setSelectedSubject(subject);
    setRoute('lab');
  };

  const privacyPreferences: PrivacyPreferences = useMemo(
    () => ({
      analyticsConsent: Boolean(profile?.analytics_consent ?? false),
      analyticsConsentAt: profile?.analytics_consent_at ?? null,
      telemetryMinimized: Boolean(profile?.telemetry_minimized ?? true),
      dataRetentionDays: ([90, 180, 365, 730].includes(Number(profile?.data_retention_days))
        ? Number(profile?.data_retention_days)
        : 365) as PrivacyPreferences['dataRetentionDays'],
      ageBracket: profile?.age_bracket ?? '13_to_15',
      guardianConsentConfirmed: Boolean(profile?.guardian_consent_confirmed ?? false)
    }),
    [
      profile?.analytics_consent,
      profile?.analytics_consent_at,
      profile?.telemetry_minimized,
      profile?.data_retention_days,
      profile?.age_bracket,
      profile?.guardian_consent_confirmed
    ]
  );

  const completeExperiment = (
    experimentId: string,
    score: number,
    observations: string,
    telemetry?: { timeOnTaskSeconds?: number; misconceptionsDetected?: string[] }
  ) => {
    const experiment = allExperiments.find(item => item.id === experimentId);
    if (!experiment || !session?.user || !supabase) {
      showToast('Sign in with a configured Supabase project to save lab results.', 'warning');
      return;
    }
    const allowDetailedTelemetry =
      privacyPreferences.analyticsConsent &&
      !privacyPreferences.telemetryMinimized &&
      !(schoolDataPolicy?.minimizeStudentTelemetry ?? false);
    const minimizedSeconds = allowDetailedTelemetry
      ? Math.max(0, Math.min(14400, Math.round(telemetry?.timeOnTaskSeconds ?? 0)))
      : 0;
    const misconceptionsDetected = (telemetry?.misconceptionsDetected ?? []).slice(0, 10);

    const record: StudentProgressRecord = {
      id: crypto.randomUUID(),
      studentId: session.user.id,
      studentName: profile?.full_name ?? '',
      experimentId,
      experimentTitle: experiment.title,
      subject: experiment.subject,
      completedAt: new Date().toISOString().slice(0, 10),
      score,
      timeOnTaskSeconds: minimizedSeconds,
      misconceptionsDetected,
      observations,
      teacherFeedback: score >= 90 ? 'Exceptional precision in scientific procedure.' : 'Good attempt. Review the quiz notes for deeper insights.'
    };
    if (isOfflineSimulated) {
      setOfflineSyncQueue(current => mergeOfflineSyncQueues([record], current).merged);
      showToast('Saved locally. Sync when internet is available.', 'warning');
      return;
    }
    void (async () => {
      try {
        let { error } = await supabase.rpc('submit_experiment_result', {
          p_client_record_id: record.id,
          p_experiment_id: experiment.id,
          p_score: score,
          p_observations: observations,
          p_time_on_task_seconds: minimizedSeconds,
          p_misconceptions: misconceptionsDetected
        });
        if (error && /p_time_on_task_seconds|p_misconceptions|submit_experiment_result/i.test(error.message)) {
          const retry = await supabase.rpc('submit_experiment_result', {
            p_client_record_id: record.id,
            p_experiment_id: experiment.id,
            p_score: score,
            p_observations: observations
          });
          error = retry.error;
        }
        if (error) throw error;
        showToast('Experiment result saved to your account.', 'success');
        await loadAuthenticatedData(session.user.id);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not save your lab result.';
        setOfflineSyncQueue(current => current.some(item => item.id === record.id) ? current : [...current, record]);
        showToast(`${message} Result saved locally to retry sync.`, 'warning');
      }
    })();
  };

  const createAssignment = async (
    newAssignment: Omit<Assignment, 'id' | 'status' | 'assignedCount' | 'completedCount'> & {
      status?: Assignment['status'];
    }
  ): Promise<boolean> => {
    if (!supabase || !session?.user) {
      showToast('Sign in to create assignments.', 'warning');
      return false;
    }
    const desiredStatus = newAssignment.status === 'draft' ? 'draft' : 'active';
    const basePayload = {
      title: newAssignment.title,
      classroom_id: newAssignment.classroomId,
      experiment_id: newAssignment.experimentId,
      due_date: newAssignment.dueDate,
      instructions: newAssignment.instructions,
      status: desiredStatus,
      created_by: session.user.id
    };
    let { error } = await supabase.from('assignments').insert({
      ...basePayload,
      standard_code: newAssignment.standardCode ?? '',
      rubric_id: newAssignment.rubricId ?? null
    });
    if (error && /standard_code|rubric_id|draft/i.test(error.message)) {
      const retry = await supabase.from('assignments').insert({
        ...basePayload,
        status: 'active'
      });
      error = retry.error;
    }
    if (error) {
      showToast(`Could not publish assignment: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast(desiredStatus === 'draft' ? 'Assignment saved as draft.' : 'Assignment published.', 'success');
    return true;
  };

  const updateAssignment = async (
    assignmentId: string,
    details: {
      title: string;
      experimentId: string;
      dueDate: string;
      instructions: string;
      status: Assignment['status'];
      standardCode?: string;
      rubricId?: string | null;
    }
  ): Promise<boolean> => {
    if (!supabase || !session?.user) return false;
    let { error } = await supabase
      .from('assignments')
      .update({
        title: details.title.trim(),
        experiment_id: details.experimentId,
        due_date: details.dueDate,
        instructions: details.instructions.trim(),
        status: details.status,
        standard_code: details.standardCode ?? '',
        rubric_id: details.rubricId ?? null
      })
      .eq('id', assignmentId);
    if (error && /standard_code|rubric_id/i.test(error.message)) {
      const retry = await supabase
        .from('assignments')
        .update({
          title: details.title.trim(),
          experiment_id: details.experimentId,
          due_date: details.dueDate,
          instructions: details.instructions.trim(),
          status: details.status === 'draft' ? 'active' : details.status
        })
        .eq('id', assignmentId);
      error = retry.error;
    }
    if (error) {
      showToast(`Could not update assignment: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Assignment updated.', 'success');
    return true;
  };

  const deleteAssignment = async (assignmentId: string): Promise<boolean> => {
    if (!supabase || !session?.user) return false;
    const { error } = await supabase.from('assignments').delete().eq('id', assignmentId);
    if (error) {
      showToast(`Could not delete assignment: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Assignment deleted.', 'info');
    return true;
  };

  const createClassroom = async (details: { name: string; grade: string; subject: Subject }) => {
    if (!supabase || !session?.user || !profile) {
      showToast('Sign in before creating a classroom.', 'warning');
      return false;
    }
    const { error } = await supabase.from('classrooms').insert({
      name: details.name.trim(),
      grade: details.grade.trim(),
      subject: details.subject,
      owner_id: session.user.id,
      school_name: profile.school_name
    });
    if (error) {
      showToast(`Could not create classroom: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Classroom created. Open its invite code to enroll students.', 'success');
    return true;
  };

  const updateClassroom = async (classroomId: string, details: { name: string; grade: string; subject: Subject }) => {
    if (!supabase || !session?.user) return false;
    const { error } = await supabase
      .from('classrooms')
      .update({
        name: details.name.trim(),
        grade: details.grade.trim(),
        subject: details.subject
      })
      .eq('id', classroomId);
    if (error) {
      showToast(`Could not update classroom: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Classroom updated.', 'success');
    return true;
  };

  const deleteClassroom = async (classroomId: string) => {
    if (!supabase || !session?.user) return false;
    const { error } = await supabase.from('classrooms').delete().eq('id', classroomId);
    if (error) {
      showToast(`Could not delete classroom: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Classroom deleted.', 'info');
    return true;
  };

  const removeClassroomMember = async (classroomId: string, studentId: string) => {
    if (!supabase || !session?.user) return false;
    const { error } = await supabase
      .from('classroom_members')
      .delete()
      .eq('classroom_id', classroomId)
      .eq('student_id', studentId);
    if (error) {
      showToast(`Could not remove student: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Student removed from classroom.', 'info');
    return true;
  };

  const leaveClassroom = async (classroomId: string) => {
    if (!supabase || !session?.user) return false;
    const { error } = await supabase
      .from('classroom_members')
      .delete()
      .eq('classroom_id', classroomId)
      .eq('student_id', session.user.id);
    if (error) {
      showToast(`Could not leave classroom: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Left classroom.', 'info');
    return true;
  };

  const joinClassroom = async (inviteCode: string) => {
    if (!supabase || !session?.user) {
      showToast('Sign in before joining a classroom.', 'warning');
      return false;
    }
    const { data, error } = await supabase.rpc('join_classroom_by_code', {
      p_invite_code: inviteCode.trim()
    });
    if (error) {
      showToast(`Could not join classroom: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast(`Joined ${data}.`, 'success');
    return true;
  };

  const getClassroomInviteCode = async (classroomId: string) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.rpc('get_classroom_invite_code', {
      p_classroom_id: classroomId
    });
    if (error) throw error;
    return data;
  };

  const updateAccount = async (details: { fullName: string; gradeLevel: string } & AccountProfileDetails) => {
    if (!supabase || !session?.user) return false;
    const profileUpdates = role === 'student'
      ? {
          full_name: details.fullName.trim(),
          grade_level: details.gradeLevel.trim(),
          student_interests: details.studentInterests
        }
      : role === 'teacher'
        ? {
            full_name: details.fullName.trim(),
            teacher_title: details.teacherTitle.trim(),
            teacher_subjects: details.teacherSubjects,
            teacher_credential_reference: details.teacherCredentialReference.trim()
          }
        : {
            full_name: details.fullName.trim(),
            admin_district: details.adminDistrict.trim(),
            school_type: details.schoolType,
            institution_registration_reference: details.institutionRegistrationReference.trim()
          };
    const { error } = await supabase.from('profiles').update(profileUpdates).eq('id', session.user.id);
    if (error) {
      showToast(`Could not update profile: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Profile updated.', 'success');
    return true;
  };

  const updateProgressFeedback = async (
    recordId: string,
    feedback: string,
    grading?: { teacherScore?: number | null; rubricScores?: RubricScoreEntry[] | null }
  ) => {
    if (!supabase) return false;
    const payload: Record<string, unknown> = { teacher_feedback: feedback.trim() };
    if (grading && grading.teacherScore !== undefined) {
      payload.teacher_score = grading.teacherScore;
      payload.rubric_scores = grading.rubricScores ?? null;
      payload.graded_at = new Date().toISOString();
      payload.graded_by = session?.user.id ?? null;
    }
    let { error } = await supabase
      .from('progress_records')
      .update(payload)
      .eq('id', recordId);
    if (error && /teacher_score|rubric_scores|graded_at/i.test(error.message)) {
      const retry = await supabase
        .from('progress_records')
        .update({ teacher_feedback: feedback.trim() })
        .eq('id', recordId);
      error = retry.error;
    }
    if (error) {
      showToast(`Could not save grade/feedback: ${error.message}`, 'warning');
      return false;
    }
    if (session?.user) await loadAuthenticatedData(session.user.id);
    showToast(grading?.teacherScore !== undefined ? 'Grade & feedback saved.' : 'Teacher feedback saved.', 'success');
    return true;
  };

  const createRubric = async (
    rubric: Omit<AssessmentRubric, 'id' | 'schoolName' | 'ownerId' | 'createdAt'>
  ): Promise<boolean> => {
    if (!supabase || !session?.user || !profile) {
      showToast('Sign in to save a reusable rubric.', 'warning');
      return false;
    }
    const { error } = await supabase.from('assessment_rubrics').insert({
      school_name: profile.school_name,
      owner_id: session.user.id,
      title: rubric.title.trim(),
      subject: rubric.subject,
      standard_code: rubric.standardCode.trim(),
      criteria: rubric.criteria,
      max_points: rubric.maxPoints
    });
    if (error) {
      showToast(`Could not save rubric: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Reusable rubric saved.', 'success');
    return true;
  };

  const deleteRubric = async (rubricId: string): Promise<boolean> => {
    if (!supabase || !session?.user) return false;
    const { error } = await supabase.from('assessment_rubrics').delete().eq('id', rubricId);
    if (error) {
      showToast(`Could not delete rubric: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Rubric deleted.', 'info');
    return true;
  };

  const bulkOnboardStudents = async (
    rows: CsvRosterRow[],
    fallbackClassroomId?: string
  ): Promise<{ enrolledExisting: number; queuedPending: number } | null> => {
    if (!supabase || !session?.user) {
      showToast('Sign in before importing students.', 'warning');
      return null;
    }
    const payload = rows.map(row => {
      const matchedClass = row.classroomName
        ? classrooms.find(c => c.name.toLowerCase() === row.classroomName.toLowerCase())
        : undefined;
      return {
        fullName: row.fullName,
        email: row.email,
        gradeLevel: row.gradeLevel,
        classroomId: matchedClass?.id ?? fallbackClassroomId ?? null
      };
    });
    const { data, error } = await supabase.rpc('bulk_onboard_students', { p_rows: payload });
    if (error) {
      showToast(`CSV onboarding failed: ${error.message}`, 'warning');
      return null;
    }
    await loadAuthenticatedData(session.user.id);
    const result = (data ?? { enrolledExisting: 0, queuedPending: 0 }) as {
      enrolledExisting: number;
      queuedPending: number;
    };
    showToast(
      `Imported roster: ${result.enrolledExisting} enrolled directly, ${result.queuedPending} queued for signup.`,
      'success'
    );
    return result;
  };

  const updateOnboardingStatus = async (
    queueId: string,
    status: PendingStudentOnboarding['status']
  ): Promise<boolean> => {
    if (!supabase || !session?.user) return false;
    const { error } = await supabase
      .from('student_onboarding_queue')
      .update({ status })
      .eq('id', queueId);
    if (error) {
      showToast(`Could not update onboarding row: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast(`Onboarding entry marked ${status}.`, 'info');
    return true;
  };

  const transferClassroomMember = async (
    studentId: string,
    fromClassroomId: string,
    toClassroomId: string
  ): Promise<boolean> => {
    if (!supabase || !session?.user) return false;
    const { error } = await supabase.rpc('transfer_classroom_member', {
      p_student_id: studentId,
      p_from_classroom_id: fromClassroomId,
      p_to_classroom_id: toClassroomId
    });
    if (error) {
      showToast(`Transfer failed: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Learner transferred to target classroom.', 'success');
    return true;
  };

  const setSchoolMemberActive = async (userId: string, active: boolean): Promise<boolean> => {
    if (!supabase || !session?.user) return false;
    const { error } = await supabase.rpc('set_school_member_active', {
      p_target_user_id: userId,
      p_active: active
    });
    if (error) {
      showToast(`Could not update member status: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast(active ? 'Account reactivated.' : 'Account deactivated.', 'info');
    return true;
  };

  const createReportSchedule = async (
    schedule: Omit<ReportSchedule, 'id' | 'schoolName' | 'lastRunAt' | 'nextRunAt'>
  ): Promise<boolean> => {
    if (!supabase || !session?.user || !profile) {
      showToast('Sign in to configure report schedules.', 'warning');
      return false;
    }
    const { error } = await supabase.from('report_schedules').insert({
      school_name: profile.school_name,
      created_by: session.user.id,
      title: schedule.title.trim(),
      report_type: schedule.reportType,
      frequency: schedule.frequency,
      day_of_week: schedule.dayOfWeek,
      recipient_email: schedule.recipientEmail.trim(),
      classroom_id: schedule.classroomId ?? null,
      is_active: schedule.isActive,
      next_run_at: computeNextScheduleDate(schedule.frequency)
    });
    if (error) {
      showToast(`Could not save report schedule: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Report schedule saved.', 'success');
    return true;
  };

  const toggleReportSchedule = async (scheduleId: string, isActive: boolean): Promise<boolean> => {
    if (!supabase || !session?.user) return false;
    const { error } = await supabase
      .from('report_schedules')
      .update({ is_active: isActive })
      .eq('id', scheduleId);
    if (error) {
      showToast(`Could not update schedule: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    return true;
  };

  const markReportScheduleRan = async (scheduleId: string): Promise<void> => {
    if (!supabase || !session?.user) return;
    const existing = reportSchedules.find(s => s.id === scheduleId);
    await supabase
      .from('report_schedules')
      .update({
        last_run_at: new Date().toISOString(),
        next_run_at: computeNextScheduleDate(existing?.frequency ?? 'weekly')
      })
      .eq('id', scheduleId);
    await loadAuthenticatedData(session.user.id);
  };

  const deleteReportSchedule = async (scheduleId: string): Promise<boolean> => {
    if (!supabase || !session?.user) return false;
    const { error } = await supabase.from('report_schedules').delete().eq('id', scheduleId);
    if (error) {
      showToast(`Could not delete schedule: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Report schedule removed.', 'info');
    return true;
  };

  const toggleDeviceStatus = (deviceId: string) => {
    const device = vrDevices.find(item => item.id === deviceId);
    if (!device || !supabase) return;
    const order: VRDevice['status'][] = ['available', 'in-use', 'charging', 'maintenance'];
    const nextStatus = order[(order.indexOf(device.status) + 1) % order.length];
    void supabase.from('vr_devices').update({ status: nextStatus }).eq('id', deviceId).then(({ error }) => {
      if (error) {
        showToast(`Could not update device: ${error.message}`, 'warning');
        return;
      }
      setVrDevices(current => current.map(item => item.id === deviceId ? { ...item, status: nextStatus } : item));
    });
  };

  const registerDevice = async (device: { name: string; type: VRDevice['type']; serial: string; room: string; batteryPct: number }) => {
    if (!supabase || !session?.user || role !== 'school') {
      showToast('Approved school administrator access is required to register equipment.', 'warning');
      return false;
    }
    const { error } = await supabase.from('vr_devices').insert({
      name: device.name.trim(),
      type: device.type,
      serial: device.serial.trim(),
      room: device.room.trim(),
      battery_pct: device.batteryPct,
      owner_id: session.user.id
    });
    if (error) {
      showToast(`Could not register device: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Equipment registered.', 'success');
    return true;
  };

  const updateDevice = async (
    deviceId: string,
    updates: {
      name?: string;
      type?: VRDevice['type'];
      serial?: string;
      room?: string;
      batteryPct?: number;
      status?: VRDevice['status'];
      assignedStudent?: string | null;
    }
  ) => {
    if (!supabase || !session?.user || role !== 'school') return false;
    const payload: Record<string, unknown> = {};
    if (updates.name !== undefined) payload.name = updates.name.trim();
    if (updates.type !== undefined) payload.type = updates.type;
    if (updates.serial !== undefined) payload.serial = updates.serial.trim();
    if (updates.room !== undefined) payload.room = updates.room.trim();
    if (updates.batteryPct !== undefined) payload.battery_pct = updates.batteryPct;
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.assignedStudent !== undefined) payload.assigned_student = updates.assignedStudent?.trim() || null;

    const { error } = await supabase.from('vr_devices').update(payload).eq('id', deviceId);
    if (error) {
      showToast(`Could not update equipment: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Equipment updated.', 'success');
    return true;
  };

  const deleteDevice = async (deviceId: string) => {
    if (!supabase || !session?.user || role !== 'school') return false;
    const { error } = await supabase.from('vr_devices').delete().eq('id', deviceId);
    if (error) {
      showToast(`Could not remove equipment: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Equipment removed.', 'info');
    return true;
  };

  const togglePackageDownload = (packageId: string) => {
    const packageItem = offlinePackages.find(item => item.id === packageId);
    if (!packageItem) return;
    const nextDownloaded = !packageItem.isDownloaded;

    const cacheWork = async () => {
      if (!('caches' in window)) throw new Error('This browser does not support offline storage.');
      if (nextDownloaded) {
        const { importedCount, assetUrls } = await prefetchSubjectModules(
          packageItem.subject,
          experimentModuleLoaders
        );
        if (importedCount === 0) {
          throw new Error(`No offline experiments found for ${packageItem.subject}.`);
        }
        // When a service worker controls the page, verify the chunks really
        // landed in the assets cache instead of trusting the import alone.
        const swControlled = Boolean(navigator.serviceWorker?.controller);
        const cachedCount = swControlled ? await countCachedPackAssets(packageItem.subject) : assetUrls.length;
        if (swControlled && cachedCount === 0) {
          throw new Error('The browser did not retain the offline cache. Check available storage and try again.');
        }
        return { kind: 'downloaded' as const, cachedCount, assetUrls };
      }
      const remainingSubjects = offlinePackages
        .filter(item => item.id !== packageId && item.isDownloaded)
        .map(item => item.subject);
      const evicted = await evictSubjectCache(packageItem.subject, remainingSubjects);
      return { kind: 'removed' as const, evicted };
    };
    void cacheWork().then(result => {
      setOfflinePackages(current =>
        current.map(item => item.id === packageId ? { ...item, isDownloaded: nextDownloaded } : item)
      );
      if (result.kind === 'downloaded') {
        showToast(
          `${packageItem.subject} pack ready offline (${result.cachedCount}/${result.assetUrls.length} assets verified).`,
          'success'
        );
      } else {
        showToast(
          result.evicted > 0
            ? `${packageItem.subject} offline assets removed (${result.evicted} files freed).`
            : `${packageItem.subject} marked for online-only use; shared assets remain cached.`,
          'info'
        );
      }
    }).catch(error => {
      showToast(`Could not cache offline content: ${error instanceof Error ? error.message : 'storage unavailable'}`, 'warning');
    });
  };

  const downloadAllOfflinePackages = async () => {
    try {
      if (!('caches' in window)) {
        throw new Error('This browser does not support offline storage.');
      }
      const swControlled = Boolean(navigator.serviceWorker?.controller);
      for (const packageItem of offlinePackages) {
        const { importedCount } = await prefetchSubjectModules(
          packageItem.subject,
          experimentModuleLoaders
        );
        if (importedCount === 0) {
          throw new Error(`No offline experiments found for ${packageItem.subject}.`);
        }
        if (swControlled) {
          const cachedCount = await countCachedPackAssets(packageItem.subject);
          if (cachedCount === 0) {
            throw new Error('The browser did not retain the offline cache. Check available storage and try again.');
          }
        }
      }

      setOfflinePackages(current => current.map(item => ({ ...item, isDownloaded: true })));
      showToast('All Physics, Chemistry, and Biology packs are verified for offline use.', 'success');
    } catch (error) {
      showToast(
        `Could not download offline packs: ${error instanceof Error ? error.message : 'storage unavailable'}`,
        'warning'
      );
    }
  };

  const updatePrivacyPreferences = async (prefs: Partial<PrivacyPreferences>): Promise<boolean> => {
    if (!supabase || !session?.user) return false;
    const nextConsent = prefs.analyticsConsent ?? privacyPreferences.analyticsConsent;
    const nextMinimized = prefs.telemetryMinimized ?? privacyPreferences.telemetryMinimized;
    const nextRetention = prefs.dataRetentionDays ?? privacyPreferences.dataRetentionDays;
    const nextAgeBracket = prefs.ageBracket ?? privacyPreferences.ageBracket ?? '13_to_15';
    const nextGuardian = prefs.guardianConsentConfirmed ?? privacyPreferences.guardianConsentConfirmed ?? false;

    const payload: Record<string, unknown> = {
      analytics_consent: nextConsent,
      analytics_consent_at: nextConsent ? new Date().toISOString() : null,
      telemetry_minimized: nextMinimized,
      data_retention_days: nextRetention,
      age_bracket: nextAgeBracket,
      guardian_consent_confirmed: nextGuardian
    };

    let { error } = await supabase.from('profiles').update(payload).eq('id', session.user.id);
    if (error && /age_bracket|guardian_consent_confirmed/i.test(error.message)) {
      const retry = await supabase
        .from('profiles')
        .update({
          analytics_consent: nextConsent,
          analytics_consent_at: nextConsent ? new Date().toISOString() : null,
          telemetry_minimized: nextMinimized,
          data_retention_days: nextRetention
        })
        .eq('id', session.user.id);
      error = retry.error;
    }
    if (error) {
      showToast(`Could not update privacy preferences: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('Privacy & telemetry preferences updated.', 'success');
    return true;
  };

  const exportMyAccountData = async (): Promise<Record<string, unknown> | null> => {
    if (!session?.user) return null;
    if (supabase) {
      const { data, error } = await supabase.rpc('export_my_personal_data');
      if (!error && data && typeof data === 'object') {
        return data as Record<string, unknown>;
      }
    }
    return {
      exported_at: new Date().toISOString(),
      profile: {
        id: session.user.id,
        email: session.user.email,
        full_name: studentProfile.name,
        role,
        grade_level: studentProfile.gradeLevel,
        school_name: studentProfile.school,
        privacy_preferences: privacyPreferences
      },
      classrooms: classrooms.map(c => ({ id: c.id, name: c.name, subject: c.subject, grade: c.grade })),
      progress_records: studentProgress.filter(r => r.studentId === session.user.id)
    };
  };

  const deleteMyAccount = async (): Promise<boolean> => {
    if (!supabase || !session?.user) {
      showToast('Sign in before deleting an account.', 'warning');
      return false;
    }
    const deletedUserId = session.user.id;
    const { error } = await supabase.rpc('delete_my_account');
    if (error) {
      showToast(`Could not delete account: ${error.message}`, 'warning');
      return false;
    }
    try {
      localStorage.removeItem(`hezalab_offline_sync_queue_${deletedUserId}`);
    } catch {
      // Ignore storage errors.
    }
    await supabase.auth.signOut();
    clearPrivateData();
    setRoute('landing');
    showToast('Your account and personal records have been permanently deleted.', 'info');
    return true;
  };

  const updateSchoolDataPolicy = async (
    policy: Omit<SchoolDataPolicy, 'schoolName' | 'updatedAt'>
  ): Promise<boolean> => {
    if (!supabase || !session?.user || !profile?.school_name?.trim()) return false;
    const { error } = await supabase
      .from('school_data_policies')
      .upsert(
        {
          school_name: profile.school_name,
          retention_days: policy.retentionDays,
          require_guardian_consent_under_16: policy.requireGuardianConsentUnder16,
          minimize_student_telemetry: policy.minimizeStudentTelemetry,
          updated_by: session.user.id,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'school_name' }
      );
    if (error) {
      showToast(`Could not update school data policy: ${error.message}`, 'warning');
      return false;
    }
    await loadAuthenticatedData(session.user.id);
    showToast('School data retention & minimization policy saved.', 'success');
    return true;
  };

  const updateSchoolBranding = async (
    branding: Omit<SchoolBranding, 'schoolName' | 'updatedAt'>
  ): Promise<boolean> => {
    if (!supabase || !session?.user || !profile?.school_name?.trim()) return false;
    const { error } = await supabase
      .from('school_branding')
      .upsert(
        {
          school_name: profile.school_name,
          display_name: branding.displayName.trim(),
          logo_url: branding.logoUrl.trim(),
          primary_color: branding.primaryColor.trim() || '#b45309',
          updated_by: session.user.id,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'school_name' }
      );
    if (error) {
      showToast(`Could not update school branding: ${error.message}`, 'warning');
      return false;
    }
    setSchoolBranding({
      schoolName: profile.school_name,
      displayName: branding.displayName.trim(),
      logoUrl: branding.logoUrl.trim(),
      primaryColor: branding.primaryColor.trim() || '#b45309',
      updatedAt: new Date().toISOString()
    });
    showToast('School branding saved.', 'success');
    return true;
  };

  const offboardSchool = async (schoolName: string): Promise<Record<string, unknown> | null> => {
    if (!supabase || session?.user.app_metadata?.hezalab_admin !== true) return null;
    const { data, error } = await supabase.rpc('offboard_school', {
      p_school_name: schoolName.trim()
    });
    if (error) {
      showToast(`Could not offboard school: ${error.message}`, 'warning');
      return null;
    }
    showToast(`School "${schoolName.trim()}" offboarded.`, 'success');
    return (data ?? {}) as Record<string, unknown>;
  };

  const runSchoolRetentionCleanup = async (): Promise<{
    minimizedTelemetryRecords: number;
    purgedOnboardingRows: number;
  } | null> => {
    if (!supabase || !session?.user || !profile?.school_name?.trim()) return null;
    const { data, error } = await supabase.rpc('cleanup_expired_analytics_records', {
      p_school_name: profile.school_name
    });
    if (error) {
      showToast(`Retention cleanup failed: ${error.message}`, 'warning');
      return null;
    }
    await loadAuthenticatedData(session.user.id);
    const res = (data ?? { minimizedTelemetryRecords: 0, purgedOnboardingRows: 0 }) as {
      minimizedTelemetryRecords: number;
      purgedOnboardingRows: number;
    };
    showToast(
      `Retention sweep complete: minimized ${res.minimizedTelemetryRecords} record(s), purged ${res.purgedOnboardingRows} expired onboarding row(s).`,
      'success'
    );
    return res;
  };

  const syncOfflineData = async () => {
    if (!supabase || !session?.user) {
      showToast('Sign in to synchronize offline work.', 'warning');
      return;
    }
    if (isOfflineSimulated) {
      showToast('Reconnect to the internet before syncing.', 'warning');
      return;
    }
    const pending = [...offlineSyncQueue];
    const syncedIds = new Set<string>();
    for (const record of pending) {
      let { error } = await supabase.rpc('submit_experiment_result', {
        p_client_record_id: record.id,
        p_experiment_id: record.experimentId,
        p_score: record.score,
        p_observations: record.observations,
        p_time_on_task_seconds: record.timeOnTaskSeconds ?? 0,
        p_misconceptions: record.misconceptionsDetected ?? []
      });
      if (error && /p_time_on_task_seconds|p_misconceptions/i.test(error.message)) {
        const retry = await supabase.rpc('submit_experiment_result', {
          p_client_record_id: record.id,
          p_experiment_id: record.experimentId,
          p_score: record.score,
          p_observations: record.observations
        });
        error = retry.error;
      }
      if (error) {
        if (syncedIds.size > 0) {
          setOfflineSyncQueue(current => current.filter(item => !syncedIds.has(item.id)));
        }
        showToast(`Sync stopped; remaining queued work is preserved: ${error.message}`, 'warning');
        return;
      }
      syncedIds.add(record.id);
    }
    setOfflineSyncQueue(current => current.filter(item => !syncedIds.has(item.id)));
    await loadAuthenticatedData(session.user.id);
    showToast(`Synced ${pending.length} lab result${pending.length === 1 ? '' : 's'}.`, 'success');
  };

  // Auto-flush the offline result queue when connectivity returns. On flaky
  // school networks the first attempt may still fail; the queue is preserved
  // and the next reconnect (or manual "Sync now") retries it.
  const wasOfflineRef = useRef(isOfflineSimulated);
  useEffect(() => {
    const wasOffline = wasOfflineRef.current;
    wasOfflineRef.current = isOfflineSimulated;
    if (
      wasOffline &&
      !isOfflineSimulated &&
      session?.user &&
      supabase &&
      offlineSyncQueue.length > 0
    ) {
      void syncOfflineData();
    }
  }, [isOfflineSimulated, session?.user, offlineSyncQueue.length, syncOfflineData]);

  const value: AppContextType = {
    role,
    requestedRole: profile?.requested_role ?? roleRequest,
    setRequestedRole: setRoleRequest,
    isAuthenticated: Boolean(session?.user),
    isPlatformAdmin: session?.user.app_metadata?.hezalab_admin === true,
    needsOnboarding: Boolean(session?.user && profile && !profile.school_name.trim()),
    isPasswordRecovery,
    authLoading,
    authError,
    clearAuthError,
    dataLoading,
    dataError,
    supabaseConfigured: isSupabaseConfigured,
    accountEmail: session?.user.email ?? '',
    signIn,
    signInWithGoogle,
    signUp,
    completeOnboarding,
    sendPasswordReset,
    updatePassword,
    signOut,
    route,
    setRoute,
    selectedExperimentId,
    setSelectedExperimentId,
    selectedSubject,
    setSelectedSubject,
    openSubjectLab,
    experiments: allExperiments,
    generatedLabs,
    addGeneratedLab,
    moderateGeneratedLab,
    removeGeneratedLab,
    studentProfile,
    accountProfileDetails: {
      studentInterests: profile?.student_interests ?? [],
      teacherTitle: profile?.teacher_title ?? '',
      teacherSubjects: profile?.teacher_subjects ?? [],
      teacherCredentialReference: profile?.teacher_credential_reference ?? '',
      adminDistrict: profile?.admin_district ?? '',
      schoolType: profile?.school_type ?? '',
      institutionRegistrationReference: profile?.institution_registration_reference ?? ''
    },
    classrooms,
    assignments,
    rubrics,
    onboardingQueue,
    reportSchedules,
    schoolDataPolicy,
    schoolBranding,
    privacyPreferences,
    locale,
    setLocale,
    accessibility,
    updateAccessibility,
    studentProgress,
    vrDevices,
    schoolMembers,
    offlinePackages,
    isOfflineSimulated,
    offlineSyncQueue,
    theme,
    toggleTheme: () => setTheme(current => current === 'light' ? 'dark' : 'light'),
    toasts,
    showToast,
    completeExperiment,
    updatePrivacyPreferences,
    exportMyAccountData,
    deleteMyAccount,
    updateSchoolDataPolicy,
    updateSchoolBranding,
    offboardSchool,
    runSchoolRetentionCleanup,
    createAssignment,
    updateAssignment,
    deleteAssignment,
    createRubric,
    deleteRubric,
    bulkOnboardStudents,
    updateOnboardingStatus,
    transferClassroomMember,
    setSchoolMemberActive,
    createReportSchedule,
    toggleReportSchedule,
    markReportScheduleRan,
    deleteReportSchedule,
    createClassroom,
    updateClassroom,
    deleteClassroom,
    removeClassroomMember,
    leaveClassroom,
    joinClassroom,
    getClassroomInviteCode,
    updateAccount,
    updateProgressFeedback,
    toggleDeviceStatus,
    registerDevice,
    updateDevice,
    deleteDevice,
    togglePackageDownload,
    downloadAllOfflinePackages,
    syncOfflineData,
    reloadAppData: async () => {
      if (session?.user) await loadAuthenticatedData(session.user.id);
    },
    startExperiment
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};

import React, { FormEvent, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  GraduationCap,
  LoaderCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRound
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AccountProfileDetails, AgeBracket, Subject, UserRole } from '../../types';
import { translate } from '../../i18n/translations';
import { triggerTextDownload } from '../../utils/teacherWorkflows';

type AuthMode = 'sign-in' | 'sign-up' | 'reset' | 'new-password' | 'change-password';

const GOOGLE_ONBOARDING_DRAFT_KEY = 'hezalab_google_onboarding_draft';
const GOOGLE_AUTH_REDIRECT_KEY = 'hezalab_google_auth_redirect';

interface GoogleOnboardingDraft {
  fullName?: string;
  requestedRole?: UserRole;
  gradeLevel?: string;
  schoolName?: string;
}

const readGoogleDraft = (): GoogleOnboardingDraft | null => {
  try {
    const raw = window.sessionStorage.getItem(GOOGLE_ONBOARDING_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as GoogleOnboardingDraft) : null;
  } catch {
    return null;
  }
};

interface WorkspaceProfileFieldsProps {
  fullName: string;
  onFullNameChange: (value: string) => void;
  requestedRole: UserRole;
  onRequestedRoleChange: (role: UserRole) => void;
  gradeLevel: string;
  onGradeLevelChange: (value: string) => void;
  schoolName: string;
  onSchoolNameChange: (value: string) => void;
}

const gradeLevels = ['Senior 1 (S1)', 'Senior 2 (S2)', 'Senior 3 (S3)', 'Senior 4 (S4)', 'Senior 5 (S5)', 'Senior 6 (S6)'];
const gradeLevelValues = gradeLevels;
const authInputClass = 'mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white';
const subjectOptions: { value: Subject; label: string }[] = [
  { value: 'physics', label: 'Physics' },
  { value: 'chemistry', label: 'Chemistry' },
  { value: 'biology', label: 'Biology' }
];

const GradeLevelField: React.FC<{ value: string; onChange: (value: string) => void }> = ({ value, onChange }) => {
  const [customGradeSelected, setCustomGradeSelected] = useState(false);
  const isListedGrade = gradeLevelValues.includes(value);
  const selectedGrade = isListedGrade ? value : (value || customGradeSelected) ? 'other' : '';

  return (
    <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
      Grade / class
      <select
        value={selectedGrade}
        onChange={event => {
          if (event.target.value === 'other') {
            setCustomGradeSelected(true);
            onChange('');
          } else {
            setCustomGradeSelected(false);
            onChange(event.target.value);
          }
        }}
        className={authInputClass}
      >
        <option value="">Choose your grade or class</option>
        {gradeLevels.map(option => (
          <option key={option} value={option}>{option}</option>
        ))}
        <option value="other">Other / not listed</option>
      </select>
      {selectedGrade === 'other' && (
        <input
          value={value}
          onChange={event => {
            setCustomGradeSelected(true);
            onChange(event.target.value);
          }}
          placeholder="Enter your grade or class"
          className={authInputClass}
          aria-label="Enter your grade or class"
        />
      )}
    </label>
  );
};

const SubjectSelectionField: React.FC<{
  label: string;
  selected: Subject[];
  onChange: (subjects: Subject[]) => void;
}> = ({ label, selected, onChange }) => (
  <fieldset>
    <legend className="text-sm font-medium text-slate-700 dark:text-slate-200">{label}</legend>
    <div className="mt-2 grid grid-cols-3 gap-2">
      {subjectOptions.map(subject => {
        const checked = selected.includes(subject.value);
        return (
          <label
            key={subject.value}
            className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${
              checked
                ? 'border-teal-500 bg-teal-50 text-teal-800 dark:border-teal-600 dark:bg-teal-950/40 dark:text-teal-200'
                : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
            }`}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => onChange(checked
                ? selected.filter(value => value !== subject.value)
                : [...selected, subject.value])}
              className="accent-teal-700"
            />
            {subject.label}
          </label>
        );
      })}
    </div>
  </fieldset>
);

const WorkspaceProfileFields: React.FC<WorkspaceProfileFieldsProps> = ({
  fullName,
  onFullNameChange,
  requestedRole,
  onRequestedRoleChange,
  gradeLevel,
  onGradeLevelChange,
  schoolName,
  onSchoolNameChange
}) => (
  <>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
        Full name
        <input required autoComplete="name" value={fullName} onChange={event => onFullNameChange(event.target.value)} className={authInputClass} />
      </label>
      <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
        I am joining as
        <select value={requestedRole} onChange={event => onRequestedRoleChange(event.target.value as UserRole)} className={authInputClass}>
          <option value="student">Student</option>
          <option value="teacher">Teacher</option>
          <option value="school">School administrator</option>
        </select>
      </label>
      {requestedRole === 'student' && (
        <GradeLevelField value={gradeLevel} onChange={onGradeLevelChange} />
      )}
      <label className={`block text-sm font-medium text-slate-700 dark:text-slate-200 ${requestedRole !== 'student' ? 'sm:col-span-2' : ''}`}>
        School or institution
        <input required autoComplete="organization" value={schoolName} onChange={event => onSchoolNameChange(event.target.value)} className={authInputClass} />
      </label>
    </div>
    {requestedRole !== 'student' && (
      <div className="rounded-xl border border-teal-100 bg-teal-50/70 p-4 text-sm leading-6 text-teal-900 dark:border-teal-900/50 dark:bg-teal-950/30 dark:text-teal-200">
        Student learning is available right away. Staff workspace access is reviewed separately.
      </div>
    )}
  </>
);

const GoogleLogo: React.FC = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.44a5.51 5.51 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.57-5.15 3.57-8.87Z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.11A12 12 0 0 0 12 24Z" />
    <path fill="#FBBC05" d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.6H1.28a12 12 0 0 0 0 10.8l4-3.11Z" />
    <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.11C6.23 6.87 8.88 4.76 12 4.76Z" />
  </svg>
);

export const AuthPage: React.FC = () => {
  const {
    signIn,
    signInWithGoogle,
    signUp,
    completeOnboarding,
    sendPasswordReset,
    updatePassword,
    route,
    setRoute,
    requestedRole,
    setRequestedRole,
    authError,
    clearAuthError,
    isPasswordRecovery,
    dataLoading,
    supabaseConfigured,
    showToast,
    role,
    isAuthenticated,
    needsOnboarding,
    studentProfile,
    accountProfileDetails,
    accountEmail,
    updateAccount,
    privacyPreferences,
    updatePrivacyPreferences,
    exportMyAccountData,
    deleteMyAccount,
    locale
  } = useApp();

  const [mode, setMode] = useState<AuthMode>(() =>
    isPasswordRecovery || window.location.hash.includes('type=recovery') ? 'new-password' : 'sign-in'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);
  const [fullName, setFullName] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [studentInterests, setStudentInterests] = useState<Subject[]>([]);
  const [teacherTitle, setTeacherTitle] = useState('');
  const [teacherSubjects, setTeacherSubjects] = useState<Subject[]>([]);
  const [teacherCredentialReference, setTeacherCredentialReference] = useState('');
  const [adminDistrict, setAdminDistrict] = useState('');
  const [schoolType, setSchoolType] = useState<AccountProfileDetails['schoolType']>('');
  const [institutionRegistrationReference, setInstitutionRegistrationReference] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [ageBracket, setAgeBracket] = useState<AgeBracket>(() => privacyPreferences.ageBracket ?? '13_to_15');
  const [guardianConsent, setGuardianConsent] = useState<boolean>(() => Boolean(privacyPreferences.guardianConsentConfirmed));
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState<boolean>(false);
  const [deleteTyped, setDeleteTyped] = useState<string>('');
  const [deletingAccount, setDeletingAccount] = useState<boolean>(false);

  useEffect(() => {
    if (isPasswordRecovery) {
      setMode('new-password');
    }
  }, [isPasswordRecovery]);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (needsOnboarding) {
      const draft = readGoogleDraft();
      setFullName(draft?.fullName || (studentProfile.name !== 'Student' ? studentProfile.name : ''));
      if (draft?.requestedRole) setRequestedRole(draft.requestedRole);
      setGradeLevel(draft?.gradeLevel ?? studentProfile.gradeLevel);
      setSchoolName(draft?.schoolName ?? studentProfile.school);
      setStudentInterests(accountProfileDetails.studentInterests);
      setTeacherTitle(accountProfileDetails.teacherTitle);
      setTeacherSubjects(accountProfileDetails.teacherSubjects);
      setTeacherCredentialReference(accountProfileDetails.teacherCredentialReference);
      setAdminDistrict(accountProfileDetails.adminDistrict);
      setSchoolType(accountProfileDetails.schoolType);
      setInstitutionRegistrationReference(accountProfileDetails.institutionRegistrationReference);
      return;
    }
    setFullName(studentProfile.name);
    setGradeLevel(studentProfile.gradeLevel);
    setSchoolName(studentProfile.school);
    setStudentInterests(accountProfileDetails.studentInterests);
    setTeacherTitle(accountProfileDetails.teacherTitle);
    setTeacherSubjects(accountProfileDetails.teacherSubjects);
    setTeacherCredentialReference(accountProfileDetails.teacherCredentialReference);
    setAdminDistrict(accountProfileDetails.adminDistrict);
    setSchoolType(accountProfileDetails.schoolType);
    setInstitutionRegistrationReference(accountProfileDetails.institutionRegistrationReference);

    if (route === 'auth' && !dataLoading && !isPasswordRecovery) {
      try {
        if (window.sessionStorage.getItem(GOOGLE_AUTH_REDIRECT_KEY) === '1') {
          window.sessionStorage.removeItem(GOOGLE_AUTH_REDIRECT_KEY);
          window.sessionStorage.removeItem(GOOGLE_ONBOARDING_DRAFT_KEY);
          showToast('Welcome back.', 'success');
          setRoute(role === 'teacher' ? 'teacher' : role === 'school' ? 'school' : 'student');
        }
      } catch {
        // Ignore storage errors and keep the user on Account settings.
      }
    }
  }, [
    dataLoading,
    isAuthenticated,
    isPasswordRecovery,
    needsOnboarding,
    role,
    route,
    setRequestedRole,
    setRoute,
    showToast,
    accountProfileDetails.adminDistrict,
    accountProfileDetails.institutionRegistrationReference,
    accountProfileDetails.schoolType,
    accountProfileDetails.studentInterests,
    accountProfileDetails.teacherCredentialReference,
    accountProfileDetails.teacherSubjects,
    accountProfileDetails.teacherTitle,
    studentProfile.gradeLevel,
    studentProfile.name,
    studentProfile.school
  ]);

  const handleGoogleSignIn = async () => {
    clearAuthError();
    setMessage('');
    setIsSubmitting(true);
    try {
      try {
        window.sessionStorage.setItem(GOOGLE_AUTH_REDIRECT_KEY, '1');
        if (mode === 'sign-up') {
          window.sessionStorage.setItem(
            GOOGLE_ONBOARDING_DRAFT_KEY,
            JSON.stringify({ fullName, requestedRole, gradeLevel, schoolName })
          );
        } else {
          window.sessionStorage.removeItem(GOOGLE_ONBOARDING_DRAFT_KEY);
        }
      } catch {
        // Ignore storage errors; onboarding can still collect missing fields.
      }
      await signInWithGoogle();
    } catch (error) {
      try {
        window.sessionStorage.removeItem(GOOGLE_AUTH_REDIRECT_KEY);
      } catch {
        // Ignore storage cleanup errors.
      }
      setMessage(error instanceof Error ? error.message : 'Google sign-in could not be started.');
      setIsSubmitting(false);
    }
  };

  const switchMode = (nextMode: AuthMode) => {
    clearAuthError();
    setMessage('');
    setMode(nextMode);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearAuthError();
    setMessage('');
    if (mode === 'new-password' && password !== confirmPassword) {
      setMessage('The passwords do not match. Please check both fields.');
      return;
    }
    setIsSubmitting(true);
    try {
      if (mode === 'sign-in') {
        const signedInRole = await signIn(email, password);
        showToast('Welcome back.', 'success');
        setRoute(signedInRole === 'teacher' ? 'teacher' : signedInRole === 'school' ? 'school' : 'student');
      } else if (mode === 'sign-up') {
        const hasSession = await signUp({
          email,
          password,
          fullName,
          requestedRole,
          gradeLevel,
          schoolName,
          ageBracket,
          guardianConsentConfirmed: guardianConsent
        });
        if (hasSession) {
          showToast(
            requestedRole === 'student'
              ? 'Your account is ready.'
              : 'Your account is ready. Staff access is pending review.',
            'success'
          );
          setRoute('student');
        } else {
          setMessage('Check your email to confirm your account, then return here to sign in. Staff workspace access is reviewed separately.');
        }
      } else if (mode === 'reset') {
        await sendPasswordReset(email);
        setMessage('If an account exists for that address, a password-reset link has been sent.');
      } else if (mode === 'new-password' || mode === 'change-password') {
        await updatePassword(password);
        if (mode === 'new-password') {
          setPasswordUpdated(true);
          setPassword('');
          setConfirmPassword('');
          showToast('Your password has been reset.', 'success');
        } else {
          showToast('Password updated.', 'success');
          setPassword('');
          setMessage('Your password has been updated.');
        }
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The request could not be completed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (mode === 'new-password' && passwordUpdated) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-gradient-to-b from-teal-50/70 via-slate-50 to-white px-4 py-10 dark:from-teal-950/20 dark:via-slate-950 dark:to-slate-950 sm:py-12">
        <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900 sm:p-9">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div className="mt-5 text-center">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Password reset complete</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Your new password is ready. You can now continue to your HezaLab workspace.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRoute(role === 'teacher' ? 'teacher' : role === 'school' ? 'school' : 'student')}
            className="mt-7 w-full rounded-xl bg-teal-700 px-4 py-3.5 font-semibold text-white transition hover:bg-teal-800"
          >
            Continue to HezaLab
          </button>
        </section>
      </div>
    );
  }

  if (mode === 'new-password') {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-gradient-to-b from-teal-50/70 via-slate-50 to-white px-4 py-10 dark:from-teal-950/20 dark:via-slate-950 dark:to-slate-950 sm:py-12">
        <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900 sm:p-9">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-700 text-white">
            <FlaskConical className="h-6 w-6" />
          </div>
          <div className="mt-6">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700 dark:text-teal-300">HezaLab account security</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Choose a new password</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Create a new password for your account. Use at least 8 characters and enter it the same way twice.
            </p>
          </div>

          <form onSubmit={submit} className="mt-7 space-y-5">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              New password
              <span className="relative mt-2 block">
                <input
                  required
                  minLength={8}
                  type={showResetPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  className={`${authInputClass} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowResetPassword(show => !show)}
                  className="absolute inset-y-0 right-0 inline-flex items-center px-4 text-slate-500 hover:text-teal-700 dark:hover:text-teal-300"
                  aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                >
                  {showResetPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </span>
              <span className="mt-1.5 block text-xs text-slate-500 dark:text-slate-400">Use at least 8 characters.</span>
            </label>

            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Confirm new password
              <input
                required
                minLength={8}
                type={showResetPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={event => setConfirmPassword(event.target.value)}
                className={authInputClass}
              />
            </label>

            {(authError || message) && (
              <div role={authError ? 'alert' : 'status'} className={`rounded-xl p-4 text-sm ${authError ? 'bg-rose-50 text-rose-800 dark:bg-rose-950/30 dark:text-rose-200' : 'bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200'}`}>
                {authError || message}
              </div>
            )}

            <button
              type="submit"
              disabled={!supabaseConfigured || isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3.5 font-semibold text-white shadow-md shadow-teal-700/15 transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}
              Save new password
            </button>
          </form>

          <div className="mt-6 flex items-start gap-2 border-t border-slate-100 pt-5 text-xs leading-5 text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
            Your password is securely updated through HezaLab authentication.
          </div>
        </section>
      </div>
    );
  }

  if (isAuthenticated && !isPasswordRecovery && needsOnboarding) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
        <section className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-teal-600 text-white flex items-center justify-center"><FlaskConical className="w-5 h-5" /></div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Complete your workspace registration</h1>
              <p className="text-sm text-slate-500">{accountEmail}</p>
            </div>
          </div>
          <form
            onSubmit={async event => {
              event.preventDefault();
              clearAuthError();
              setMessage('');
              setIsSubmitting(true);
              const ok = await completeOnboarding({ fullName, requestedRole, gradeLevel, schoolName });
              setIsSubmitting(false);
              if (ok) {
                try {
                  window.sessionStorage.removeItem(GOOGLE_ONBOARDING_DRAFT_KEY);
                  window.sessionStorage.removeItem(GOOGLE_AUTH_REDIRECT_KEY);
                } catch {
                  // Ignore storage cleanup errors.
                }
                showToast(
                  requestedRole === 'student'
                    ? 'Your account is ready.'
                    : 'Your account is ready. Staff access is pending review.',
                  'success'
                );
                setRoute('student');
              }
            }}
            className="mt-6 space-y-4"
          >
            <WorkspaceProfileFields
              fullName={fullName}
              onFullNameChange={setFullName}
              requestedRole={requestedRole}
              onRequestedRoleChange={setRequestedRole}
              gradeLevel={gradeLevel}
              onGradeLevelChange={setGradeLevel}
              schoolName={schoolName}
              onSchoolNameChange={setSchoolName}
            />
            {(authError || message) && (
              <div role={authError ? 'alert' : 'status'} className={`rounded-lg p-3 text-sm ${authError ? 'bg-rose-50 text-rose-800 dark:bg-rose-950/30 dark:text-rose-200' : 'bg-teal-50 text-teal-900 dark:bg-teal-950/30 dark:text-teal-200'}`}>
                {authError || message}
              </div>
            )}
            <button type="submit" disabled={isSubmitting} className="w-full inline-flex justify-center items-center gap-2 rounded-lg bg-teal-600 px-4 py-3 font-semibold text-white hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-50">
              {isSubmitting && <LoaderCircle className="w-4 h-4 animate-spin" />}
              Complete registration
            </button>
          </form>
        </section>
      </div>
    );
  }

  if (isAuthenticated && !isPasswordRecovery) {
    const roleLabel = role === 'school' ? 'School administrator' : role === 'teacher' ? 'Teacher' : 'Student';
    const profileSectionLabel = role === 'school' ? 'Institution profile' : role === 'teacher' ? 'Teaching profile' : 'Student profile';
    const profileSectionDescription = role === 'school'
      ? 'Manage your administrator identity and review your institution details.'
      : role === 'teacher'
        ? 'Manage your teaching identity and review your school affiliation.'
        : 'Manage your learner identity and learning details.';
    const initials = fullName.trim().split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase() || 'HL';

    return (
      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-700 dark:text-teal-300">Your HezaLab account</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Account settings</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">
            Manage your profile, learning details, and account security.
          </p>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,0.9fr)]">
          <div className="space-y-6">
            {mode === 'change-password' ? (
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-start gap-4 border-b border-slate-100 p-6 dark:border-slate-800 sm:p-8">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300">
                    <LockKeyhole className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Update your password</h2>
                    <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">
                          Choose a strong password of at least 8 characters to protect your account.
                    </p>
                  </div>
                </div>
                <form onSubmit={submit} className="space-y-5 p-6 sm:p-8">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                    New password
                    <input
                      required
                      minLength={8}
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </label>
                  {(authError || message) && (
                    <div role={authError ? 'alert' : 'status'} className={`rounded-xl p-4 text-sm ${authError ? 'bg-rose-50 text-rose-800 dark:bg-rose-950/30 dark:text-rose-200' : 'bg-teal-50 text-teal-900 dark:bg-teal-950/30 dark:text-teal-200'}`}>
                      {authError || message}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isSubmitting && <LoaderCircle className="h-4 w-4 animate-spin" />}
                      Update password
                    </button>
                    <button type="button" onClick={() => switchMode('sign-in')} className="rounded-xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
                      Cancel
                    </button>
                  </div>
                </form>
              </section>
            ) : (
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-4 border-b border-slate-100 p-6 dark:border-slate-800 sm:p-8">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-cyan-700 text-lg font-bold text-white shadow-sm">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Profile information</h2>
                    <p className="mt-1 truncate text-sm text-slate-500 dark:text-slate-400">{accountEmail}</p>
                  </div>
                    <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:bg-teal-950/50 dark:text-teal-200">
                      <CheckCircle2 className="h-3.5 w-3.5" /> {roleLabel}
                  </span>
                </div>
                  <div className="border-b border-slate-100 px-6 py-4 dark:border-slate-800 sm:px-8">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{profileSectionLabel}</h3>
                    <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">{profileSectionDescription}</p>
                  </div>
                {requestedRole !== 'student' && role === 'student' && (
                  <p className="mx-6 mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 sm:mx-8">
                      Your current account type is Student. Your request for {requestedRole === 'school' ? 'school administrator' : requestedRole} access is being reviewed.
                  </p>
                )}
                <form
                  onSubmit={async event => {
                    event.preventDefault();
                    setMessage('');
                    setProfileSaving(true);
                    try {
                      const updated = await updateAccount({
                        fullName,
                        gradeLevel,
                        studentInterests,
                        teacherTitle,
                        teacherSubjects,
                        teacherCredentialReference,
                        adminDistrict,
                        schoolType,
                        institutionRegistrationReference
                      });
                      if (updated) setMessage('Your profile details have been saved.');
                    } catch (error) {
                      setMessage(error instanceof Error ? error.message : 'Your profile could not be saved.');
                    } finally {
                      setProfileSaving(false);
                    }
                  }}
                  className="space-y-6 p-6 sm:p-8"
                >
                  <div className="grid gap-5 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                      Full name
                      <input
                        required
                        autoComplete="name"
                        value={fullName}
                        onChange={event => setFullName(event.target.value)}
                        className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </label>
                    {role === 'student' ? (
                      <GradeLevelField value={gradeLevel} onChange={setGradeLevel} />
                    ) : (
                      <div>
                        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">School or institution</p>
                        <p className="mt-2 flex min-h-12 items-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
                          {studentProfile.school || 'Not added yet'}
                        </p>
                        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                          {role === 'school' ? 'This institution is linked to your administrator profile.' : 'Institution details are maintained by your school administrator.'}
                        </p>
                      </div>
                    )}
                    {role === 'student' && (
                      <div className="sm:col-span-2">
                        <SubjectSelectionField
                          label="Science interests (optional)"
                          selected={studentInterests}
                          onChange={setStudentInterests}
                        />
                        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Choose subjects to help personalize your learning recommendations.</p>
                        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                          VR/AR calibration is handled on your device. HezaLab does not store body measurements in your student profile.
                        </p>
                      </div>
                    )}
                    {role === 'teacher' && (
                      <>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                          Professional title
                          <input
                            value={teacherTitle}
                            onChange={event => setTeacherTitle(event.target.value)}
                            placeholder="e.g. Science teacher"
                            className={authInputClass}
                          />
                        </label>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                          Credential reference <span className="font-normal text-slate-500">(optional)</span>
                          <input
                            value={teacherCredentialReference}
                            onChange={event => setTeacherCredentialReference(event.target.value)}
                            placeholder="Reference number, if applicable"
                            className={authInputClass}
                          />
                          <span className="mt-1.5 block text-xs font-normal text-slate-500 dark:text-slate-400">A reference can support review; it does not verify credentials by itself.</span>
                        </label>
                        <div className="sm:col-span-2">
                          <SubjectSelectionField
                            label="Subjects taught"
                            selected={teacherSubjects}
                            onChange={setTeacherSubjects}
                          />
                        </div>
                      </>
                    )}
                    {role === 'school' && (
                      <>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                          District
                          <input
                            value={adminDistrict}
                            onChange={event => setAdminDistrict(event.target.value)}
                            placeholder="Enter your district"
                            className={authInputClass}
                          />
                        </label>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                          Institution type
                          <select
                            value={schoolType}
                            onChange={event => setSchoolType(event.target.value as AccountProfileDetails['schoolType'])}
                            className={authInputClass}
                          >
                            <option value="">Choose institution type</option>
                            <option value="primary">Primary school</option>
                            <option value="secondary">Secondary school</option>
                            <option value="combined">Combined school</option>
                            <option value="technical">Technical / vocational school</option>
                            <option value="other">Other</option>
                          </select>
                        </label>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 sm:col-span-2">
                          Institution registration or license reference <span className="font-normal text-slate-500">(optional)</span>
                          <input
                            value={institutionRegistrationReference}
                            onChange={event => setInstitutionRegistrationReference(event.target.value)}
                            placeholder="Institution reference, if applicable"
                            className={authInputClass}
                          />
                        </label>
                      </>
                    )}
                  </div>
                  <div className="flex flex-col gap-4 border-t border-slate-100 pt-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                      {role === 'student' ? 'Your grade and profile details personalize your learning workspace.' : 'Your profile details identify you in your HezaLab workspace.'}
                    </p>
                    <button
                      type="submit"
                      disabled={profileSaving}
                      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {profileSaving && <LoaderCircle className="h-4 w-4 animate-spin" />}
                      {profileSaving ? 'Saving changes…' : 'Save changes'}
                    </button>
                  </div>
                  {message && <p role="status" className="text-sm font-medium text-teal-700 dark:text-teal-300">{message}</p>}
                </form>
              </section>
            )}
          </div>

          <aside className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <UserRound className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-semibold text-slate-900 dark:text-white">Account overview</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Your learning identity</p>
                </div>
              </div>
              <dl className="mt-6 space-y-4">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Account type</dt>
                  <dd className="mt-1 inline-flex rounded-full bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-800 dark:bg-teal-950/50 dark:text-teal-200">{roleLabel}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">School</dt>
                  <dd className="mt-1 flex items-start gap-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                    <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    {studentProfile.school || 'Not added yet'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Sign-in email</dt>
                  <dd className="mt-1 flex items-start gap-2 break-all text-sm font-medium text-slate-800 dark:text-slate-200">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    {accountEmail}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-semibold text-slate-900 dark:text-white">Security</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Protect your account</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-6 text-slate-600 dark:text-slate-400">
                Update your password regularly to keep your learning account secure.
              </p>
              <button
                type="button"
                onClick={() => switchMode('change-password')}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-teal-600 hover:text-teal-700 dark:border-slate-700 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:text-teal-300"
              >
                <LockKeyhole className="h-4 w-4" /> Change password
              </button>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">Consent, Minimization &amp; Retention</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Control optional learning analytics while keeping core practical assessments intact.
                </p>
              </div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                Age group (minor protection policy)
                <select
                  value={privacyPreferences.ageBracket ?? '13_to_15'}
                  onChange={e =>
                    void updatePrivacyPreferences({ ageBracket: e.target.value as AgeBracket })
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="under_13">Under 13 (COPPA / guardian authorization)</option>
                  <option value="13_to_15">13–15 (Guardian consent under Rwanda / GDPR rules)</option>
                  <option value="16_to_17">16–17 (Youth learner)</option>
                  <option value="18_plus">18+ (Adult learner / educator)</option>
                </select>
              </label>
              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(privacyPreferences.guardianConsentConfirmed)}
                  onChange={e =>
                    void updatePrivacyPreferences({ guardianConsentConfirmed: e.target.checked })
                  }
                  className="mt-0.5 accent-teal-600"
                />
                <span>
                  Guardian / school authorization confirmed for minor educational account use.
                </span>
              </label>
              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacyPreferences.analyticsConsent}
                  onChange={e =>
                    void updatePrivacyPreferences({
                      analyticsConsent: e.target.checked,
                      telemetryMinimized: e.target.checked ? privacyPreferences.telemetryMinimized : true
                    })
                  }
                  className="mt-0.5 accent-teal-600"
                />
                <span>
                  I consent to optional time-on-task analytics for improvement feedback (revocable anytime).
                </span>
              </label>
              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacyPreferences.telemetryMinimized}
                  onChange={e =>
                    void updatePrivacyPreferences({ telemetryMinimized: e.target.checked })
                  }
                  className="mt-0.5 accent-teal-600"
                />
                <span>
                  Minimize behavioral telemetry (store only scores, completion &amp; concept gaps; omit session timers).
                </span>
              </label>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                Personal telemetry retention window
                <select
                  value={privacyPreferences.dataRetentionDays}
                  onChange={e =>
                    void updatePrivacyPreferences({
                      dataRetentionDays: Number(e.target.value) as 90 | 180 | 365 | 730
                    })
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value={90}>90 days</option>
                  <option value={180}>180 days</option>
                  <option value={365}>365 days</option>
                  <option value={730}>730 days</option>
                </select>
              </label>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <button
                  type="button"
                  onClick={async () => {
                    const data = await exportMyAccountData();
                    if (!data) return;
                    triggerTextDownload(
                      `hezalab-personal-data-${new Date().toISOString().slice(0, 10)}.json`,
                      JSON.stringify(data, null, 2),
                      'application/json;charset=utf-8'
                    );
                    showToast('Personal data archive downloaded.', 'success');
                  }}
                  className="w-full rounded-xl border border-teal-600 px-4 py-2 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/30"
                >
                  {translate(locale, 'dataExportTitle')}
                </button>

                {!confirmDeleteOpen ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="w-full rounded-xl border border-rose-300 dark:border-rose-800 px-4 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    {translate(locale, 'deleteAccountTitle')}
                  </button>
                ) : (
                  <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-3 space-y-2 text-xs">
                    <p className="font-semibold text-rose-900 dark:text-rose-200">
                      Permanent Erasure: Type DELETE to confirm removing your profile and submissions.
                    </p>
                    <input
                      type="text"
                      value={deleteTyped}
                      onChange={e => setDeleteTyped(e.target.value)}
                      placeholder="Type DELETE"
                      aria-label="Type DELETE to confirm account erasure"
                      className="w-full rounded-lg border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-slate-900 dark:text-white"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={deleteTyped.trim().toUpperCase() !== 'DELETE' || deletingAccount}
                        onClick={async () => {
                          setDeletingAccount(true);
                          await deleteMyAccount();
                          setDeletingAccount(false);
                        }}
                        className="flex-1 rounded-lg bg-rose-700 px-3 py-1.5 font-semibold text-white hover:bg-rose-600 disabled:opacity-50"
                      >
                        {deletingAccount ? 'Deleting…' : 'Confirm Erase'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteOpen(false);
                          setDeleteTyped('');
                        }}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <button
              type="button"
              onClick={() => setRoute(role === 'teacher' ? 'teacher' : role === 'school' ? 'school' : 'student')}
              className="group flex w-full items-center justify-between rounded-2xl bg-gradient-to-r from-teal-700 to-cyan-700 p-5 text-left text-white shadow-sm transition hover:from-teal-800 hover:to-cyan-800"
            >
              <span>
                <span className="block text-sm font-semibold">Back to your workspace</span>
                <span className="mt-1 block text-xs text-teal-50/80">Continue learning on HezaLab</span>
              </span>
              <ArrowUpRight className="h-5 w-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </button>
          </aside>
        </div>
      </section>
    );
  }

  const title = mode === 'sign-up' ? 'Create your account'
    : mode === 'reset' ? 'Reset your password'
    : mode === 'change-password' ? 'Choose a new password'
    : 'Welcome back';
  const isSignUp = mode === 'sign-up';

  return (
    <div className={`min-h-[70vh] flex items-center justify-center px-4 py-10 sm:py-12 ${isSignUp ? 'bg-gradient-to-b from-teal-50/70 via-slate-50 to-white dark:from-teal-950/20 dark:via-slate-950 dark:to-slate-950' : ''}`}>
      <section className={`w-full ${isSignUp ? 'max-w-3xl p-6 sm:p-9' : 'max-w-lg p-6 sm:p-8'} rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-900/5`}>
        <button onClick={() => setRoute('landing')} className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-teal-600">
          <ArrowLeft className="w-4 h-4" /> Back to HezaLab
        </button>
        <div className="mt-6 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-teal-600 text-white flex items-center justify-center"><FlaskConical className="w-5 h-5" /></div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{title}</h1>
            {isSignUp && (
              <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
                Join HezaLab to explore virtual science labs and keep track of your learning.
              </p>
            )}
          </div>
        </div>

        {!supabaseConfigured && (
          <div role="alert" className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            Supabase is not configured. Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in your local environment, then restart Vite.
          </div>
        )}

        <form onSubmit={submit} className="mt-7 space-y-5">
          {mode === 'sign-up' && (
            <WorkspaceProfileFields
              fullName={fullName}
              onFullNameChange={setFullName}
              requestedRole={requestedRole}
              onRequestedRoleChange={setRequestedRole}
              gradeLevel={gradeLevel}
              onGradeLevelChange={setGradeLevel}
              schoolName={schoolName}
              onSchoolNameChange={setSchoolName}
            />
          )}
          <div className={isSignUp ? 'grid gap-4 border-t border-slate-100 pt-5 dark:border-slate-800 sm:grid-cols-2' : 'space-y-4'}>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Email address
              <input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} className={authInputClass} />
            </label>
            {(mode === 'sign-in' || mode === 'sign-up' || mode === 'change-password') && (
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                {mode === 'change-password' ? 'New password' : 'Password'}
                <input required minLength={8} type="password" autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} value={password} onChange={event => setPassword(event.target.value)} className={authInputClass} />
                {mode !== 'sign-in' && <span className="mt-1 block text-xs text-slate-500">Use at least 8 characters.</span>}
              </label>
            )}
          </div>
          {(authError || message) && (
            <div role={authError ? 'alert' : 'status'} className={`rounded-lg p-3 text-sm ${authError ? 'bg-rose-50 text-rose-800 dark:bg-rose-950/30 dark:text-rose-200' : 'bg-teal-50 text-teal-900 dark:bg-teal-950/30 dark:text-teal-200'}`}>
              {authError || message}
            </div>
          )}
          {mode === 'sign-up' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs leading-5 text-slate-600 dark:text-slate-300 space-y-2.5">
              <div>
                <strong>Data Minimization &amp; Child Privacy:</strong> HezaLab collects only your name, grade, and school for academic records. Zero behavioral ads; optional session timers stay off until opted in.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <label className="block font-medium text-slate-700 dark:text-slate-200">
                  Age group
                  <select
                    value={ageBracket}
                    onChange={e => setAgeBracket(e.target.value as AgeBracket)}
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                  >
                    <option value="under_13">Under 13 (Guardian/school permission required)</option>
                    <option value="13_to_15">13–15 (Guardian/school permission)</option>
                    <option value="16_to_17">16–17</option>
                    <option value="18_plus">18+</option>
                  </select>
                </label>
                {(ageBracket === 'under_13' || ageBracket === '13_to_15') && (
                  <label className="flex items-start gap-2 cursor-pointer pt-4 sm:pt-5">
                    <input
                      type="checkbox"
                      required
                      checked={guardianConsent}
                      onChange={e => setGuardianConsent(e.target.checked)}
                      className="mt-0.5 accent-teal-600"
                    />
                    <span>Parent/guardian or school authorization confirmed for minor account.</span>
                  </label>
                )}
              </div>
              <button
                type="button"
                onClick={() => setRoute('trust')}
                className="font-semibold text-teal-700 dark:text-teal-400 hover:underline"
              >
                Read Safety Disclaimer &amp; Minor Privacy Policy →
              </button>
            </div>
          )}
          <button type="submit" disabled={!supabaseConfigured || isSubmitting} className={`w-full inline-flex justify-center items-center gap-2 rounded-xl bg-teal-700 px-4 py-3.5 font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 ${isSignUp ? 'shadow-md shadow-teal-700/15' : ''}`}>
            {isSubmitting && <LoaderCircle className="w-4 h-4 animate-spin" />}
            {mode === 'sign-up' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}
          </button>
        </form>

        {(mode === 'sign-in' || mode === 'sign-up') && (
          <div className="mt-4">
            <div className="relative flex items-center py-2">
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              <span className="mx-3 shrink text-xs uppercase tracking-wide text-slate-400">or</span>
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            </div>
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={!supabaseConfigured || isSubmitting}
              className="mt-2 w-full inline-flex justify-center items-center gap-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-3 font-semibold text-slate-700 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <GoogleLogo />
              Continue with Google
            </button>
          </div>
        )}

        <div className="mt-5 flex flex-wrap justify-between gap-3 text-sm">
          {mode === 'sign-in' && (
            <>
              <button onClick={() => switchMode('sign-up')} className="text-teal-700 dark:text-teal-300 hover:underline">Create account</button>
              <button onClick={() => switchMode('reset')} className="text-slate-500 hover:underline">Forgot password?</button>
            </>
          )}
          {mode !== 'sign-in' && (
            <button onClick={() => switchMode('sign-in')} className="text-teal-700 dark:text-teal-300 hover:underline">Back to sign in</button>
          )}
        </div>
      </section>
    </div>
  );
};

export default AuthPage;

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { lazy, Suspense, useEffect, useRef } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { resolveRouteAccess } from './utils/routeGuard';
import { translate } from './i18n/translations';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { CheckCircle2, Info, AlertTriangle } from 'lucide-react';

const LandingPage = lazy(() => import('./components/landing/LandingPage').then(module => ({ default: module.LandingPage })));
const StudentDashboard = lazy(() => import('./components/student/StudentDashboard').then(module => ({ default: module.StudentDashboard })));
const LabView = lazy(() => import('./components/lab/LabView').then(module => ({ default: module.LabView })));
const ExperimentLibrary = lazy(() => import('./components/library/ExperimentLibrary').then(module => ({ default: module.ExperimentLibrary })));
const TeacherDashboard = lazy(() => import('./components/teacher/TeacherDashboard').then(module => ({ default: module.TeacherDashboard })));
const SchoolDashboard = lazy(() => import('./components/school/SchoolDashboard').then(module => ({ default: module.SchoolDashboard })));
const ImmersiveDemo = lazy(() => import('./components/immersive/ImmersiveDemo').then(module => ({ default: module.ImmersiveDemo })));
const OfflineDemo = lazy(() => import('./components/offline/OfflineDemo').then(module => ({ default: module.OfflineDemo })));
const AuthPage = lazy(() => import('./components/auth/AuthPage').then(module => ({ default: module.AuthPage })));
const AdminDashboard = lazy(() => import('./components/admin/AdminDashboard').then(module => ({ default: module.AdminDashboard })));
const TeacherAiStudio = lazy(() => import('./components/teacher/TeacherAiStudio').then(module => ({ default: module.TeacherAiStudio })));
const TrustAndPrivacyPage = lazy(() => import('./components/legal/TrustAndPrivacyPage').then(module => ({ default: module.TrustAndPrivacyPage })));
const StatusPage = lazy(() => import('./components/common/StatusPage').then(module => ({ default: module.StatusPage })));

const RouteFallback = () => (
  <div className="min-h-[50vh] flex items-center justify-center" role="status" aria-live="polite">
    <div className="w-8 h-8 rounded-full border-2 border-slate-300 border-t-teal-600 animate-spin" />
    <span className="sr-only">Loading page...</span>
  </div>
);

const AppContent: React.FC = () => {
  const {
    route,
    toasts,
    isAuthenticated,
    isPlatformAdmin,
    needsOnboarding,
    authLoading,
    dataLoading,
    dataError,
    reloadAppData,
    role,
    requestedRole,
    setRoute,
    joinClassroom,
    experiments,
    selectedExperimentId,
    locale
  } = useApp();

  const joinParamHandledRef = useRef<string | null>(null);

  // Classroom invite deep links (/?join=CODE) shared by teachers and LMS workflows.
  useEffect(() => {
    if (authLoading || dataLoading || !isAuthenticated || needsOnboarding) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('join')?.trim().toUpperCase();
    if (!code) return;
    params.delete('join');
    const remaining = params.toString();
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${remaining ? `?${remaining}` : ''}${window.location.hash}`
    );
    if (joinParamHandledRef.current === code) return;
    joinParamHandledRef.current = code;
    void joinClassroom(code).then(joined => {
      if (joined && role === 'student') setRoute('student');
    });
  }, [authLoading, dataLoading, isAuthenticated, needsOnboarding, joinClassroom, role, setRoute]);

  useEffect(() => {
    const experiment = experiments.find(item => item.id === selectedExperimentId);
    const routeTitle = route === 'lab' && experiment
      ? `${experiment.title} | HezaLab Africa`
      : `${route === 'landing' ? 'Virtual Science Labs' : route.charAt(0).toUpperCase() + route.slice(1)} | HezaLab Africa`;
    document.title = routeTitle;
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (description) {
      description.content = route === 'landing'
        ? 'Interactive physics, chemistry, and biology virtual laboratories for students and schools.'
        : `${routeTitle}. Explore practical science learning with HezaLab Africa.`;
    }
  }, [experiments, route, selectedExperimentId]);

  const renderCurrentRoute = () => {
    const access = resolveRouteAccess({
      route,
      authLoading,
      dataLoading,
      isAuthenticated,
      isPlatformAdmin,
      needsOnboarding,
      role,
      requestedRole,
      dataError
    });

    if (access.kind === 'loading') return <RouteFallback />;
    if (access.kind === 'auth') return <AuthPage />;
    if (access.kind === 'admin-denied') {
      return (
        <section className="max-w-2xl mx-auto px-4 py-20 text-center">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Administrator access required</h1>
          <p className="mt-3 text-sm text-slate-500">This area is only available to designated HezaLab platform administrators.</p>
          <button onClick={() => setRoute(role === 'teacher' ? 'teacher' : role === 'school' ? 'school' : 'student')} className="mt-6 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white">
            Open my workspace
          </button>
        </section>
      );
    }
    if (access.kind === 'role-denied') {
      return (
        <section className="max-w-2xl mx-auto px-4 py-20 text-center">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">This workspace is not available</h1>
          <p className="mt-3 text-sm text-slate-500">
            {access.pendingApproval
              ? `Your ${requestedRole} access request is waiting for school administrator approval.`
              : `Your account has ${role} access. You cannot open the ${access.requiredRole} workspace.`}
          </p>
          <button onClick={() => setRoute(role === 'teacher' ? 'teacher' : role === 'school' ? 'school' : 'student')} className="mt-6 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white">
            Open my workspace
          </button>
        </section>
      );
    }
    if (access.kind === 'data-error') {
      return (
        <section className="max-w-2xl mx-auto px-4 py-20 text-center" role="alert">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Could not load your workspace</h1>
          <p className="mt-3 text-sm text-slate-500">{access.message}</p>
          <button onClick={() => void reloadAppData()} className="mt-6 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white">Try again</button>
        </section>
      );
    }

    switch (route) {
      case 'landing':
        return <LandingPage />;
      case 'auth':
      case 'account':
        return <AuthPage />;
      case 'admin':
        return <AdminDashboard />;
      case 'student':
        return <StudentDashboard />;
      case 'lab':
        return <LabView />;
      case 'experiments':
        return <ExperimentLibrary />;
      case 'teacher':
        return <TeacherDashboard />;
      case 'school':
        return <SchoolDashboard />;
      case 'immersive':
        return <ImmersiveDemo />;
      case 'offline':
        return <OfflineDemo />;
      case 'ai-studio':
        return <TeacherAiStudio />;
      case 'trust':
        return <TrustAndPrivacyPage />;
      case 'status':
        return <StatusPage />;
      case 'not-found':
        return (
          <section className="max-w-2xl mx-auto px-4 py-24 text-center">
            <p className="text-sm font-semibold text-teal-600">404</p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">Page not found</h1>
            <p className="mt-3 text-sm text-slate-500">The page may have moved or the address may be incorrect.</p>
            <button onClick={() => setRoute('landing')} className="mt-6 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white">Return home</button>
          </section>
        );
      default:
        return <LandingPage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-slate-900 focus:shadow-lg">
        {translate(locale, 'skipToContent')}
      </a>
      <Navbar />
      
      <main id="main-content" className="flex-1">
        <Suspense fallback={<RouteFallback />}>
          {renderCurrentRoute()}
        </Suspense>
      </main>

      <Footer />

      {/* Toast Notification Container */}
      <div aria-live="polite" aria-relevant="additions" className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map(toast => {
          let icon = <CheckCircle2 className="w-4 h-4 text-teal-500" />;
          if (toast.type === 'warning') icon = <AlertTriangle className="w-4 h-4 text-amber-500" />;
          if (toast.type === 'info') icon = <Info className="w-4 h-4 text-sky-500" />;

          return (
            <div
              key={toast.id}
              className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 text-xs font-medium transition-all duration-200"
            >
              {icon}
              <span>{toast.message}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

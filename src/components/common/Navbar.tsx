import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Locale, ScreenRoute } from '../../types';
import { SUPPORTED_LOCALES, translate } from '../../i18n/translations';
import {
  FlaskConical,
  Sun,
  Moon,
  Menu,
  X,
  GraduationCap,
  Users,
  Building2,
  WifiOff,
  LogIn,
  LogOut,
  ShieldCheck,
  Eye,
  Globe
} from 'lucide-react';

const roleIcons = {
  student: GraduationCap,
  teacher: Users,
  school: Building2
};

export const Navbar: React.FC = () => {
  const {
    role,
    route,
    setRoute,
    theme,
    toggleTheme,
    locale,
    setLocale,
    accessibility,
    updateAccessibility,
    isOfflineSimulated,
    offlineSyncQueue,
    isAuthenticated,
    isPlatformAdmin,
    signOut,
    studentProfile
  } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setA11yOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navLinks: { label: string; route: ScreenRoute }[] = [
    { label: translate(locale, 'navOverview'), route: 'landing' },
    { label: translate(locale, 'navVirtualLab'), route: 'lab' },
    { label: translate(locale, 'navHezaAi'), route: 'ai-studio' },
    { label: translate(locale, 'navExperiments'), route: 'experiments' },
    { label: translate(locale, 'navImmersive'), route: 'immersive' },
    { label: translate(locale, 'navOffline'), route: 'offline' }
  ];
  const RoleIcon = roleIcons[role];
  const dashboardRoute: ScreenRoute = role === 'teacher' ? 'teacher' : role === 'school' ? 'school' : 'student';
  const dashboardLabel = role === 'teacher' ? 'Teacher Dashboard' : role === 'school' ? 'School Dashboard' : 'Student Dashboard';
  const activeRoleBtnClass =
    role === 'teacher'
      ? 'bg-indigo-600 text-white'
      : role === 'school'
        ? 'bg-amber-700 text-white'
        : 'bg-teal-600 text-white';

  const navigate = (nextRoute: ScreenRoute) => {
    setRoute(nextRoute);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 h-16">
          <button onClick={() => navigate('landing')} className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-md whitespace-nowrap shrink-0">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-tr from-slate-900 to-teal-700 dark:from-teal-600 dark:to-cyan-400 flex items-center justify-center text-white">
              <FlaskConical className="w-5 h-5" />
            </span>
            <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              HezaLab <span className="text-teal-600 dark:text-teal-400">Africa</span>
            </span>
          </button>

          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-6 text-sm font-medium">
            {navLinks.map(link => (
              <button
                key={link.route}
                onClick={() => navigate(link.route)}
                aria-current={route === link.route ? 'page' : undefined}
                className={`py-1 transition-colors hover:text-teal-600 whitespace-nowrap shrink-0 ${route === link.route ? 'text-teal-600 dark:text-teal-400 font-semibold' : 'text-slate-600 dark:text-slate-300'}`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {isOfflineSimulated && (
              <button onClick={() => navigate('offline')} className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 whitespace-nowrap" aria-label={`${offlineSyncQueue.length} records awaiting sync`}>
                <WifiOff className="w-3.5 h-3.5" /> Offline · {offlineSyncQueue.length}
              </button>
            )}
            {isAuthenticated ? (
              <>
                <button
                  onClick={() => navigate(dashboardRoute)}
                  className={`hidden sm:inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    route === dashboardRoute
                      ? activeRoleBtnClass
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <RoleIcon className={`w-4 h-4 ${route === dashboardRoute ? 'text-white' : 'text-teal-600 dark:text-teal-400'}`} />
                  <span>{dashboardLabel}</span>
                </button>
                <button
                  onClick={() => navigate('account')}
                  className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap max-w-[140px] ${
                    route === 'account'
                      ? 'border-teal-500 text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">{studentProfile.name || 'Account'}</span>
                </button>
                {isPlatformAdmin && (
                  <button
                    onClick={() => navigate('admin')}
                    className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      route === 'admin'
                        ? 'border-rose-700 bg-rose-700 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> Admin
                  </button>
                )}
                <button onClick={() => void signOut()} className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap" aria-label={translate(locale, 'signOut')}>
                  <LogOut className="w-3.5 h-3.5" /> {translate(locale, 'signOut')}
                </button>
              </>
            ) : (
              <button onClick={() => navigate('auth')} className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-500 whitespace-nowrap">
                <LogIn className="w-3.5 h-3.5" /> {translate(locale, 'signIn')}
              </button>
            )}
            <div className="relative flex items-center gap-1">
              <label htmlFor="navbar-locale-select" className="sr-only">Language</label>
              <Globe className="w-3.5 h-3.5 text-slate-500 hidden md:block" aria-hidden="true" />
              <select
                id="navbar-locale-select"
                value={locale}
                onChange={e => setLocale(e.target.value as Locale)}
                aria-label="Interface language"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-1.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase"
              >
                {SUPPORTED_LOCALES.map(loc => (
                  <option key={loc.code} value={loc.code} className="bg-white dark:bg-slate-900">
                    {loc.code.toUpperCase()} · {loc.nativeLabel}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setA11yOpen(o => !o)}
                aria-expanded={a11yOpen}
                aria-label={translate(locale, 'accessibilityMenu')}
                title={translate(locale, 'accessibilityMenu')}
                className={`p-2 rounded-lg transition-colors ${
                  accessibility.highContrast || accessibility.largeText || accessibility.reducedMotion || accessibility.lowBandwidth
                    ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Eye className="w-4 h-4" />
              </button>

              {a11yOpen && (
                <div
                  role="dialog"
                  aria-label={translate(locale, 'accessibilityMenu')}
                  className="absolute right-0 top-11 z-50 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 shadow-xl text-xs space-y-2.5"
                >
                  <div className="font-bold text-slate-900 dark:text-white">{translate(locale, 'accessibilityMenu')}</div>
                  {(
                    [
                      ['highContrast', translate(locale, 'highContrast')],
                      ['largeText', translate(locale, 'largeText')],
                      ['reducedMotion', translate(locale, 'reducedMotion')],
                      ['lowBandwidth', translate(locale, 'lowBandwidth')]
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200 cursor-pointer">
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={accessibility[key]}
                        onChange={e => updateAccessibility({ [key]: e.target.checked })}
                        className="accent-teal-600"
                      />
                    </label>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setA11yOpen(false);
                      navigate('trust');
                    }}
                    className="w-full pt-2 border-t border-slate-200 dark:border-slate-800 text-left font-semibold text-teal-700 dark:text-teal-400 hover:underline"
                  >
                    {translate(locale, 'navTrust')} →
                  </button>
                </div>
              )}
            </div>
            <button onClick={toggleTheme} className="p-2 text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Toggle color theme">
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button onClick={() => setMobileMenuOpen(open => !open)} className="lg:hidden p-2 text-slate-600 dark:text-slate-300 rounded-lg" aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={mobileMenuOpen}>
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav aria-label="Mobile navigation" className="lg:hidden px-4 pt-2 pb-5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1">
          {navLinks.map(link => (
            <button key={link.route} onClick={() => navigate(link.route)} className={`w-full text-left px-3 py-2.5 rounded-lg text-sm ${route === link.route ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300' : 'text-slate-600 dark:text-slate-300'}`}>
              {link.label}
            </button>
          ))}
          {isAuthenticated ? (
            <>
              <button onClick={() => navigate(dashboardRoute)} className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-slate-700 dark:text-slate-200">{dashboardLabel}</button>
              <button onClick={() => navigate('account')} className="w-full text-left px-3 py-2.5 rounded-lg text-sm text-slate-600 dark:text-slate-300">Account settings</button>
              {isPlatformAdmin && <button onClick={() => navigate('admin')} className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-rose-700 dark:text-rose-400">Admin Console</button>}
              <button onClick={() => { setMobileMenuOpen(false); void signOut(); }} className="w-full text-left px-3 py-2.5 rounded-lg text-sm text-rose-700">Sign out</button>
            </>
          ) : (
            <button onClick={() => navigate('auth')} className="w-full mt-2 py-2.5 px-4 text-center text-sm font-semibold text-white bg-teal-600 rounded-lg">Sign in / Create account</button>
          )}
        </nav>
      )}
    </header>
  );
};

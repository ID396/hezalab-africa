/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { RefreshCw, Settings } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export type DashboardRoleTheme = 'student' | 'teacher' | 'school' | 'admin';

export interface DashboardNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
}

interface DashboardShellProps {
  roleTheme: DashboardRoleTheme;
  workspaceLabel: string;
  title: string;
  subtitle: string;
  navItems: DashboardNavItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  actions?: React.ReactNode;
  sidebarFooter?: React.ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  children: React.ReactNode;
}

const THEME_STYLES: Record<
  DashboardRoleTheme,
  {
    sidebar: string;
    sidebarBorder: string;
    brandText: string;
    workspaceKicker: string;
    navActive: string;
    navInactive: string;
    navCountActive: string;
    navCountInactive: string;
    mobileTabActive: string;
    mobileTabInactive: string;
    headerAccent: string;
    footerDivider: string;
    footerButton: string;
  }
> = {
  student: {
    sidebar: 'bg-white dark:bg-slate-900',
    sidebarBorder: 'border-slate-200 dark:border-slate-800',
    brandText: 'text-teal-700 dark:text-teal-400',
    workspaceKicker: 'text-teal-700 dark:text-teal-400',
    navActive: 'bg-teal-50 text-teal-900 dark:bg-teal-950/60 dark:text-teal-100',
    navInactive: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white',
    navCountActive: 'text-teal-700 dark:text-teal-300',
    navCountInactive: 'text-slate-400 dark:text-slate-500',
    mobileTabActive: 'bg-teal-600 text-white',
    mobileTabInactive: 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700',
    headerAccent: 'text-teal-700 dark:text-teal-400',
    footerDivider: 'border-slate-200 dark:border-slate-800',
    footerButton: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
  },
  teacher: {
    sidebar: 'bg-indigo-950 dark:bg-slate-900',
    sidebarBorder: 'border-indigo-900 dark:border-slate-800',
    brandText: 'text-indigo-200 dark:text-indigo-300',
    workspaceKicker: 'text-indigo-300 dark:text-indigo-400',
    navActive: 'bg-indigo-600 text-white',
    navInactive: 'text-indigo-100/80 hover:bg-indigo-900/70 hover:text-white dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white',
    navCountActive: 'text-indigo-100',
    navCountInactive: 'text-indigo-300/70 dark:text-slate-400',
    mobileTabActive: 'bg-indigo-600 text-white',
    mobileTabInactive: 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700',
    headerAccent: 'text-indigo-700 dark:text-indigo-400',
    footerDivider: 'border-indigo-900 dark:border-slate-800',
    footerButton: 'text-indigo-100/80 hover:bg-indigo-900/70 hover:text-white dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
  },
  school: {
    sidebar: 'bg-stone-100 dark:bg-slate-900',
    sidebarBorder: 'border-stone-200 dark:border-slate-800',
    brandText: 'text-amber-800 dark:text-amber-400',
    workspaceKicker: 'text-amber-800 dark:text-amber-400',
    navActive: 'bg-white text-slate-900 shadow-xs border border-stone-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white',
    navInactive: 'text-slate-600 hover:bg-stone-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white',
    navCountActive: 'text-amber-700 dark:text-amber-400',
    navCountInactive: 'text-slate-500 dark:text-slate-400',
    mobileTabActive: 'bg-amber-700 text-white',
    mobileTabInactive: 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700',
    headerAccent: 'text-amber-700 dark:text-amber-400',
    footerDivider: 'border-stone-200 dark:border-slate-800',
    footerButton: 'text-slate-600 hover:bg-stone-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
  },
  admin: {
    sidebar: 'bg-slate-900 dark:bg-slate-950',
    sidebarBorder: 'border-slate-800',
    brandText: 'text-rose-300',
    workspaceKicker: 'text-rose-300',
    navActive: 'bg-rose-700 text-white',
    navInactive: 'text-slate-300 hover:bg-slate-800 hover:text-white',
    navCountActive: 'text-rose-100',
    navCountInactive: 'text-slate-400',
    mobileTabActive: 'bg-rose-700 text-white',
    mobileTabInactive: 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700',
    headerAccent: 'text-rose-700 dark:text-rose-400',
    footerDivider: 'border-slate-800',
    footerButton: 'text-slate-300 hover:bg-slate-800 hover:text-white'
  }
};

export const DashboardShell: React.FC<DashboardShellProps> = ({
  roleTheme,
  workspaceLabel,
  title,
  subtitle,
  navItems,
  activeTab,
  onTabChange,
  actions,
  sidebarFooter,
  onRefresh,
  refreshing = false,
  children
}) => {
  const { setRoute, studentProfile, accountEmail, schoolBranding } = useApp();
  const styles = THEME_STYLES[roleTheme];
  const brandLogoUrl = schoolBranding?.logoUrl.trim() || '';
  const brandDisplayName = schoolBranding?.displayName.trim() || '';

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col lg:flex-row">
        {/* Desktop Role Sidebar */}
        <aside
          aria-label={`${workspaceLabel} navigation`}
          className={`hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between border-r ${styles.sidebar} ${styles.sidebarBorder} p-5`}
        >
          <div className="space-y-6">
            <div className="space-y-1 px-2">
              <p className={`text-xs font-semibold ${styles.workspaceKicker}`}>
                {workspaceLabel}
              </p>
              {(brandLogoUrl || brandDisplayName) && (
                <div className="flex items-center gap-2 pt-1">
                  {brandLogoUrl && (
                    <img
                      src={brandLogoUrl}
                      alt={`${brandDisplayName || schoolBranding?.schoolName || 'School'} logo`}
                      className="h-8 w-8 rounded-md object-contain bg-white/80 dark:bg-slate-800/80 p-0.5 shrink-0"
                      loading="lazy"
                    />
                  )}
                  {brandDisplayName && (
                    <p
                      className="text-sm font-bold truncate"
                      style={{ color: schoolBranding?.primaryColor || undefined }}
                    >
                      {brandDisplayName}
                    </p>
                  )}
                </div>
              )}
              <p className={`text-sm font-semibold truncate ${roleTheme === 'teacher' || roleTheme === 'admin' ? 'text-white dark:text-slate-100' : 'text-slate-900 dark:text-white'}`}>
                {studentProfile.name || 'Account'}
              </p>
              {accountEmail && (
                <p className={`text-xs truncate ${roleTheme === 'teacher' ? 'text-indigo-200/70 dark:text-slate-400' : roleTheme === 'admin' ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}`}>
                  {accountEmail}
                </p>
              )}
            </div>

            <nav className="space-y-1">
              {navItems.map(item => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive ? styles.navActive : styles.navInactive
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.count === 'number' && (
                      <span className={`font-mono text-xs tabular-nums ${isActive ? styles.navCountActive : styles.navCountInactive}`}>
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className={`mt-8 space-y-2 border-t pt-4 ${styles.footerDivider}`}>
            {sidebarFooter}
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${styles.footerButton}`}
              >
                <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`} />
                <span>Refresh data</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setRoute('account')}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${styles.footerButton}`}
            >
              <Settings className="h-3.5 w-3.5 shrink-0" />
              <span>Account settings</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace Viewport */}
        <div className="min-w-0 flex-1">
          {/* Contextual Header */}
          <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 sm:px-8 py-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0 space-y-1">
                <p className={`text-xs font-semibold ${styles.headerAccent}`}>
                  {workspaceLabel}
                </p>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                  {title}
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {subtitle}
                </p>
              </div>
              {actions && (
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {actions}
                </div>
              )}
            </div>

            {/* Mobile / Tablet Section Switcher */}
            <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1 lg:hidden">
              {navItems.map(item => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      isActive ? styles.mobileTabActive : styles.mobileTabInactive
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.label}</span>
                    {typeof item.count === 'number' && (
                      <span className="font-mono tabular-nums opacity-80">{item.count}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Content Body */}
          <div className="px-4 sm:px-8 py-7 space-y-7">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { resolveRouteAccess, type RouteAccessInput } from './routeGuard';

const baseInput: RouteAccessInput = {
  route: 'landing',
  authLoading: false,
  dataLoading: false,
  isAuthenticated: false,
  isPlatformAdmin: false,
  needsOnboarding: false,
  role: 'student',
  requestedRole: 'student',
  dataError: null
};

describe('resolveRouteAccess', () => {
  it('allows public routes without authentication', () => {
    expect(resolveRouteAccess({ ...baseInput, route: 'landing' })).toEqual({ kind: 'allow' });
    expect(resolveRouteAccess({ ...baseInput, route: 'experiments' })).toEqual({ kind: 'allow' });
    expect(resolveRouteAccess({ ...baseInput, route: 'lab' })).toEqual({ kind: 'allow' });
    expect(resolveRouteAccess({ ...baseInput, route: 'auth' })).toEqual({ kind: 'allow' });
  });

  it('redirects unauthenticated users on protected routes to auth', () => {
    for (const route of ['student', 'teacher', 'school', 'account', 'admin', 'ai-studio'] as const) {
      expect(resolveRouteAccess({ ...baseInput, route })).toEqual({ kind: 'auth' });
    }
  });

  it('shows loading state while auth or workspace data is loading on protected routes', () => {
    expect(
      resolveRouteAccess({ ...baseInput, route: 'teacher', authLoading: true })
    ).toEqual({ kind: 'loading' });
    expect(
      resolveRouteAccess({
        ...baseInput,
        route: 'ai-studio',
        isAuthenticated: true,
        dataLoading: true
      })
    ).toEqual({ kind: 'loading' });
  });

  it('forces onboarding before opening protected workspaces', () => {
    expect(
      resolveRouteAccess({
        ...baseInput,
        route: 'student',
        isAuthenticated: true,
        needsOnboarding: true
      })
    ).toEqual({ kind: 'auth' });
  });

  it('blocks students (including pending staff requests) from teacher, school, and ai-studio routes', () => {
    expect(
      resolveRouteAccess({
        ...baseInput,
        route: 'teacher',
        isAuthenticated: true,
        role: 'student',
        requestedRole: 'teacher'
      })
    ).toEqual({ kind: 'role-denied', requiredRole: 'teacher', pendingApproval: true });

    expect(
      resolveRouteAccess({
        ...baseInput,
        route: 'ai-studio',
        isAuthenticated: true,
        role: 'student',
        requestedRole: 'student'
      })
    ).toEqual({ kind: 'role-denied', requiredRole: 'teacher', pendingApproval: false });

    expect(
      resolveRouteAccess({
        ...baseInput,
        route: 'school',
        isAuthenticated: true,
        role: 'teacher',
        requestedRole: 'teacher'
      })
    ).toEqual({ kind: 'role-denied', requiredRole: 'school', pendingApproval: false });
  });

  it('allows approved teachers and schools into their permitted workspaces and ai-studio', () => {
    expect(
      resolveRouteAccess({
        ...baseInput,
        route: 'teacher',
        isAuthenticated: true,
        role: 'teacher',
        requestedRole: 'teacher'
      })
    ).toEqual({ kind: 'allow' });

    expect(
      resolveRouteAccess({
        ...baseInput,
        route: 'ai-studio',
        isAuthenticated: true,
        role: 'teacher',
        requestedRole: 'teacher'
      })
    ).toEqual({ kind: 'allow' });

    expect(
      resolveRouteAccess({
        ...baseInput,
        route: 'ai-studio',
        isAuthenticated: true,
        role: 'school',
        requestedRole: 'school'
      })
    ).toEqual({ kind: 'allow' });

    expect(
      resolveRouteAccess({
        ...baseInput,
        route: 'teacher',
        isAuthenticated: true,
        role: 'school',
        requestedRole: 'school'
      })
    ).toEqual({ kind: 'allow' });
  });

  it('enforces platform admin claim on admin route', () => {
    expect(
      resolveRouteAccess({
        ...baseInput,
        route: 'admin',
        isAuthenticated: true,
        isPlatformAdmin: false
      })
    ).toEqual({ kind: 'admin-denied' });

    expect(
      resolveRouteAccess({
        ...baseInput,
        route: 'admin',
        isAuthenticated: true,
        isPlatformAdmin: true
      })
    ).toEqual({ kind: 'allow' });
  });

  it('handles every ScreenRoute explicitly in App.tsx switch statement', () => {
    const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    const allRoutes = [
      'landing',
      'student',
      'lab',
      'experiments',
      'teacher',
      'school',
      'immersive',
      'offline',
      'auth',
      'account',
      'admin',
      'ai-studio',
      'not-found'
    ];
    for (const route of allRoutes) {
      expect(appSource, `App.tsx switch missing case '${route}'`).toContain(`case '${route}':`);
    }
  });
});

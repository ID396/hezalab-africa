/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ScreenRoute, UserRole } from '../types';

export interface RouteAccessInput {
  route: ScreenRoute;
  authLoading: boolean;
  dataLoading: boolean;
  isAuthenticated: boolean;
  isPlatformAdmin: boolean;
  needsOnboarding: boolean;
  role: UserRole;
  requestedRole: UserRole;
  dataError: string | null;
}

export type RouteAccessDecision =
  | { kind: 'loading' }
  | { kind: 'auth' }
  | { kind: 'admin-denied' }
  | { kind: 'role-denied'; requiredRole: 'student' | 'teacher' | 'school'; pendingApproval: boolean }
  | { kind: 'data-error'; message: string }
  | { kind: 'allow' };

const PROTECTED_WORKSPACE_ROUTES: ReadonlySet<ScreenRoute> = new Set([
  'student',
  'teacher',
  'school',
  'account',
  'ai-studio'
]);

/** Determines whether the current user can access a route or should see auth, loading, or access-denied UI. */
export function resolveRouteAccess(input: RouteAccessInput): RouteAccessDecision {
  const {
    route,
    authLoading,
    dataLoading,
    isAuthenticated,
    isPlatformAdmin,
    needsOnboarding,
    role,
    requestedRole,
    dataError
  } = input;

  if (route === 'auth') {
    return { kind: 'allow' };
  }

  if (route === 'admin') {
    if (authLoading || (isAuthenticated && dataLoading)) return { kind: 'loading' };
    if (!isAuthenticated) return { kind: 'auth' };
    if (!isPlatformAdmin) return { kind: 'admin-denied' };
    return { kind: 'allow' };
  }

  if (PROTECTED_WORKSPACE_ROUTES.has(route)) {
    if (authLoading || (isAuthenticated && dataLoading)) return { kind: 'loading' };
    if (!isAuthenticated) return { kind: 'auth' };
    if (route === 'account' || needsOnboarding) return { kind: 'auth' };

    const requiredRole: 'student' | 'teacher' | 'school' =
      route === 'ai-studio' ? 'teacher' : (route as 'student' | 'teacher' | 'school');

    if (role !== requiredRole && !(requiredRole === 'teacher' && role === 'school')) {
      return {
        kind: 'role-denied',
        requiredRole,
        pendingApproval: role === 'student' && requestedRole !== 'student'
      };
    }

    if (dataError) {
      return { kind: 'data-error', message: dataError };
    }
  }

  return { kind: 'allow' };
}

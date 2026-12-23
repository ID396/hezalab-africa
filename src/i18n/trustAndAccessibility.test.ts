/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { RWANDA_LOCALIZATION_REQUIREMENTS, SUPPORTED_LOCALES, translate } from './translations';
import { resolveRouteAccess } from '../utils/routeGuard';

describe('localization and Rwanda multilingual readiness', () => {
  it('supports English, Kinyarwanda, French, and Kiswahili UI translations', () => {
    expect(SUPPORTED_LOCALES.map(l => l.code)).toEqual(['en', 'rw', 'fr', 'sw']);
    expect(translate('rw', 'navVirtualLab')).toBe('Laboratwari');
    expect(translate('fr', 'navVirtualLab')).toBe('Labo Virtuel');
    expect(translate('sw', 'navVirtualLab')).toBe('Maabara Pepe');
    expect(translate('en', 'safetyDisclaimerTitle')).toContain('Safety');
    expect(RWANDA_LOCALIZATION_REQUIREMENTS.length).toBeGreaterThanOrEqual(3);
  });

  it('allows public unauthenticated access to the trust/safety/privacy documentation route', () => {
    const decision = resolveRouteAccess({
      route: 'trust',
      authLoading: false,
      dataLoading: false,
      isAuthenticated: false,
      isPlatformAdmin: false,
      needsOnboarding: false,
      role: 'student',
      requestedRole: 'student',
      dataError: null
    });
    expect(decision.kind).toBe('allow');
  });

  it('enforces WCAG reduced-motion, focus-visible, high-contrast, and large-text rules in CSS', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('html[data-reduced-motion="true"]');
    expect(css).toContain(':focus-visible');
    expect(css).toContain('html[data-contrast="high"]');
    expect(css).toContain('html[data-text-size="large"]');
  });
});

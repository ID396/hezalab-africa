/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type WebVitalName = 'LCP' | 'CLS' | 'INP' | 'FCP' | 'TTFB';

export type WebVitalRating = 'good' | 'needs-improvement' | 'poor';

export interface WebVitalMetric {
  name: WebVitalName;
  value: number;
  rating: WebVitalRating;
  route: string;
  recordedAt: string;
}

export interface ClientErrorEvent {
  kind: 'react-boundary' | 'runtime-error' | 'unhandled-rejection';
  message: string;
  route: string;
  component?: string;
  timestamp: string;
}

export interface ObservabilitySnapshot {
  errors: ClientErrorEvent[];
  vitals: Partial<Record<WebVitalName, WebVitalMetric>>;
}

const MAX_ERROR_LOG = 50;
const errorLog: ClientErrorEvent[] = [];
const vitalsMap: Partial<Record<WebVitalName, WebVitalMetric>> = {};

let initialized = false;
let vitalsStarted = false;

/**
 * Strips query parameters, fragments, email addresses, and bearer/JWT tokens
 * so error logs and Core Web Vitals remain free of PII.
 */
export function sanitizeTelemetryText(input: string): string {
  return input
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/g, '[JWT_REDACTED]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL_REDACTED]')
    .slice(0, 300);
}

export function sanitizeRoutePath(pathname?: string): string {
  const raw =
    pathname ??
    (typeof window !== 'undefined' ? window.location.pathname : '/');
  const clean = raw.split(/[?#]/)[0] || '/';
  return clean.slice(0, 80);
}

export function rateWebVital(name: WebVitalName, value: number): WebVitalRating {
  switch (name) {
    case 'LCP':
      return value <= 2500 ? 'good' : value <= 4000 ? 'needs-improvement' : 'poor';
    case 'INP':
      return value <= 200 ? 'good' : value <= 500 ? 'needs-improvement' : 'poor';
    case 'CLS':
      return value <= 0.1 ? 'good' : value <= 0.25 ? 'needs-improvement' : 'poor';
    case 'FCP':
      return value <= 1800 ? 'good' : value <= 3000 ? 'needs-improvement' : 'poor';
    case 'TTFB':
      return value <= 800 ? 'good' : value <= 1800 ? 'needs-improvement' : 'poor';
  }
}

export function isTelemetryAllowed(options?: {
  consentGranted?: boolean;
  minimized?: boolean;
}): boolean {
  if (options?.minimized) return false;
  if (typeof options?.consentGranted === 'boolean') {
    return options.consentGranted;
  }
  if (typeof navigator !== 'undefined' && navigator.doNotTrack === '1') {
    return false;
  }
  return true;
}

function getObservabilityEndpoint(): string | null {
  try {
    const metaEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
    const configured = metaEnv?.VITE_OBSERVABILITY_ENDPOINT?.trim();
    if (configured) return configured;
    return metaEnv?.PROD ? '/api/telemetry' : null;
  } catch {
    return null;
  }
}

function dispatchBeacon(payload: Record<string, unknown>, consentGranted?: boolean): void {
  if (!isTelemetryAllowed({ consentGranted })) return;
  const endpoint = getObservabilityEndpoint();
  if (!endpoint || typeof window === 'undefined') return;

  const body = JSON.stringify(payload);
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon(endpoint, blob);
      return;
    }
    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true
    }).catch(() => {});
  } catch {
    // Telemetry delivery failures must never impact classroom workflows.
  }
}

export function reportClientError(
  error: unknown,
  context: {
    kind?: ClientErrorEvent['kind'];
    component?: string;
    consentGranted?: boolean;
  } = {}
): ClientErrorEvent {
  const rawMessage =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === 'string'
        ? error
        : 'Unknown client error';

  const event: ClientErrorEvent = {
    kind: context.kind ?? 'runtime-error',
    message: sanitizeTelemetryText(rawMessage),
    route: sanitizeRoutePath(),
    component: context.component ? sanitizeTelemetryText(context.component) : undefined,
    timestamp: new Date().toISOString()
  };

  errorLog.push(event);
  if (errorLog.length > MAX_ERROR_LOG) {
    errorLog.shift();
  }

  dispatchBeacon({ type: 'client_error', ...event }, context.consentGranted);
  return event;
}

export function recordWebVital(
  name: WebVitalName,
  rawValue: number,
  options?: { consentGranted?: boolean }
): WebVitalMetric {
  const value = name === 'CLS' ? Number(rawValue.toFixed(4)) : Math.round(rawValue);
  const metric: WebVitalMetric = {
    name,
    value,
    rating: rateWebVital(name, value),
    route: sanitizeRoutePath(),
    recordedAt: new Date().toISOString()
  };
  vitalsMap[name] = metric;
  dispatchBeacon({ type: 'web_vital', ...metric }, options?.consentGranted);
  return metric;
}

export function getObservabilitySnapshot(): ObservabilitySnapshot {
  return {
    errors: [...errorLog],
    vitals: { ...vitalsMap }
  };
}

export function clearObservabilitySnapshot(): void {
  errorLog.length = 0;
  for (const key of Object.keys(vitalsMap) as WebVitalName[]) {
    delete vitalsMap[key];
  }
}

export function initObservability(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('error', event => {
    reportClientError(event.error ?? event.message, { kind: 'runtime-error' });
  });

  window.addEventListener('unhandledrejection', event => {
    reportClientError(event.reason ?? 'Unhandled promise rejection', {
      kind: 'unhandled-rejection'
    });
  });
}

export function observeWebVitals(): void {
  if (vitalsStarted || typeof window === 'undefined' || typeof PerformanceObserver === 'undefined') {
    return;
  }
  vitalsStarted = true;

  try {
    const navEntries = performance.getEntriesByType?.('navigation') as
      | PerformanceNavigationTiming[]
      | undefined;
    const nav = navEntries?.[0];
    if (nav && nav.responseStart > 0) {
      recordWebVital('TTFB', nav.responseStart);
    }
  } catch {
    // Ignore unsupported navigation timing APIs.
  }

  const observeType = (
    type: string,
    handler: (entries: PerformanceEntryList) => void
  ): void => {
    try {
      const supported = PerformanceObserver.supportedEntryTypes ?? [];
      if (!supported.includes(type)) return;
      const observer = new PerformanceObserver(list => handler(list.getEntries()));
      observer.observe({ type, buffered: true });
    } catch {
      // Unsupported entry type in this browser engine.
    }
  };

  observeType('paint', entries => {
    for (const entry of entries) {
      if (entry.name === 'first-contentful-paint') {
        recordWebVital('FCP', entry.startTime);
      }
    }
  });

  observeType('largest-contentful-paint', entries => {
    const last = entries[entries.length - 1];
    if (last) {
      recordWebVital('LCP', last.startTime);
    }
  });

  let clsScore = 0;
  observeType('layout-shift', entries => {
    for (const entry of entries) {
      const shift = entry as PerformanceEntry & {
        hadRecentInput?: boolean;
        value?: number;
      };
      if (!shift.hadRecentInput && typeof shift.value === 'number') {
        clsScore += shift.value;
      }
    }
    recordWebVital('CLS', clsScore);
  });

  let maxEventDuration = 0;
  observeType('event', entries => {
    for (const entry of entries) {
      const evt = entry as PerformanceEntry & { interactionId?: number };
      if ((evt.interactionId ?? 0) > 0 && entry.duration > maxEventDuration) {
        maxEventDuration = entry.duration;
        recordWebVital('INP', maxEventDuration);
      }
    }
  });
}

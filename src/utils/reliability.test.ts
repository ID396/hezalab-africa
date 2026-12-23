import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchWithRetry, NetworkRequestError } from './networkResilience';
import {
  clearObservabilitySnapshot,
  getObservabilitySnapshot,
  isTelemetryAllowed,
  rateWebVital,
  recordWebVital,
  reportClientError,
  sanitizeRoutePath,
  sanitizeTelemetryText
} from './observability';

describe('network resilience (timeout, retry, cancellation)', () => {
  it('retries transient 503 responses and succeeds when upstream recovers', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('busy', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const sleepMock = vi.fn().mockResolvedValue(undefined);
    const retryEvents: number[] = [];

    const response = await fetchWithRetry(
      '/api/ai/chat',
      { method: 'POST' },
      {
        maxRetries: 2,
        baseDelayMs: 50,
        fetchImpl: fetchMock,
        sleepImpl: sleepMock,
        onRetry: attempt => retryEvents.push(attempt)
      }
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sleepMock).toHaveBeenCalledTimes(1);
    expect(retryEvents).toEqual([2]);
  });

  it('aborts immediately without retrying when caller AbortSignal fires', async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn<typeof fetch>((_input, init) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const abortErr = new Error('Aborted');
          abortErr.name = 'AbortError';
          reject(abortErr);
        });
      });
    });

    const promise = fetchWithRetry(
      '/api/ai/generate-simulation',
      { method: 'POST' },
      {
        maxRetries: 2,
        timeoutMs: 5000,
        signal: controller.signal,
        fetchImpl: fetchMock
      }
    );

    controller.abort();

    await expect(promise).rejects.toMatchObject({
      name: 'NetworkRequestError',
      reason: 'aborted'
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('throws timeout NetworkRequestError after exhausting retries', async () => {
    const fetchMock = vi.fn<typeof fetch>((_input, init) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('Timed out');
          err.name = 'AbortError';
          reject(err);
        });
      });
    });

    const sleepMock = vi.fn().mockResolvedValue(undefined);

    await expect(
      fetchWithRetry(
        '/api/ai/chat',
        { method: 'POST' },
        {
          timeoutMs: 25,
          maxRetries: 1,
          baseDelayMs: 50,
          fetchImpl: fetchMock,
          sleepImpl: sleepMock
        }
      )
    ).rejects.toBeInstanceOf(NetworkRequestError);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('privacy-aware observability & Web Vitals', () => {
  afterEach(() => {
    clearObservabilitySnapshot();
  });

  it('redacts emails, JWTs, bearer tokens, and query strings from telemetry', () => {
    const sanitized = sanitizeTelemetryText(
      'Auth failed for student@school.rw with Bearer abc.def.ghi token eyJhbGciOi.payload.sig'
    );
    expect(sanitized).not.toContain('student@school.rw');
    expect(sanitized).not.toContain('abc.def.ghi');
    expect(sanitized).not.toContain('eyJhbGciOi');
    expect(sanitized).toContain('[EMAIL_REDACTED]');
    expect(sanitized).toContain('[JWT_REDACTED]');
    expect(sanitizeRoutePath('/teacher?token=secret#hash')).toBe('/teacher');
  });

  it('enforces consent and telemetry minimization preferences', () => {
    expect(isTelemetryAllowed({ consentGranted: false })).toBe(false);
    expect(isTelemetryAllowed({ minimized: true, consentGranted: true })).toBe(false);
    expect(isTelemetryAllowed({ consentGranted: true, minimized: false })).toBe(true);
  });

  it('classifies Core Web Vitals ratings and records sanitized snapshots', () => {
    expect(rateWebVital('LCP', 1800)).toBe('good');
    expect(rateWebVital('LCP', 3200)).toBe('needs-improvement');
    expect(rateWebVital('CLS', 0.04)).toBe('good');
    expect(rateWebVital('INP', 620)).toBe('poor');

    recordWebVital('LCP', 1923.6, { consentGranted: false });
    reportClientError(new Error('Failed for teacher@school.rw'), {
      kind: 'react-boundary',
      component: 'VirtualLab',
      consentGranted: false
    });

    const snapshot = getObservabilitySnapshot();
    expect(snapshot.vitals.LCP?.value).toBe(1924);
    expect(snapshot.vitals.LCP?.rating).toBe('good');
    expect(snapshot.errors).toHaveLength(1);
    expect(snapshot.errors[0]?.message).not.toContain('teacher@school.rw');
  });
});

describe('service worker caching invariants (public/sw.js)', () => {
  it('separates immutable /assets/ caching, skips /api/ & /auth/, and prunes old caches', () => {
    const swPath = path.resolve('public', 'sw.js');
    const source = fs.readFileSync(swPath, 'utf8');

    expect(source).toContain("const SW_VERSION = 'v3'");
    expect(source).toContain('SHELL_CACHE');
    expect(source).toContain('ASSETS_CACHE');
    expect(source).toContain("url.pathname.startsWith('/api/')");
    expect(source).toContain("url.pathname.startsWith('/auth/')");
    expect(source).toContain('SKIP_WAITING');
    expect(source).toContain('caches.delete');
    // Runtime cache must stay bounded and cache writes must tolerate quota errors.
    expect(source).toContain('MAX_RUNTIME_ENTRIES');
    expect(source).toContain('trimCache');
    expect(source).toContain('await cache.put(request, response.clone())');
  });
});

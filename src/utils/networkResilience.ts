/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type NetworkErrorReason = 'timeout' | 'aborted' | 'http' | 'network';

export interface FetchWithRetryOptions {
  /** Per-attempt timeout in milliseconds. Defaults to 20000 ms. */
  timeoutMs?: number;
  /** Number of retries after the initial attempt. Defaults to 2. */
  maxRetries?: number;
  /** Initial backoff delay in milliseconds before jitter. Defaults to 400 ms. */
  baseDelayMs?: number;
  /** HTTP status codes eligible for retry. */
  retryStatuses?: ReadonlySet<number>;
  /** Optional external cancellation signal. */
  signal?: AbortSignal;
  /** Callback invoked before sleeping for a retry attempt. */
  onRetry?: (attempt: number, delayMs: number, reason: string) => void;
  /** Optional custom fetch implementation (useful in unit tests). */
  fetchImpl?: typeof fetch;
  /** Optional sleep function override for deterministic unit tests. */
  sleepImpl?: (ms: number, signal?: AbortSignal) => Promise<void>;
}

const DEFAULT_RETRY_STATUSES = new Set([408, 429, 502, 503, 504]);

export class NetworkRequestError extends Error {
  readonly reason: NetworkErrorReason;
  readonly status?: number;
  readonly retryAfterMs?: number;
  readonly attempts: number;

  constructor(
    message: string,
    opts: {
      reason: NetworkErrorReason;
      status?: number;
      retryAfterMs?: number;
      attempts: number;
      cause?: unknown;
    }
  ) {
    super(message, { cause: opts.cause });
    this.name = 'NetworkRequestError';
    this.reason = opts.reason;
    this.status = opts.status;
    this.retryAfterMs = opts.retryAfterMs;
    this.attempts = opts.attempts;
  }
}

export function isAbortError(error: unknown): boolean {
  if (error instanceof NetworkRequestError) {
    return error.reason === 'aborted';
  }
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: string }).name === 'AbortError'
  );
}

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(
      new NetworkRequestError('Request cancelled.', { reason: 'aborted', attempts: 0 })
    );
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      globalThis.clearTimeout(timer);
      reject(new NetworkRequestError('Request cancelled.', { reason: 'aborted', attempts: 0 }));
    };
    const timer = globalThis.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function parseRetryAfterMs(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const seconds = Number(headerValue.trim());
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 30_000);
  }
  const dateMs = Date.parse(headerValue);
  if (Number.isFinite(dateMs)) {
    const delta = dateMs - Date.now();
    if (delta > 0) return Math.min(delta, 30_000);
  }
  return undefined;
}

function computeBackoffDelay(baseDelayMs: number, retryIndex: number, retryAfterMs?: number): number {
  if (typeof retryAfterMs === 'number' && retryAfterMs > 0) {
    return retryAfterMs;
  }
  const exponential = baseDelayMs * Math.pow(2, retryIndex);
  const jitter = Math.round(exponential * 0.2 * Math.random());
  return Math.min(exponential + jitter, 15_000);
}

/**
 * Executes `fetch` with per-attempt timeout, exponential backoff retries on
 * transient failures (network errors, timeouts, 408/429/502/503/504), and
 * immediate cancellation when the caller's `AbortSignal` fires.
 */
export async function fetchWithRetry(
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: FetchWithRetryOptions = {}
): Promise<Response> {
  const timeoutMs = options.timeoutMs ?? 20_000;
  const maxRetries = Math.max(0, options.maxRetries ?? 2);
  const baseDelayMs = Math.max(50, options.baseDelayMs ?? 400);
  const retryStatuses = options.retryStatuses ?? DEFAULT_RETRY_STATUSES;
  const signal = options.signal ?? init.signal ?? undefined;
  const fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  const sleepImpl = options.sleepImpl ?? defaultSleep;

  if (signal?.aborted) {
    throw new NetworkRequestError('Request cancelled by user.', {
      reason: 'aborted',
      attempts: 0
    });
  }

  const maxAttempts = maxRetries + 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const attemptController = new AbortController();
    let timedOut = false;

    const handleCallerAbort = () => attemptController.abort();
    signal?.addEventListener('abort', handleCallerAbort, { once: true });

    const timeoutTimer =
      timeoutMs > 0
        ? globalThis.setTimeout(() => {
            timedOut = true;
            attemptController.abort();
          }, timeoutMs)
        : null;

    try {
      const response = await fetchImpl(input, {
        ...init,
        signal: attemptController.signal
      });

      if (retryStatuses.has(response.status) && attempt < maxAttempts) {
        const retryAfterMs = parseRetryAfterMs(response.headers.get('Retry-After'));
        const delayMs = computeBackoffDelay(baseDelayMs, attempt - 1, retryAfterMs);
        options.onRetry?.(attempt + 1, delayMs, `HTTP ${response.status}`);
        await sleepImpl(delayMs, signal);
        continue;
      }

      if (retryStatuses.has(response.status)) {
        const retryAfterMs = parseRetryAfterMs(response.headers.get('Retry-After'));
        throw new NetworkRequestError(
          `Service temporarily unavailable (HTTP ${response.status}) after ${attempt} attempts.`,
          {
            reason: 'http',
            status: response.status,
            retryAfterMs,
            attempts: attempt
          }
        );
      }

      return response;
    } catch (error) {
      if (signal?.aborted && !timedOut) {
        throw new NetworkRequestError('Request cancelled by user.', {
          reason: 'aborted',
          attempts: attempt,
          cause: error
        });
      }

      if (error instanceof NetworkRequestError) {
        throw error;
      }

      const reason: NetworkErrorReason = timedOut ? 'timeout' : 'network';
      if (attempt < maxAttempts) {
        const delayMs = computeBackoffDelay(baseDelayMs, attempt - 1);
        options.onRetry?.(
          attempt + 1,
          delayMs,
          timedOut ? `Timeout after ${Math.round(timeoutMs / 1000)}s` : 'Network failure'
        );
        await sleepImpl(delayMs, signal);
        continue;
      }

      throw new NetworkRequestError(
        timedOut
          ? `Request timed out after ${Math.round(timeoutMs / 1000)}s (${attempt} attempts). Check your connection and retry.`
          : `Network connection failed after ${attempt} attempts. Verify internet access or use Offline Mode.`,
        {
          reason,
          attempts: attempt,
          cause: error
        }
      );
    } finally {
      if (timeoutTimer !== null) {
        globalThis.clearTimeout(timeoutTimer);
      }
      signal?.removeEventListener('abort', handleCallerAbort);
    }
  }

  throw new NetworkRequestError('Request failed unexpectedly.', {
    reason: 'network',
    attempts: maxAttempts
  });
}

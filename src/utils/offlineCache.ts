/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { writeStoredValue, readStoredValueSafe } from './storage';

/**
 * Offline pack asset bookkeeping.
 *
 * The service worker (`public/sw.js`) is the only writer to the Cache Storage
 * API for `/assets/*` chunks: dynamic `import()` of an experiment module flows
 * through the SW fetch handler, which stores the hashed chunk in the
 * `hezalab-assets-*` cache before the module resolves. This module therefore
 * never writes cache entries itself — it only:
 *   1. triggers the imports that populate the SW cache,
 *   2. records which asset URLs belong to each downloaded subject pack so a
 *      later "Remove" can evict exactly those chunks (minus URLs still claimed
 *      by other downloaded packs), and
 *   3. reports cache status for UI/verification.
 */

const PACK_URLS_KEY_PREFIX = 'hezalab_offline_pack_urls_';
const ASSETS_CACHE_PREFIX = 'hezalab-assets-';

export type ExperimentModuleLoaders = Record<string, () => Promise<unknown>>;

export interface OfflineCacheStatus {
  supported: boolean;
  swControlled: boolean;
  version: string | null;
  caches: Record<string, number>;
}

function packUrlsKey(subject: string): string {
  return `${PACK_URLS_KEY_PREFIX}${subject}`;
}

export function readPackAssetUrls(subject: string): string[] {
  const result = readStoredValueSafe<string[]>(packUrlsKey(subject), [], Array.isArray);
  return result.value.filter((url): url is string => typeof url === 'string');
}

export function writePackAssetUrls(subject: string, urls: string[]): void {
  writeStoredValue(packUrlsKey(subject), Array.from(new Set(urls)));
}

/** Same-origin `/assets/` URLs observed in the Resource Timing buffer. */
export function collectAssetUrls(
  entries: PerformanceEntry[] =
    typeof performance !== 'undefined' ? performance.getEntriesByType('resource') : []
): string[] {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const urls = new Set<string>();
  for (const entry of entries) {
    try {
      const url = new URL(entry.name, origin);
      if (origin && url.origin === origin && url.pathname.startsWith('/assets/')) {
        urls.add(url.href);
      }
    } catch {
      // Ignore unparseable resource names.
    }
  }
  return Array.from(urls);
}

/** URLs present in `after` but not in `before` (newly fetched this session). */
export function diffAssetUrls(before: readonly string[], after: readonly string[]): string[] {
  const seen = new Set(before);
  return after.filter(url => !seen.has(url));
}

/**
 * URLs that would become unreferenced if `targetSubject`'s pack is removed:
 * its recorded asset URLs minus every URL still claimed by the remaining
 * downloaded packs (vendor chunks are shared across subjects).
 */
export function computeEvictionUrls(
  targetSubject: string,
  remainingSubjects: readonly string[]
): string[] {
  const target = new Set(readPackAssetUrls(targetSubject));
  const stillClaimed = new Set<string>();
  for (const subject of remainingSubjects) {
    if (subject === targetSubject) continue;
    for (const url of readPackAssetUrls(subject)) stillClaimed.add(url);
  }
  return Array.from(target).filter(url => !stillClaimed.has(url));
}

/**
 * Dynamically imports every experiment module for a subject so the service
 * worker caches its chunks, then records the newly fetched `/assets/` URLs as
 * that pack's offline footprint. Returns the recorded URLs.
 */
export async function prefetchSubjectModules(
  subject: string,
  loaders: ExperimentModuleLoaders
): Promise<{ importedCount: number; assetUrls: string[] }> {
  const before = new Set(collectAssetUrls());
  const paths = Object.keys(loaders).filter(path => path.includes(`/${subject}/`));
  await Promise.all(paths.map(path => loaders[path]()));
  // Let the service worker finish awaited cache writes and let the browser
  // flush Resource Timing entries before diffing.
  await new Promise(resolve => setTimeout(resolve, 50));
  const fresh = diffAssetUrls(Array.from(before), collectAssetUrls());
  const recorded = Array.from(new Set([...readPackAssetUrls(subject), ...fresh]));
  writePackAssetUrls(subject, recorded);
  return { importedCount: paths.length, assetUrls: recorded };
}

/**
 * Evicts a subject pack's asset URLs from every `hezalab-assets-*` cache,
 * skipping URLs still claimed by other downloaded packs. Returns the number
 * of cache entries removed.
 */
export async function evictSubjectCache(
  subject: string,
  remainingSubjects: readonly string[]
): Promise<number> {
  if (typeof caches === 'undefined') return 0;
  const urls = computeEvictionUrls(subject, remainingSubjects);
  writePackAssetUrls(subject, []);
  if (urls.length === 0) return 0;

  let removed = 0;
  const cacheNames = await caches.keys();
  for (const name of cacheNames) {
    if (!name.startsWith(ASSETS_CACHE_PREFIX)) continue;
    const cache = await caches.open(name);
    for (const url of urls) {
      if (await cache.delete(url)) removed += 1;
    }
  }
  return removed;
}

/**
 * Counts how many of a pack's recorded asset URLs are actually present in a
 * `hezalab-assets-*` cache right now. Used to verify a "download" really is
 * offline-ready instead of trusting the flag alone.
 */
export async function countCachedPackAssets(subject: string): Promise<number> {
  const urls = readPackAssetUrls(subject);
  if (urls.length === 0 || typeof caches === 'undefined') return 0;
  const cacheNames = (await caches.keys()).filter(name => name.startsWith(ASSETS_CACHE_PREFIX));
  if (cacheNames.length === 0) return 0;
  const cachesOpen = await Promise.all(cacheNames.map(name => caches.open(name)));
  let found = 0;
  for (const url of urls) {
    for (const cache of cachesOpen) {
      if (await cache.match(url)) {
        found += 1;
        break;
      }
    }
  }
  return found;
}

/** Asks the active service worker for its cache inventory (CACHE_STATUS). */
export async function probeServiceWorkerCache(): Promise<OfflineCacheStatus> {
  const supported = typeof caches !== 'undefined';
  const swControlled = typeof navigator !== 'undefined' && Boolean(navigator.serviceWorker?.controller);
  const status: OfflineCacheStatus = { supported, swControlled, version: null, caches: {} };
  if (!supported || !swControlled || typeof navigator === 'undefined') return status;

  try {
    const registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 1500))
    ]);
    const reply = await new Promise<{ version?: string; caches?: Record<string, number> } | null>(resolve => {
      const channel = new MessageChannel();
      channel.port1.onmessage = event => resolve(event.data ?? null);
      registration.active?.postMessage({ type: 'CACHE_STATUS' }, [channel.port2]);
      setTimeout(() => resolve(null), 1500);
    });
    if (reply) {
      status.version = typeof reply.version === 'string' ? reply.version : null;
      status.caches = reply.caches && typeof reply.caches === 'object' ? reply.caches : {};
    }
  } catch {
    // Service worker not ready or messaging unsupported; report what we have.
  }
  return status;
}

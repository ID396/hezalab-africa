import { beforeEach, describe, expect, it } from 'vitest';
import {
  collectAssetUrls,
  computeEvictionUrls,
  diffAssetUrls,
  readPackAssetUrls,
  writePackAssetUrls
} from './offlineCache';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    }
  };
}

describe('offline pack asset bookkeeping', () => {
  beforeEach(() => {
    const localStorage = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage, location: { origin: 'https://hezalab.test' } },
      configurable: true
    });
  });

  it('persists and reads per-subject asset URL lists', () => {
    writePackAssetUrls('physics', ['https://hezalab.test/assets/a.js', 'https://hezalab.test/assets/b.js']);
    writePackAssetUrls('physics', ['https://hezalab.test/assets/a.js', 'https://hezalab.test/assets/b.js', 'https://hezalab.test/assets/c.js']);
    expect(readPackAssetUrls('physics')).toEqual([
      'https://hezalab.test/assets/a.js',
      'https://hezalab.test/assets/b.js',
      'https://hezalab.test/assets/c.js'
    ]);
    expect(readPackAssetUrls('chemistry')).toEqual([]);
  });

  it('collects only same-origin /assets/ resource URLs', () => {
    const entries = [
      { name: 'https://hezalab.test/assets/chunk-abc.js' },
      { name: 'https://hezalab.test/assets/style-def.css' },
      { name: 'https://cdn.example.com/assets/vendor.js' },
      { name: 'https://hezalab.test/api/health' },
      { name: 'https://hezalab.test/assets/not-an-asset.txt' }
    ] as PerformanceEntry[];
    const urls = collectAssetUrls(entries);
    expect(urls).toContain('https://hezalab.test/assets/chunk-abc.js');
    expect(urls).toContain('https://hezalab.test/assets/style-def.css');
    expect(urls).not.toContain('https://cdn.example.com/assets/vendor.js');
    expect(urls).not.toContain('https://hezalab.test/api/health');
    expect(urls).toContain('https://hezalab.test/assets/not-an-asset.txt');
  });

  it('diffs newly fetched asset URLs against the pre-import snapshot', () => {
    const before = ['https://hezalab.test/assets/vendor.js'];
    const after = [
      'https://hezalab.test/assets/vendor.js',
      'https://hezalab.test/assets/physics-sim.js',
      'https://hezalab.test/assets/physics-chunk.js'
    ];
    expect(diffAssetUrls(before, after)).toEqual([
      'https://hezalab.test/assets/physics-sim.js',
      'https://hezalab.test/assets/physics-chunk.js'
    ]);
  });

  it('keeps shared vendor chunks claimed by other downloaded packs on eviction', () => {
    const vendor = 'https://hezalab.test/assets/vendor-react.js';
    const physicsOnly = 'https://hezalab.test/assets/physics-sim.js';
    const chemOnly = 'https://hezalab.test/assets/chem-sim.js';
    const bioOnly = 'https://hezalab.test/assets/bio-sim.js';

    writePackAssetUrls('physics', [vendor, physicsOnly]);
    writePackAssetUrls('chemistry', [vendor, chemOnly]);
    writePackAssetUrls('biology', [bioOnly]);

    // Removing physics must evict only physicsOnly; vendor stays (chemistry claims it).
    expect(computeEvictionUrls('physics', ['chemistry', 'biology'])).toEqual([physicsOnly]);
    // Removing chemistry evicts chemOnly; vendor stays (physics still claims it).
    expect(computeEvictionUrls('chemistry', ['physics', 'biology'])).toEqual([chemOnly]);
    // Removing the last pack that claims vendor evicts it too.
    writePackAssetUrls('biology', []);
    writePackAssetUrls('physics', []);
    expect(computeEvictionUrls('chemistry', ['physics', 'biology'])).toEqual(
      expect.arrayContaining([vendor, chemOnly])
    );
  });
});

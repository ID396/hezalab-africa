import { beforeEach, describe, expect, it } from 'vitest';
import {
  exportWorkspaceBackup,
  mergeOfflineSyncQueues,
  parseWorkspaceBackup,
  readStoredValue,
  readStoredValueSafe,
  writeStoredValue,
  writeStoredValueSafe
} from './storage';
import type { StudentProgressRecord } from '../types';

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

describe('storage utilities, corruption recovery, and conflict resolution', () => {
  beforeEach(() => {
    const localStorage = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage },
      configurable: true
    });
  });

  it('persists and reads back JSON values cleanly', () => {
    writeStoredValue('hezalab_theme', 'dark');
    expect(readStoredValue('hezalab_theme', 'light')).toBe('dark');
  });

  it('recovers fallback when JSON in localStorage is malformed and quarantines corrupt payload', () => {
    window.localStorage.setItem('hezalab_broken', '{not-valid-json');

    const result = readStoredValueSafe('hezalab_broken', { ok: true });
    expect(result.value).toEqual({ ok: true });
    expect(result.corrupted).toBe(true);
    expect(result.recoveredFromCorruption).toBe(true);
    expect(window.localStorage.getItem('hezalab_broken')).toBeNull();
    expect(window.localStorage.getItem('hezalab_corrupt_backup_hezalab_broken')).toBe(
      '{not-valid-json'
    );
  });

  it('recovers fallback when stored structure fails schema validator', () => {
    window.localStorage.setItem('hezalab_offline_sync_queue_u1', JSON.stringify({ wrong: 'shape' }));

    const result = readStoredValueSafe<unknown[]>(
      'hezalab_offline_sync_queue_u1',
      [],
      Array.isArray
    );
    expect(result.corrupted).toBe(true);
    expect(result.value).toEqual([]);
    expect(window.localStorage.getItem('hezalab_offline_sync_queue_u1')).toBeNull();
  });

  it('reports QuotaExceededError cleanly without throwing', () => {
    const quotaError = new Error('QuotaExceededError: Storage limit reached');
    quotaError.name = 'QuotaExceededError';
    window.localStorage.setItem = () => {
      throw quotaError;
    };

    const writeRes = writeStoredValueSafe('hezalab_huge', { large: 'data' });
    expect(writeRes.ok).toBe(false);
    expect(writeRes.quotaExceeded).toBe(true);
    expect(writeRes.error).toContain('full');
  });

  it('reconciles offline sync conflicts deterministically without dropping valid work', () => {
    const olderLower: StudentProgressRecord = {
      id: 'rec-1',
      studentId: 'stu-a',
      studentName: 'Aline',
      experimentId: 'ohms-law',
      experimentTitle: "Ohm's Law",
      subject: 'physics',
      completedAt: '2026-12-01',
      score: 72,
      timeOnTaskSeconds: 180,
      misconceptionsDetected: ['inverted-slope'],
      observations: ''
    };
    const newerHigherSameStudentExp: StudentProgressRecord = {
      id: 'rec-2',
      studentId: 'stu-a',
      studentName: 'Aline',
      experimentId: 'ohms-law',
      experimentTitle: "Ohm's Law",
      subject: 'physics',
      completedAt: '2026-12-02',
      score: 94,
      timeOnTaskSeconds: 240,
      misconceptionsDetected: ['unit-mismatch'],
      observations: 'Slope matches R = 10 ohm within uncertainty.'
    };
    const duplicateSameIdLower: StudentProgressRecord = {
      ...olderLower,
      score: 65
    };

    const corruptedEntry = { broken: true };

    const result = mergeOfflineSyncQueues(
      [olderLower, duplicateSameIdLower, corruptedEntry],
      [newerHigherSameStudentExp]
    );

    expect(result.droppedInvalid).toBe(1);
    expect(result.conflictsResolved).toBe(2);
    expect(result.merged).toHaveLength(1);
    expect(result.merged[0]?.score).toBe(94);
    expect(result.merged[0]?.observations).toContain('Slope matches');
    expect(result.merged[0]?.misconceptionsDetected).toEqual(
      expect.arrayContaining(['inverted-slope', 'unit-mismatch'])
    );
  });

  it('exports and validates workspace backup JSON safely', () => {
    writeStoredValue('hezalab_theme', 'dark');
    writeStoredValue('hezalab_locale', 'rw');

    const backup = exportWorkspaceBackup(['hezalab_theme', 'hezalab_locale']);
    const serialized = JSON.stringify(backup);
    const parsed = parseWorkspaceBackup(serialized);

    expect(parsed).not.toBeNull();
    expect(parsed?.items['hezalab_locale']).toBe('rw');
    expect(parseWorkspaceBackup('{"version":99}')).toBeNull();
    expect(parseWorkspaceBackup('corrupt')).toBeNull();
  });
});

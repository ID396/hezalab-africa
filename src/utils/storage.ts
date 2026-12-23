/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { StudentProgressRecord } from '../types';

export interface StorageReadResult<T> {
  value: T;
  corrupted: boolean;
  recoveredFromCorruption: boolean;
}

export interface StorageWriteResult {
  ok: boolean;
  quotaExceeded: boolean;
  error?: string;
}

export interface ConflictResolutionResult {
  merged: StudentProgressRecord[];
  conflictsResolved: number;
  droppedInvalid: number;
}

export interface WorkspaceBackupPayload {
  version: 1;
  exportedAt: string;
  items: Record<string, unknown>;
}

const CORRUPT_PREFIX = 'hezalab_corrupt_backup_';

export function readStoredValue<T>(key: string, fallback: T): T {
  return readStoredValueSafe(key, fallback).value;
}

/**
 * Reads and parses a JSON value from `localStorage`. If the stored JSON is
 * malformed or fails an optional validator, moves the corrupt payload to a
 * quarantine key and restores `fallback` so the UI does not crash-loop.
 */
export function readStoredValueSafe<T>(
  key: string,
  fallback: T,
  validator?: (candidate: unknown) => candidate is T
): StorageReadResult<T> {
  if (typeof window === 'undefined') {
    return { value: fallback, corrupted: false, recoveredFromCorruption: false };
  }

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return { value: fallback, corrupted: false, recoveredFromCorruption: false };
  }

  if (raw === null || raw === '') {
    return { value: fallback, corrupted: false, recoveredFromCorruption: false };
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (validator && !validator(parsed)) {
      quarantineCorruptKey(key, raw);
      return { value: fallback, corrupted: true, recoveredFromCorruption: true };
    }
    return { value: parsed as T, corrupted: false, recoveredFromCorruption: false };
  } catch {
    quarantineCorruptKey(key, raw);
    return { value: fallback, corrupted: true, recoveredFromCorruption: true };
  }
}

function quarantineCorruptKey(key: string, raw: string): void {
  try {
    window.localStorage.setItem(`${CORRUPT_PREFIX}${key}`, raw.slice(0, 4096));
    window.localStorage.removeItem(key);
  } catch {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore secondary storage errors under strict private-browsing quotas.
    }
  }
}

export function writeStoredValue<T>(key: string, value: T): void {
  void writeStoredValueSafe(key, value);
}

export function writeStoredValueSafe<T>(key: string, value: T): StorageWriteResult {
  if (typeof window === 'undefined') {
    return { ok: false, quotaExceeded: false, error: 'Storage unavailable outside browser.' };
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return { ok: true, quotaExceeded: false };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    const message = err instanceof Error ? err.message : 'Storage write failed.';
    const quotaExceeded =
      name === 'QuotaExceededError' ||
      name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      /quota/i.test(message);
    return {
      ok: false,
      quotaExceeded,
      error: quotaExceeded
        ? 'Device storage is full. Export or clear old offline packs to free space.'
        : message
    };
  }
}

function isValidProgressRecord(candidate: unknown): candidate is StudentProgressRecord {
  if (!candidate || typeof candidate !== 'object') return false;
  const r = candidate as Partial<StudentProgressRecord>;
  return (
    typeof r.id === 'string' &&
    r.id.trim().length > 0 &&
    typeof r.experimentId === 'string' &&
    r.experimentId.trim().length > 0 &&
    typeof r.score === 'number' &&
    Number.isFinite(r.score) &&
    typeof r.completedAt === 'string'
  );
}

function parseTimestampMs(isoOrText: string): number {
  const parsed = Date.parse(isoOrText);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Deterministically merges local offline queued records and incoming/remote
 * records without losing work:
 * 1. Drops structurally corrupted records.
 * 2. Deduplicates identical `id` entries.
 * 3. When two records share `(studentId, experimentId)` during the same sync cycle,
 *    keeps the higher mastery score (tie-breaking on newer `completedAt`, then
 *    longer observations) and accumulates attempt counts if present.
 */
export function mergeOfflineSyncQueues(
  localQueue: unknown[],
  remoteOrExisting: unknown[] = []
): ConflictResolutionResult {
  const validLocal: StudentProgressRecord[] = [];
  const validRemote: StudentProgressRecord[] = [];
  let droppedInvalid = 0;

  for (const item of localQueue) {
    if (isValidProgressRecord(item)) validLocal.push(item);
    else droppedInvalid += 1;
  }
  for (const item of remoteOrExisting) {
    if (isValidProgressRecord(item)) validRemote.push(item);
    else droppedInvalid += 1;
  }

  const byId = new Map<string, StudentProgressRecord>();
  let conflictsResolved = 0;

  const chooseWinner = (a: StudentProgressRecord, b: StudentProgressRecord): StudentProgressRecord => {
    const timeA = parseTimestampMs(a.completedAt);
    const timeB = parseTimestampMs(b.completedAt);
    const primary =
      b.score > a.score
        ? b
        : a.score > b.score
          ? a
          : timeB > timeA
            ? b
            : a;
    const secondary = primary === a ? b : a;

    return {
      ...primary,
      observations:
        primary.observations?.trim() || secondary.observations?.trim() || '',
      timeOnTaskSeconds: Math.max(a.timeOnTaskSeconds ?? 0, b.timeOnTaskSeconds ?? 0) || undefined,
      attemptNumber: Math.max(a.attemptNumber ?? 1, b.attemptNumber ?? 1),
      misconceptionsDetected: Array.from(
        new Set([
          ...(a.misconceptionsDetected ?? []),
          ...(b.misconceptionsDetected ?? [])
        ])
      )
    };
  };

  for (const rec of [...validRemote, ...validLocal]) {
    const existingById = byId.get(rec.id);
    if (existingById) {
      conflictsResolved += 1;
      byId.set(rec.id, chooseWinner(existingById, rec));
    } else {
      byId.set(rec.id, rec);
    }
  }

  // Reconcile same student + experiment offline duplicates queued across offline reloads.
  const byComposite = new Map<string, StudentProgressRecord>();
  for (const rec of byId.values()) {
    const compositeKey = `${rec.studentId || 'local'}::${rec.experimentId}`;
    const existing = byComposite.get(compositeKey);
    if (existing) {
      conflictsResolved += 1;
      byComposite.set(compositeKey, chooseWinner(existing, rec));
    } else {
      byComposite.set(compositeKey, rec);
    }
  }

  const merged = Array.from(byComposite.values()).sort(
    (a, b) => parseTimestampMs(b.completedAt) - parseTimestampMs(a.completedAt)
  );

  return { merged, conflictsResolved, droppedInvalid };
}

export function exportWorkspaceBackup(keys: string[]): WorkspaceBackupPayload {
  const items: Record<string, unknown> = {};
  if (typeof window !== 'undefined') {
    for (const key of keys) {
      try {
        const raw = window.localStorage.getItem(key);
        if (raw !== null) {
          items[key] = JSON.parse(raw);
        }
      } catch {
        // Skip unreadable keys during backup export.
      }
    }
  }
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    items
  };
}

export function parseWorkspaceBackup(rawJson: string): WorkspaceBackupPayload | null {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') return null;
    const candidate = parsed as Partial<WorkspaceBackupPayload>;
    if (
      candidate.version !== 1 ||
      typeof candidate.exportedAt !== 'string' ||
      !candidate.items ||
      typeof candidate.items !== 'object' ||
      Array.isArray(candidate.items)
    ) {
      return null;
    }
    return candidate as WorkspaceBackupPayload;
  } catch {
    return null;
  }
}

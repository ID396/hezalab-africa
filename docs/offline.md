# HezaLab Offline Architecture, Sync & Conflict Policy

This document describes what "offline" actually means in HezaLab, what is and
is not cached, how queued results sync, and how conflicts are resolved. It is
the reference for the school-device test checklist at the end.

## 1. What is cached where

| Layer | Mechanism | Contents | Lifetime |
| --- | --- | --- | --- |
| App shell | `hezalab-shell-v3` Cache Storage | `index.html` (SPA entry) | Until SW update |
| Build assets | `hezalab-assets-v3` Cache Storage | Hashed `/assets/*` JS/CSS/fonts/images (cache-first, immutable) | Until evicted by pack removal or quota |
| Runtime static | `hezalab-runtime-v3` Cache Storage | Other same-origin GETs (stale-while-revalidate, capped at 120 entries) | Bounded; oldest evicted first |
| Experiment catalog | Bundled JS (`mockData.ts`) + generated labs in `localStorage` (`hezalab_generated_labs`) | Experiment metadata, objectives, quizzes | With app bundle / device storage |
| Queued results | `localStorage` (`hezalab_offline_sync_queue_<userId>`) | Unsubmitted `StudentProgressRecord`s | Until synced |
| Subject packs | `localStorage` URL lists (`hezalab_offline_pack_urls_<subject>`) | Which `/assets/` chunks belong to each downloaded pack | Until pack removed |

**Explicitly never cached:** `/api/*`, `/auth/*`, `sw.js`, and anything
cross-origin (Supabase Auth/Postgres, telemetry, AI endpoints). Authentication
and all cloud data require connectivity; only the UI shell and downloaded
simulator code work offline.

## 2. Offline packs — what "Download" really does

`togglePackageDownload` / `downloadAllOfflinePackages` (Offline page) do **not**
copy files into a private cache. They:

1. Dynamically `import()` every experiment module for the subject. Each import
   fetches its hashed chunk through the service worker, which stores it in
   `hezalab-assets-v3` (the SW awaits the cache write, so a resolved import
   means the chunk is durable).
2. Record the newly fetched `/assets/` URLs per subject in localStorage.
3. Verify — when a service worker controls the page — that the recorded URLs
   are actually present in the assets cache (`countCachedPackAssets`) before
   marking the pack downloaded. A pack that cannot be verified is **not**
   flagged as downloaded.

"Remove" evicts exactly the URLs recorded for that subject, **except** URLs
still claimed by other downloaded packs (vendor chunks like `vendor-react`
are shared across subjects). If nothing is evicted, the pack is flagged
online-only and shared assets remain until the runtime/asset caches are
trimmed by the browser or a SW update.

### What still requires connectivity

- Sign-in and all Supabase-backed dashboards (classrooms, assignments,
  progress history from the server).
- Heza AI Studio generation and moderation.
- First-time visits to labs in packs that were never downloaded — their lazy
  chunks are not in the cache. Download packs **before** going offline.
- Immersive/WebXR and AI-simulation endpoints.

## 3. Result synchronization & conflict handling

`completeExperiment` has three paths:

- **Online:** submits via `submit_experiment_result` RPC immediately.
- **`navigator.onLine === false`:** appends the record to the local sync queue
  (`mergeOfflineSyncQueues`) and toasts "Saved locally".
- **Flaky network (online but failing):** the RPC error path appends the same
  record to the queue — nothing is lost.

On reconnect, an effect auto-flushes the queue (`syncOfflineData`), and the
Offline page offers a manual "Sync queued results now" button.

### Idempotency

Every queued record carries a client-generated `id` sent as
`p_client_record_id`. The RPC dedupes on `(student_id, client_record_id)`, so
retries after ambiguous failures (request reached server, response lost) never
double-submit.

### Merge/conflict rules (`mergeOfflineSyncQueues`)

- Structurally invalid records are dropped and counted.
- Records dedupe by `id`; same `(studentId, experimentId)` pairs reconcile to
  the **higher score**, tie-broken by newer `completedAt`, merging
  observations, `timeOnTaskSeconds` (max), `attemptNumber` (max), and the
  union of `misconceptionsDetected`.
- The queue preserves work: `syncOfflineData` stops at the first failure and
  keeps the remainder queued for the next reconnect.

### Teacher-side edits while a student is offline

Assignment edits (title, due date, instructions, status) are **not** queued
offline — teachers need connectivity, and the server is authoritative. A
student who completed a lab offline submits it on sync regardless of
concurrent teacher edits; `submit_experiment_result` links submissions to
active/overdue assignments at sync time. If an assignment was deleted or its
classroom changed while the student was offline, the result still records as
a progress record; it simply does not attach to a submission row.

## 4. Updates, stale cache & storage quotas

- **SW updates:** `sw.js` is bump-versioned (`SW_VERSION`). On activate, all
  `hezalab-*` caches outside the active set are deleted — this is also how
  legacy `hezalab-shell-v1`/`hezalab-pack-*-v1` caches from earlier builds are
  cleaned up. `index.html` is always fetched network-first, so new deploys
  reach users on next navigation; hashed assets are immutable and safe to
  cache forever.
- **Stale content:** navigation is network-first — users get the latest shell
  when online and the cached shell only when the network fails. There is no
  stale-while-revalidate for HTML, so a cached shell cannot mask a deploy.
- **Quotas:** all `cache.put` calls are wrapped — a `QuotaExceededError`
  degrades to serving the network response rather than breaking the app.
  `localStorage` writes report `quotaExceeded` via `writeStoredValueSafe`.
  On devices where the browser evicts Cache Storage under pressure, the next
  online visit re-caches on demand; queued results live in localStorage and
  survive Cache Storage eviction.
- **Corrupt localStorage:** `readStoredValueSafe` quarantines malformed JSON
  to `hezalab_corrupt_backup_*` keys and falls back instead of crash-looping.

## 5. School device test checklist

Run on a real low-cost Android device on a throttled/flaky connection
(Chrome DevTools → Network throttling, or a school Wi-Fi with packet loss):

1. **Clean offline reload:** download all packs online → DevTools offline →
   reload → sign-in state may require prior session; open each subject lab and
   confirm the simulator renders and a result queues ("Saved locally").
2. **Update flow:** deploy a new build → reload online → confirm new
   `sw.js` activates, old caches are pruned (Application → Cache Storage),
   and previously downloaded packs still work offline afterwards.
3. **Stale cache:** with the SW controlling, load the app online, deploy a
   new build, go offline, reload — you should get the *previous* shell
   (expected); come back online and reload to get the new one.
4. **Storage quota:** fill device storage (or use a small quota profile) →
   attempt pack download → expect a clear warning toast, not a crash; verify
   `localStorage` queue still accepts results.
5. **Unstable network:** toggle airplane mode mid-sync → confirm queue
   preserves unsynced records and auto-sync fires on reconnect without
   duplicates (check `progress_records` count).
6. **First-visit gap:** go offline and open a lab from a pack that was never
   downloaded → expect a load error; this is documented behavior, not a bug.

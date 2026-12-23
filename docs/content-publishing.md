# HezaLab Curriculum & Content Publishing Workflow

All experiment catalog content lives in `src/data/mockData.ts` (and generated
labs in `ai_generated_labs`). This document defines how new curriculum content
is published safely.

## Rules

1. **Catalog changes go through pull requests.** Never edit production data
   directly; there is no admin write path for `experiment_catalog`.
2. **CI validates every change.** `src/data/mockData.test.ts` runs in the
   `verify` job of `.github/workflows/ci.yml` on every push and pull request.
   It enforces:
   - Unique REB curriculum codes (`curriculumCode`).
   - `reviewStatus` must be `educator-reviewed` or `teacher-reviewed` for
     published experiments (AI drafts stay `ai-unreviewed` until moderated).
   - Required safety notes, misconceptions, quiz shape (options, single
     correct index, explanations), and equipment lists.
   - Offline-package experiment counts match the catalog.
3. **Two-person review for curriculum content.** A second educator (or the
   curriculum lead) must approve the PR before merge — the same bar applied
   to `reviewedBy` metadata in the catalog entry.

## Adding a new experiment

1. Branch from `main`.
2. Add the `Experiment` entry in `src/data/mockData.ts` with:
   - `curriculumCode` following the `REB-<SUBJECT>-<GRADE>-U<n>` convention.
   - `curriculumRef` citing the Rwanda REB / CBC unit.
   - `safetyNotes` for any physical-world counterpart.
   - `commonMisconceptions` with corrections (feeds outcome analytics).
   - `questions` with 3–5 options and explanations.
3. If the experiment ships in an offline package, update the package's
   `experimentsCount`/contents so the offline test stays green.
4. Open a PR; CI runs lint, unit tests, build, bundle budget, and the
   cross-browser e2e matrix.
5. After merge, the catalog is served to all clients on next load — no
   deployment step beyond the normal release.

## AI-generated labs

Labs produced by Heza AI Studio are stored in `ai_generated_labs` with
`moderation_status = 'pending_review'`. Teachers moderate them in the app;
only `approved` packages are assignable. The same pedagogical bar applies —
AI output is a draft, not a publication channel.

## Content updates & withdrawals

- To fix content, open a PR like any other change.
- To withdraw an experiment, remove it from `EXPERIMENTS_DATA` and any
  offline packages in the same PR. Existing `progress_records` keep their
  denormalized `experiment_title`, so learner history is preserved.

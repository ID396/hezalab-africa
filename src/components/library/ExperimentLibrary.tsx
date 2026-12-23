/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import type { Subject, Difficulty } from '../../types';
import {
  ArrowRight,
  Atom,
  CheckCircle2,
  Clock,
  Dna,
  Download,
  FlaskConical,
  Search,
  Sparkles,
  Trash2,
  Upload,
  WifiOff
} from 'lucide-react';
import {
  downloadGeneratedLabFile,
  parseImportedGeneratedLabs
} from '../../utils/generatedLabFile';

type SourceFilter = 'all' | 'curriculum' | 'heza-ai' | 'offline-ready';

export const ExperimentLibrary: React.FC = () => {
  const {
    experiments,
    generatedLabs,
    addGeneratedLab,
    removeGeneratedLab,
    offlinePackages,
    togglePackageDownload,
    startExperiment,
    studentProfile,
    setRoute,
    isOfflineSimulated,
    showToast
  } = useApp();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSubject, setSelectedSubject] = useState<Subject | 'all'>('all');
  const [selectedSource, setSelectedSource] = useState<SourceFilter>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty | 'all'>('all');
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const generatedIds = useMemo(() => new Set(generatedLabs.map(lab => lab.id)), [generatedLabs]);
  const downloadedSubjects = useMemo(
    () => new Set(offlinePackages.filter(pkg => pkg.isDownloaded).map(pkg => pkg.subject)),
    [offlinePackages]
  );

  const offlineReadyCount = useMemo(
    () =>
      experiments.filter(
        exp => generatedIds.has(exp.id) || downloadedSubjects.has(exp.subject)
      ).length,
    [experiments, generatedIds, downloadedSubjects]
  );

  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return experiments.filter(exp => {
      const isAi = exp.simulationType === 'ai-generated';
      const isOfflineReady = isAi || downloadedSubjects.has(exp.subject);

      const matchesSearch =
        !query ||
        exp.title.toLowerCase().includes(query) ||
        exp.summary.toLowerCase().includes(query) ||
        exp.curriculumRef.toLowerCase().includes(query) ||
        exp.curriculumCode.toLowerCase().includes(query);

      const matchesSubject = selectedSubject === 'all' || exp.subject === selectedSubject;
      const matchesSource =
        selectedSource === 'all' ||
        (selectedSource === 'curriculum' && !isAi) ||
        (selectedSource === 'heza-ai' && isAi) ||
        (selectedSource === 'offline-ready' && isOfflineReady);
      const matchesDifficulty = selectedDifficulty === 'all' || exp.difficulty === selectedDifficulty;
      const matchesLevel =
        selectedLevel === 'all' ||
        (selectedLevel === 'lower' && (exp.gradeLevel.includes('S1') || exp.gradeLevel.includes('S2') || exp.gradeLevel.includes('S3'))) ||
        (selectedLevel === 'upper' && (exp.gradeLevel.includes('S4') || exp.gradeLevel.includes('S5') || exp.gradeLevel.includes('S6')));

      return matchesSearch && matchesSubject && matchesSource && matchesDifficulty && matchesLevel;
    });
  }, [
    experiments,
    generatedIds,
    downloadedSubjects,
    searchQuery,
    selectedSubject,
    selectedSource,
    selectedDifficulty,
    selectedLevel
  ]);

  const handleImportJson = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedGeneratedLabs(text);
      imported.forEach(addGeneratedLab);
      setSelectedSource('heza-ai');
      showToast(
        `Imported ${imported.length} Heza AI simulation${imported.length === 1 ? '' : 's'} for offline use.`,
        'success'
      );
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Could not import simulation file.',
        'warning'
      );
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="text-xs font-semibold text-teal-700 dark:text-teal-400">
            Curriculum & Heza AI Catalog
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Science Laboratory Experiment Library
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Browse REB curriculum labs and simulations created with Heza AI. Download packs once to open and practice offline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={e => void handleImportJson(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import AI Lab</span>
          </button>
          <button
            type="button"
            onClick={() => setRoute('offline')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            <span>Offline Downloads ({offlineReadyCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setRoute('ai-studio')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Create with Heza AI</span>
          </button>
        </div>
      </div>

      {isOfflineSimulated && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>You are currently offline. Showing downloaded packs and saved Heza AI labs.</span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedSource('offline-ready')}
            className="font-semibold underline whitespace-nowrap"
          >
            Show offline-ready only
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search experiments, Heza AI labs, or curriculum codes..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <select
            value={selectedLevel}
            onChange={e => setSelectedLevel(e.target.value)}
            className="w-full md:w-48 py-2 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
          >
            <option value="all">All Secondary Levels</option>
            <option value="lower">Lower Secondary (S1–S3)</option>
            <option value="upper">Upper Secondary (S4–S6)</option>
          </select>

          <select
            value={selectedDifficulty}
            onChange={e => setSelectedDifficulty(e.target.value as Difficulty | 'all')}
            className="w-full md:w-44 py-2 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
          >
            <option value="all">All Difficulties</option>
            <option value="foundational">Foundational</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          {/* Source Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 font-medium mr-1">Source:</span>
            {([
              { id: 'all', label: `All (${experiments.length})` },
              { id: 'curriculum', label: `Validated Core Labs (${experiments.length - generatedLabs.length})` },
              { id: 'heza-ai', label: `AI-Generated Drafts (${generatedLabs.length})` },
              { id: 'offline-ready', label: `Offline Ready (${offlineReadyCount})` }
            ] as const).map(opt => {
              const active = selectedSource === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedSource(opt.id)}
                  className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? opt.id === 'heza-ai'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-teal-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Subject Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 font-medium mr-1">Subject:</span>
            {([
              { id: 'all', label: 'All' },
              { id: 'physics', label: 'Physics' },
              { id: 'chemistry', label: 'Chemistry' },
              { id: 'biology', label: 'Biology' }
            ] as const).map(subj => {
              const active = selectedSubject === subj.id;
              return (
                <button
                  key={subj.id}
                  type="button"
                  onClick={() => setSelectedSubject(subj.id)}
                  className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {subj.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Validated Core Curriculum Labs vs AI-Generated Labs (separated clearly) */}
      {(() => {
        const validatedList = filtered.filter(exp => exp.simulationType === 'deterministic');
        const aiList = filtered.filter(exp => exp.simulationType === 'ai-generated');

        const renderCard = (exp: (typeof filtered)[number]) => {
          const isCompleted = studentProfile.completedExperimentIds.includes(exp.id);
          const aiLab = generatedLabs.find(lab => lab.id === exp.id);
          const isAi = exp.simulationType === 'ai-generated';
          const isTeacherReviewed = exp.reviewStatus === 'teacher-reviewed';
          const subjectPack = offlinePackages.find(pkg => pkg.subject === exp.subject);
          const isOfflineReady = isAi || Boolean(subjectPack?.isDownloaded);

          return (
            <article
              key={exp.id}
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 min-w-0">
                    {exp.subject === 'physics' && <Atom className="w-3.5 h-3.5 text-teal-600 shrink-0" />}
                    {exp.subject === 'chemistry' && <FlaskConical className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                    {exp.subject === 'biology' && <Dna className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                    <span className="capitalize font-semibold">{exp.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{exp.gradeLevel}</span>
                  </div>

                  <span className="font-mono tabular-nums text-teal-700 dark:text-teal-400 font-semibold shrink-0">
                    +{exp.xpReward} XP
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  {isAi ? (
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold ${
                        isTeacherReviewed
                          ? 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200'
                          : 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
                      }`}
                    >
                      <Sparkles className="w-3 h-3" />
                      {isTeacherReviewed ? 'AI Draft · Teacher Reviewed' : 'AI Draft · Needs Review'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 dark:bg-teal-950/50 px-2 py-0.5 font-semibold text-teal-800 dark:text-teal-200">
                      <CheckCircle2 className="w-3 h-3" />
                      Validated Engine · Educator-Reviewed
                    </span>
                  )}
                  <span className="font-mono rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-slate-600 dark:text-slate-300">
                    {exp.curriculumCode}
                  </span>
                </div>

                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                    {exp.title}
                  </h2>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
                    {exp.summary}
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                  <div className="text-slate-500 dark:text-slate-400 font-medium">
                    {isAi ? 'AI-Suggested Topic Reference (verify before grading)' : 'REB Curriculum Alignment'}
                  </div>
                  <div className="font-mono">{exp.curriculumRef}</div>
                  {!isAi && (
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Includes {exp.safetyNotes.length} safety checks · {exp.commonMisconceptions.length} misconceptions
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    ~{exp.estimatedMinutes} min
                  </span>
                  <span className={`inline-flex items-center gap-1 font-sans font-medium ${isOfflineReady ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'}`}>
                    {isOfflineReady ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isAi ? 'Saved on device' : 'Offline ready'}</span>
                      </>
                    ) : (
                      <span>Online only</span>
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startExperiment(exp.id)}
                    className={`flex-1 px-3.5 py-2 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      isAi
                        ? 'bg-indigo-600 hover:bg-indigo-500'
                        : 'bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500'
                    }`}
                  >
                    <span>{isCompleted ? 'Replay Lab' : 'Launch Lab'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  {aiLab ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          downloadGeneratedLabFile(aiLab);
                          showToast(`Downloaded "${aiLab.title}" for offline use.`, 'success');
                        }}
                        title="Download simulation file (.json)"
                        aria-label={`Download ${aiLab.title} offline file`}
                        className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          removeGeneratedLab(aiLab.id);
                          showToast(`Removed "${aiLab.title}" from saved AI labs.`, 'info');
                        }}
                        title="Delete saved AI lab"
                        aria-label={`Remove ${aiLab.title}`}
                        className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-rose-600 hover:border-rose-300 dark:hover:border-rose-800"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : subjectPack ? (
                    <button
                      type="button"
                      onClick={() => togglePackageDownload(subjectPack.id)}
                      title={subjectPack.isDownloaded ? `${exp.subject} pack cached offline` : `Download ${exp.subject} pack for offline use`}
                      aria-label={subjectPack.isDownloaded ? `Remove ${exp.subject} offline cache` : `Download ${exp.subject} pack offline`}
                      className={`p-2 rounded-lg border transition-colors ${
                        subjectPack.isDownloaded
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {subjectPack.isDownloaded ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                    </button>
                  ) : null}
                </div>
              </div>
            </article>
          );
        };

        return (
          <div className="space-y-8">
            {validatedList.length > 0 && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      Validated Core Curriculum Labs ({validatedList.length})
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Deterministic physics, chemistry, and biology simulations aligned to REB CBC units with educator-reviewed objectives, apparatus, safety, and misconceptions.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {validatedList.map(renderCard)}
                </div>
              </section>
            )}

            {aiList.length > 0 && (
              <section className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
                  <strong>AI-Generated Lab Drafts ({aiList.length}):</strong> Created with Heza AI symbolic formulas. Unreviewed drafts are not authoritative curriculum material and require teacher verification before classroom grading.
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {aiList.map(renderCard)}
                </div>
              </section>
            )}
          </div>
        );
      })()}

      {filtered.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-3 bg-white dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            {selectedSource === 'heza-ai' && generatedLabs.length === 0
              ? 'No Heza AI simulations saved on this device yet.'
              : 'No experiments match your current filters.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {selectedSource === 'heza-ai' && generatedLabs.length === 0 ? (
              <>
                <button
                  type="button"
                  onClick={() => setRoute('ai-studio')}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                >
                  Open Heza AI Studio
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                >
                  Import AI Lab JSON
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedSubject('all');
                  setSelectedSource('all');
                  setSelectedDifficulty('all');
                  setSelectedLevel('all');
                }}
                className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

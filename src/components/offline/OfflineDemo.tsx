/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wifi,
  WifiOff
} from 'lucide-react';
import {
  downloadAllGeneratedLabsFile,
  downloadGeneratedLabFile,
  parseImportedGeneratedLabs
} from '../../utils/generatedLabFile';

type OfflineFilter = 'all' | 'downloaded' | 'heza-ai' | 'physics' | 'chemistry' | 'biology';

export const OfflineDemo: React.FC = () => {
  const {
    experiments,
    generatedLabs,
    addGeneratedLab,
    removeGeneratedLab,
    offlinePackages,
    togglePackageDownload,
    downloadAllOfflinePackages,
    isOfflineSimulated,
    offlineSyncQueue,
    syncOfflineData,
    startExperiment,
    setRoute,
    showToast
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<OfflineFilter>('all');
  const [downloadingAll, setDownloadingAll] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const downloadedSubjects = useMemo(
    () => new Set(offlinePackages.filter(pkg => pkg.isDownloaded).map(pkg => pkg.subject)),
    [offlinePackages]
  );
  const generatedIds = useMemo(() => new Set(generatedLabs.map(lab => lab.id)), [generatedLabs]);
  const cachedPackCount = offlinePackages.filter(pkg => pkg.isDownloaded).length;
  const allCached = cachedPackCount === offlinePackages.length && offlinePackages.length > 0;

  const catalogItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return experiments
      .map(exp => {
        const aiLab = generatedLabs.find(lab => lab.id === exp.id);
        const pack = offlinePackages.find(pkg => pkg.subject === exp.subject);
        const isReady = Boolean(aiLab) || Boolean(pack?.isDownloaded);
        return { exp, aiLab, pack, isReady };
      })
      .filter(({ exp, aiLab, isReady }) => {
        if (filter === 'downloaded' && !isReady) return false;
        if (filter === 'heza-ai' && !aiLab) return false;
        if ((filter === 'physics' || filter === 'chemistry' || filter === 'biology') && exp.subject !== filter) {
          return false;
        }
        if (!query) return true;
        return (
          exp.title.toLowerCase().includes(query) ||
          exp.subject.toLowerCase().includes(query) ||
          exp.curriculumRef.toLowerCase().includes(query)
        );
      });
  }, [experiments, generatedLabs, offlinePackages, filter, searchQuery]);

  const offlineReadyTotal = experiments.filter(
    exp => generatedIds.has(exp.id) || downloadedSubjects.has(exp.subject)
  ).length;

  const handleDownloadAll = async () => {
    setDownloadingAll(true);
    await downloadAllOfflinePackages();
    setDownloadingAll(false);
  };

  const handleImportJson = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedGeneratedLabs(text);
      imported.forEach(addGeneratedLab);
      setFilter('heza-ai');
      showToast(
        `Imported ${imported.length} Heza AI simulation${imported.length === 1 ? '' : 's'} onto this device.`,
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
            Offline Library & Sync
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Downloads & Offline Learning
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Download core science packs once and access saved Heza AI simulations anytime without internet. Completed quiz results queue locally and sync when you reconnect.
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
            disabled={allCached || downloadingAll || isOfflineSimulated}
            onClick={() => void handleDownloadAll()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap"
          >
            {allCached ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>All packs downloaded</span>
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                <span>{downloadingAll ? 'Downloading…' : 'Download all packs'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Connectivity Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5 flex items-center gap-3.5">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
              isOfflineSimulated
                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
            }`}
          >
            {isOfflineSimulated ? <WifiOff className="w-5 h-5" /> : <Wifi className="w-5 h-5" />}
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              {isOfflineSimulated ? 'Offline mode active' : 'Online & connected'}
            </div>
            <div className="text-xs text-slate-500">
              {isOfflineSimulated
                ? 'Open any saved lab below without internet.'
                : 'Cache labs now before going offline.'}
            </div>
          </div>
        </div>

        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500">Ready on this device</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {offlineReadyTotal}/{experiments.length}
          </div>
          <div className="text-xs text-slate-500">
            {cachedPackCount}/{offlinePackages.length} subject packs · {generatedLabs.length} Heza AI labs
          </div>
        </div>

        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500">Pending cloud sync</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {offlineSyncQueue.length}
          </div>
          <div className="text-xs text-slate-500">
            {offlineSyncQueue.length === 0 ? 'All results synchronized' : 'Queued results awaiting sync'}
          </div>
        </div>
      </div>

      {/* Main Split: Subject Packs + Cloud Sync Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Core subject packs</h2>
              <p className="text-xs text-slate-500">Caches app shell and simulator code in browser storage</p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {cachedPackCount}/{offlinePackages.length} cached
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {offlinePackages.map(pkg => (
              <div key={pkg.id} className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {pkg.title}
                  </div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums capitalize">
                    {pkg.experimentsCount} experiments · {pkg.subject} ·{' '}
                    <span className={pkg.isDownloaded ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : ''}>
                      {pkg.isDownloaded ? 'Downloaded' : 'Not downloaded'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {pkg.isDownloaded && (
                    <button
                      type="button"
                      onClick={() => setFilter(pkg.subject)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Open labs
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => togglePackageDownload(pkg.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                      pkg.isDownloaded
                        ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                        : 'bg-teal-600 text-white hover:bg-teal-500'
                    }`}
                  >
                    {pkg.isDownloaded ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Remove</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-3.5 w-3.5" />
                        <span>Download</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Pending cloud sync</h2>
            <span className="text-xs font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">
              {offlineSyncQueue.length} pending
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Lab submissions saved offline stay stored on this device until you reconnect and sync them.
          </p>

          {offlineSyncQueue.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 space-y-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto" />
              <div>All local progress is synchronized.</div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
                {offlineSyncQueue.map(item => (
                  <div key={item.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">{item.experimentTitle}</div>
                      <div className="text-slate-500 font-mono tabular-nums">
                        {item.score}% · {item.completedAt}
                      </div>
                    </div>
                    <span className="text-amber-700 dark:text-amber-400 font-medium shrink-0">Queued</span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void syncOfflineData()}
                disabled={isOfflineSimulated}
                className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sync queued results now</span>
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Find & Launch Saved Offline + Heza AI Simulations */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Find & open simulations offline
              </h2>
              <p className="text-xs text-slate-500">
                Search cached curriculum practicals and locally saved Heza AI simulations to launch immediately.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {generatedLabs.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    downloadAllGeneratedLabsFile(generatedLabs);
                    showToast(`Exported ${generatedLabs.length} Heza AI lab(s) as JSON.`, 'success');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Backup AI Labs</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setRoute('ai-studio')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Heza AI Studio</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                { id: 'all', label: `All (${experiments.length})` },
                { id: 'downloaded', label: `Ready offline (${offlineReadyTotal})` },
                { id: 'heza-ai', label: `Heza AI (${generatedLabs.length})` },
                { id: 'physics', label: 'Physics' },
                { id: 'chemistry', label: 'Chemistry' },
                { id: 'biology', label: 'Biology' }
              ] as const).map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilter(opt.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    filter === opt.id
                      ? opt.id === 'heza-ai'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-teal-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search saved lab or subject…"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>

        {catalogItems.length === 0 ? (
          <div className="p-10 text-center space-y-2 text-sm text-slate-500">
            <p>
              {filter === 'heza-ai' && generatedLabs.length === 0
                ? 'No Heza AI simulations saved on this device yet. Generate one in Heza AI or import a .json file.'
                : 'No simulations match your search.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3">Simulation</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Offline status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {catalogItems.map(({ exp, aiLab, pack, isReady }) => (
                  <tr key={exp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900 dark:text-white">{exp.title}</div>
                      <div className="text-xs text-slate-500 font-mono">{exp.curriculumCode} · {exp.gradeLevel} · {exp.curriculumRef}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                      {aiLab ? (
                        <span className={`font-semibold ${aiLab.reviewStatus === 'teacher-reviewed' ? 'text-indigo-700 dark:text-indigo-400' : 'text-amber-700 dark:text-amber-400'}`}>
                          {aiLab.reviewStatus === 'teacher-reviewed' ? 'AI · Teacher Reviewed' : 'AI Draft (Unreviewed)'}
                        </span>
                      ) : (
                        <span className="text-teal-700 dark:text-teal-400 font-semibold">Validated core</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs capitalize text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {exp.subject}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium whitespace-nowrap">
                      {isReady ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {aiLab ? 'Saved on device' : 'Ready offline'}
                        </span>
                      ) : (
                        <span className="text-slate-500">Not downloaded</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {aiLab ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                downloadGeneratedLabFile(aiLab);
                                showToast(`Downloaded "${aiLab.title}".`, 'success');
                              }}
                              title="Download JSON backup"
                              aria-label={`Download ${aiLab.title}`}
                              className="p-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                removeGeneratedLab(aiLab.id);
                                showToast(`Removed "${aiLab.title}".`, 'info');
                              }}
                              title="Delete saved AI lab"
                              aria-label={`Remove ${aiLab.title}`}
                              className="p-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : !isReady && pack ? (
                          <button
                            type="button"
                            onClick={() => togglePackageDownload(pack.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-teal-300 dark:border-teal-800 px-2.5 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                          >
                            <Download className="h-3 w-3" />
                            <span>Save pack</span>
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => startExperiment(exp.id)}
                          className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold text-white ${
                            aiLab
                              ? 'bg-indigo-600 hover:bg-indigo-500'
                              : 'bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500'
                          }`}
                        >
                          <span>Open</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import { Download, Upload, UserCheck, AlertTriangle } from 'lucide-react';
import type { Classroom, PendingStudentOnboarding } from '../../types';
import { SAMPLE_STUDENT_CSV, parseStudentRosterCsv } from '../../utils/csvRoster';
import { triggerTextDownload } from '../../utils/teacherWorkflows';

interface RosterCsvImportPanelProps {
  classrooms: Classroom[];
  defaultClassroomId?: string;
  onboardingQueue: PendingStudentOnboarding[];
  onImport: (
    rows: ReturnType<typeof parseStudentRosterCsv>['rows'],
    fallbackClassroomId?: string
  ) => Promise<{ enrolledExisting: number; queuedPending: number } | null>;
  onUpdateQueueStatus: (queueId: string, status: PendingStudentOnboarding['status']) => Promise<boolean>;
}

/**
 * Shared CSV bulk student onboarding panel for teachers and school administrators.
 */
export const RosterCsvImportPanel: React.FC<RosterCsvImportPanelProps> = ({
  classrooms,
  defaultClassroomId,
  onboardingQueue,
  onImport,
  onUpdateQueueStatus
}) => {
  const [csvText, setCsvText] = useState<string>('');
  const [fallbackClassId, setFallbackClassId] = useState<string>(defaultClassroomId || classrooms[0]?.id || '');
  const [importing, setImporting] = useState<boolean>(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => {
    if (!csvText.trim()) return null;
    return parseStudentRosterCsv(csvText);
  }, [csvText]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
  };

  const handleSubmit = async () => {
    if (!parsed || parsed.rows.length === 0) return;
    setImporting(true);
    const result = await onImport(parsed.rows, fallbackClassId || undefined);
    setImporting(false);
    if (result) setCsvText('');
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Bulk Student Onboarding (CSV Import)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload or paste CSV rows with columns{' '}
            <code className="font-mono">full_name,email,grade_level,classroom_name</code>. Registered students enroll immediately; new learners are queued and auto-enrolled upon sign-up.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => triggerTextDownload('hezalab-roster-template.csv', SAMPLE_STUDENT_CSV, 'text/csv;charset=utf-8')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Sample CSV</span>
          </button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={e => void handleFile(e)} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Choose CSV File</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-start">
        <textarea
          rows={4}
          value={csvText}
          onChange={e => setCsvText(e.target.value)}
          placeholder={SAMPLE_STUDENT_CSV}
          className="md:col-span-3 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-xs font-mono text-slate-900 dark:text-white"
        />
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Default classroom (when blank in CSV)
            <select
              value={fallbackClassId}
              onChange={e => setFallbackClassId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value="">School-wide only</option>
              {classrooms.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={importing || !parsed || parsed.rows.length === 0}
            onClick={() => void handleSubmit()}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>{importing ? 'Importing…' : `Import ${parsed?.rows.length ?? 0} Student(s)`}</span>
          </button>
        </div>
      </div>

      {parsed && parsed.errors.length > 0 && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
          <div className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>CSV Validation Notices ({parsed.errors.length})</span>
          </div>
          <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
            {parsed.errors.slice(0, 6).map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {onboardingQueue.length > 0 && (
        <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Staged Onboarding Roster ({onboardingQueue.length})
          </div>
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-2 px-3">Learner</th>
                  <th className="py-2 px-3">Email</th>
                  <th className="py-2 px-3">Classroom</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {onboardingQueue.slice(0, 12).map(q => {
                  const clsName = classrooms.find(c => c.id === q.classroomId)?.name ?? 'School-wide';
                  return (
                    <tr key={q.id}>
                      <td className="py-2 px-3 font-medium text-slate-900 dark:text-white">{q.fullName}</td>
                      <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-400">{q.email}</td>
                      <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{clsName}</td>
                      <td className="py-2 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                          q.status === 'claimed'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : q.status === 'deactivated'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                        }`}>
                          {q.status}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right">
                        {q.status !== 'claimed' && (
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateQueueStatus(q.id, q.status === 'deactivated' ? 'pending' : 'deactivated')
                            }
                            className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 hover:underline"
                          >
                            {q.status === 'deactivated' ? 'Restore' : 'Deactivate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

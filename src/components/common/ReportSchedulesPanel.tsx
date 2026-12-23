/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { CalendarClock, Download, Play, Plus, Trash2 } from 'lucide-react';
import type { Classroom, ReportSchedule } from '../../types';

interface ReportSchedulesPanelProps {
  classrooms: Classroom[];
  schedules: ReportSchedule[];
  defaultEmail?: string;
  onCreate: (schedule: Omit<ReportSchedule, 'id' | 'schoolName' | 'lastRunAt' | 'nextRunAt'>) => Promise<boolean>;
  onToggle: (scheduleId: string, isActive: boolean) => Promise<boolean>;
  onRunNow: (schedule: ReportSchedule) => Promise<void>;
  onDelete: (scheduleId: string) => Promise<boolean>;
  onExportGradesCsv: () => void;
  onExportComplianceCsv: () => void;
  onExportHtmlReport: () => void;
}

/**
 * Shared reporting export & recurring report schedule panel for teachers and school admins.
 */
export const ReportSchedulesPanel: React.FC<ReportSchedulesPanelProps> = ({
  classrooms,
  schedules,
  defaultEmail = '',
  onCreate,
  onToggle,
  onRunNow,
  onDelete,
  onExportGradesCsv,
  onExportComplianceCsv,
  onExportHtmlReport
}) => {
  const [title, setTitle] = useState('Weekly Lab Mastery Digest');
  const [reportType, setReportType] = useState<ReportSchedule['reportType']>('progress_summary');
  const [frequency, setFrequency] = useState<ReportSchedule['frequency']>('weekly');
  const [dayOfWeek, setDayOfWeek] = useState('Friday');
  const [recipientEmail, setRecipientEmail] = useState(defaultEmail);
  const [classroomId, setClassroomId] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !recipientEmail.trim()) return;
    setSaving(true);
    const ok = await onCreate({
      title,
      reportType,
      frequency,
      dayOfWeek,
      recipientEmail,
      classroomId: classroomId || null,
      isActive: true
    });
    setSaving(false);
    if (ok) setTitle('Weekly Lab Mastery Digest');
  };

  return (
    <div className="space-y-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-teal-600" />
            <span>Reporting Exports &amp; Recurring Schedules</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Download immediate CSV/HTML lab reports or schedule recurring progress &amp; standards digests.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportGradesCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Grades CSV</span>
          </button>
          <button
            type="button"
            onClick={onExportComplianceCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Compliance CSV</span>
          </button>
          <button
            type="button"
            onClick={onExportHtmlReport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Executive HTML Report</span>
          </button>
        </div>
      </div>

      <form onSubmit={e => void handleCreate(e)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs border-t border-slate-200 dark:border-slate-800 pt-4">
        <input
          required
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="Schedule name"
          aria-label="Schedule title"
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
        />
        <select
          value={reportType}
          onChange={e => setReportType(e.target.value as ReportSchedule['reportType'])}
          aria-label="Report type"
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white"
        >
          <option value="progress_summary">Student Progress Summary</option>
          <option value="assignment_compliance">Assignment Compliance</option>
          <option value="standards_mastery">Standards Mastery Matrix</option>
        </select>
        <select
          value={frequency}
          onChange={e => setFrequency(e.target.value as ReportSchedule['frequency'])}
          aria-label="Frequency"
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white"
        >
          <option value="weekly">Weekly ({dayOfWeek})</option>
          <option value="biweekly">Biweekly</option>
          <option value="monthly">Monthly</option>
        </select>
        <select
          value={classroomId}
          onChange={e => setClassroomId(e.target.value)}
          aria-label="Classroom scope"
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white"
        >
          <option value="">All classrooms</option>
          {classrooms.map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <input
          required
          type="email"
          value={recipientEmail}
          onChange={e => setRecipientEmail(e.target.value)}
          placeholder="Recipient email"
          aria-label="Recipient email"
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
        />
        <div className="flex gap-1.5">
          <select
            value={dayOfWeek}
            onChange={e => setDayOfWeek(e.target.value)}
            aria-label="Delivery day"
            className="w-24 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-slate-900 dark:text-white"
          >
            {['Monday', 'Wednesday', 'Friday'].map(d => (
              <option key={d} value={d}>{d.slice(0, 3)}</option>
            ))}
          </select>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-teal-600 px-3 py-2 font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Schedule</span>
          </button>
        </div>
      </form>

      {schedules.length > 0 && (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
          {schedules.map(sched => (
            <div key={sched.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-semibold text-slate-900 dark:text-white">{sched.title}</div>
                <div className="text-slate-500 font-mono">
                  {sched.reportType.replaceAll('_', ' ')} · {sched.frequency} ({sched.dayOfWeek}) · {sched.recipientEmail} · Next: {sched.nextRunAt}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void onRunNow(sched)}
                  className="inline-flex items-center gap-1 rounded-md border border-teal-300 dark:border-teal-800 px-2.5 py-1 font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                >
                  <Play className="h-3 w-3" /> Run Now
                </button>
                <button
                  type="button"
                  onClick={() => void onToggle(sched.id, !sched.isActive)}
                  className={`rounded-md px-2.5 py-1 font-semibold ${
                    sched.isActive
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {sched.isActive ? 'Active' : 'Paused'}
                </button>
                <button
                  type="button"
                  aria-label={`Delete schedule ${sched.title}`}
                  onClick={() => void onDelete(sched.id)}
                  className="p-1 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

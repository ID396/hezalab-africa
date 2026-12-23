/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Activity, CheckCircle2, LoaderCircle, RefreshCw, Server, XCircle } from 'lucide-react';

interface HealthPayload {
  ok?: boolean;
  service?: string;
  version?: string;
  timestamp?: string;
  uptimeSeconds?: number;
  aiConfigured?: boolean;
  authConfigured?: boolean;
}

type HealthState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; payload: HealthPayload; checkedAt: Date };

const formatUptime = (seconds: number | undefined): string => {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return '—';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
};

export const StatusPage: React.FC = () => {
  const [state, setState] = useState<HealthState>({ kind: 'loading' });

  const checkHealth = useCallback(async () => {
    setState(current => (current.kind === 'ready' ? current : { kind: 'loading' }));
    try {
      const response = await fetch('/api/health', { cache: 'no-store' });
      if (!response.ok) throw new Error(`Health endpoint returned HTTP ${response.status}`);
      const payload = (await response.json()) as HealthPayload;
      setState({ kind: 'ready', payload, checkedAt: new Date() });
    } catch (error) {
      setState({
        kind: 'error',
        message: error instanceof Error ? error.message : 'Could not reach the health endpoint.'
      });
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  const healthy = state.kind === 'ready' && state.payload.ok === true;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <header className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
          <Activity className="h-4 w-4" />
          <span>Service status</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          HezaLab platform status
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
          Live health of the application, AI assistant, and authentication services. For incident history and
          support escalation, see the service runbook in the project documentation.
        </p>
      </header>

      <section
        className={`rounded-xl border p-6 flex items-center gap-4 ${
          state.kind === 'loading'
            ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
            : healthy
              ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30'
              : 'border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30'
        }`}
        role="status"
        aria-live="polite"
      >
        {state.kind === 'loading' ? (
          <LoaderCircle className="h-8 w-8 animate-spin text-slate-400 shrink-0" />
        ) : healthy ? (
          <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400 shrink-0" />
        ) : (
          <XCircle className="h-8 w-8 text-rose-600 dark:text-rose-400 shrink-0" />
        )}
        <div>
          <p className="text-base font-bold text-slate-900 dark:text-white">
            {state.kind === 'loading'
              ? 'Checking service health…'
              : healthy
                ? 'All systems operational'
                : 'Service degraded or unreachable'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {state.kind === 'ready'
              ? `Last checked ${state.checkedAt.toLocaleTimeString()} · endpoint /api/health`
              : state.kind === 'error'
                ? state.message
                : 'Querying the deployment health endpoint.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void checkHealth()}
          disabled={state.kind === 'loading'}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${state.kind === 'loading' ? 'animate-spin' : ''}`} />
          <span>Recheck</span>
        </button>
      </section>

      {state.kind === 'ready' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-center gap-2">
            <Server className="h-4 w-4 text-teal-600" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Component details</h2>
          </div>
          <dl className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            <div className="flex items-center justify-between px-5 py-3">
              <dt className="text-slate-600 dark:text-slate-400">Service</dt>
              <dd className="font-mono text-xs text-slate-900 dark:text-white">{state.payload.service ?? '—'}</dd>
            </div>
            <div className="flex items-center justify-between px-5 py-3">
              <dt className="text-slate-600 dark:text-slate-400">Version</dt>
              <dd className="font-mono text-xs text-slate-900 dark:text-white">{state.payload.version ?? '—'}</dd>
            </div>
            <div className="flex items-center justify-between px-5 py-3">
              <dt className="text-slate-600 dark:text-slate-400">Uptime</dt>
              <dd className="font-mono text-xs text-slate-900 dark:text-white">{formatUptime(state.payload.uptimeSeconds)}</dd>
            </div>
            <div className="flex items-center justify-between px-5 py-3">
              <dt className="text-slate-600 dark:text-slate-400">AI assistant configured</dt>
              <dd className={state.payload.aiConfigured ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-rose-700 dark:text-rose-400 font-semibold'}>
                {state.payload.aiConfigured ? 'Yes' : 'No'}
              </dd>
            </div>
            <div className="flex items-center justify-between px-5 py-3">
              <dt className="text-slate-600 dark:text-slate-400">Authentication configured</dt>
              <dd className={state.payload.authConfigured ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-rose-700 dark:text-rose-400 font-semibold'}>
                {state.payload.authConfigured ? 'Yes' : 'No'}
              </dd>
            </div>
            <div className="flex items-center justify-between px-5 py-3">
              <dt className="text-slate-600 dark:text-slate-400">Health endpoint timestamp</dt>
              <dd className="font-mono text-xs text-slate-900 dark:text-white">
                {state.payload.timestamp ? new Date(state.payload.timestamp).toLocaleString() : '—'}
              </dd>
            </div>
          </dl>
        </section>
      )}

      <p className="text-xs text-slate-500 dark:text-slate-400">
        This page reads the same <code className="font-mono">/api/health</code> contract used by external uptime
        monitors. Schools on institutional plans should subscribe to the hosted status page described in the
        support runbook for incident history and scheduled maintenance notices.
      </p>
    </div>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  AlertTriangle,
  Eye,
  Globe,
  Lock,
  Scale,
  ShieldCheck,
  Wifi
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { RWANDA_LOCALIZATION_REQUIREMENTS, translate } from '../../i18n/translations';
import { RETENTION_POLICY_PRINCIPLES } from '../../utils/analyticsEngine';

export const TrustAndPrivacyPage: React.FC = () => {
  const { locale, isAuthenticated, setRoute, accessibility, updateAccessibility } = useApp();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <header className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
          <ShieldCheck className="h-4 w-4" />
          <span>Trust, Safety, Accessibility &amp; Compliance</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          HezaLab Safety, Accessibility &amp; Privacy Governance
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
          Transparent documentation of physical laboratory boundaries, WCAG 2.1 AA accessibility modes, Rwanda language localization requirements, and student privacy protections for minors.
        </p>
      </header>

      {/* 1. Content & Physical Laboratory Safety Disclaimer */}
      <section className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-6 space-y-3">
        <h2 className="text-base font-bold text-amber-950 dark:text-amber-200 flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-700 dark:text-amber-400 shrink-0" />
          <span>{translate(locale, 'safetyDisclaimerTitle')}</span>
        </h2>
        <div className="text-xs sm:text-sm text-amber-950/90 dark:text-amber-100 space-y-2 leading-relaxed">
          <p>
            HezaLab simulations are educational models designed to prepare learners for practical science and reinforce conceptual reasoning. Virtual apparatus and simplified models do not capture all real-world physical hazards.
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <strong>Mandatory Supervision &amp; PPE:</strong> Physical benchwork requires a qualified science teacher, safety goggles, lab coats, fume/ventilation controls, and institutional chemical disposal procedures.
            </li>
            <li>
              <strong>Educator Review of AI Content:</strong> AI-generated drafts from Heza AI Studio use symbolic approximations and must be moderated and approved by an educator before classroom assignment.
            </li>
          </ul>
        </div>
      </section>

      {/* 2. Child / Student Privacy & Legal Compliance Matrix */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Scale className="h-5 w-5 text-teal-600" />
              <span>Child Privacy &amp; Regulatory Alignment Checklist</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Important: Schools deploying HezaLab for minors must confirm institutional legal sign-off with qualified counsel in their jurisdiction.
            </p>
          </div>
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => setRoute('account')}
              className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-600"
            >
              Manage My Privacy, Export &amp; Deletion
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-4 space-y-1.5">
            <div className="font-bold text-slate-900 dark:text-white">Rwanda Law N° 058/2021</div>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Personal Data Protection &amp; Privacy Law: supports lawful school/guardian consent for minors, data minimization, bounded retention (90–730 days), right of access/portability (JSON export), and right to erasure. Verify NCSA controller/processor registration with counsel.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-4 space-y-1.5">
            <div className="font-bold text-slate-900 dark:text-white">COPPA (Under-13 Students)</div>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Zero behavioral advertising, zero cross-site ad trackers, and optional session telemetry disabled by default. Schools acting as educational agents require verified guardian/school authorization notices on under-13 accounts.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-4 space-y-1.5">
            <div className="font-bold text-slate-900 dark:text-white">GDPR / UK GDPR Equivalent</div>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Article 8 minor consent age gating, Data Processing Addendum (DPA) verification for cross-border hosting (Supabase/Vercel), purpose limitation, and self-service JSON export &amp; permanent account deletion RPCs.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
          {RETENTION_POLICY_PRINCIPLES.map(item => (
            <div key={item.title} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1">
              <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-teal-600" />
                <span>{item.title}</span>
              </div>
              <p className="text-slate-600 dark:text-slate-300">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Accessibility, Low-Vision & Low-Bandwidth Quick Controls */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Eye className="h-5 w-5 text-teal-600" />
            <span>Accessibility, Low-Vision &amp; Low-Bandwidth Controls</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Keyboard skip links, focus rings, screen-reader landmarks, 2D SVG/text alternatives for all Three.js 3D scenes, and reduced-motion detection are active across the platform.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            {
              key: 'highContrast' as const,
              label: translate(locale, 'highContrast'),
              desc: 'Boosts text/surface contrast and thickens keyboard focus outlines.'
            },
            {
              key: 'largeText' as const,
              label: translate(locale, 'largeText'),
              desc: 'Scales base typography to 112.5% for low-vision readability.'
            },
            {
              key: 'reducedMotion' as const,
              label: translate(locale, 'reducedMotion'),
              desc: 'Halts 3D auto-rotation, molecular vibration, and lab CSS animations.'
            },
            {
              key: 'lowBandwidth' as const,
              label: translate(locale, 'lowBandwidth'),
              desc: 'Replaces heavy 3D WebGL loops & hero images with fast 2D accessible views.'
            }
          ].map(opt => (
            <label
              key={opt.key}
              className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 p-3.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 dark:text-white">{opt.label}</span>
                <input
                  type="checkbox"
                  checked={accessibility[opt.key]}
                  onChange={e => updateAccessibility({ [opt.key]: e.target.checked })}
                  className="accent-teal-600"
                />
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">{opt.desc}</span>
            </label>
          ))}
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
          <Wifi className="h-4 w-4 text-teal-600 shrink-0" />
          <span>
            Low-bandwidth detection automatically enables lightweight mode when browsers report <code className="font-mono">Save-Data</code> or <code className="font-mono">2G</code> links.
          </span>
        </div>
      </section>

      {/* 4. Rwanda & East Africa Localization Requirements */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Globe className="h-5 w-5 text-teal-600" />
            <span>Rwanda &amp; Multilingual Localization Requirements</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Switch between English, Ikinyarwanda, Français, and Kiswahili from the top navigation bar.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {RWANDA_LOCALIZATION_REQUIREMENTS.map(item => (
            <div key={item.language} className="rounded-lg border border-slate-200 dark:border-slate-700 p-4 space-y-1.5">
              <div className="font-bold text-slate-900 dark:text-white">{item.language}</div>
              <div className="text-[11px] font-semibold text-teal-700 dark:text-teal-400">{item.status}</div>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{item.requirement}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

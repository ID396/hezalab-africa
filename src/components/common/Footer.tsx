/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useApp } from '../../context/AppContext';
import type { UserRole } from '../../types';
import { translate } from '../../i18n/translations';
import { FlaskConical, MapPin, Globe, Sparkles } from 'lucide-react';

export const Footer: React.FC = () => {
  const { isAuthenticated, setRoute, setRequestedRole, startExperiment, locale } = useApp();
  const openPerspective = (requestedRole: UserRole) => {
    if (!isAuthenticated) {
      setRequestedRole(requestedRole);
      setRoute('auth');
      return;
    }

    setRoute(requestedRole);
  };

  return (
    <footer className="w-full bg-slate-900 text-slate-400 py-12 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-slate-800">
          {/* Brand & Mission */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-500 text-slate-950 flex items-center justify-center font-bold">
                <FlaskConical className="w-4 h-4" />
              </div>
              <span className="text-xl font-bold tracking-tight text-white">
                HezaLab <span className="text-teal-400">Africa</span>
              </span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed max-w-md">
              Democratizing practical science and technology education for African secondary schools through browser-based 3D simulations, Virtual Reality, and offline-first digital laboratories.
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-teal-400" /> Kigali, Rwanda
              </span>
              <span>·</span>
              <span className="flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-teal-400" /> Pan-African STEM Initiative
              </span>
              <span>·</span>
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-teal-400" /> REB CBC Aligned
              </span>
            </div>
          </div>

          {/* Quick Access */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-slate-200 uppercase tracking-wider">
              Virtual Laboratories
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  onClick={() => startExperiment('physics-ohms-law')}
                  className="hover:text-teal-400 transition-colors text-left"
                >
                  Physics: Ohm's Law & Circuits
                </button>
              </li>
              <li>
                <button
                  onClick={() => startExperiment('physics-projectile')}
                  className="hover:text-teal-400 transition-colors text-left"
                >
                  Physics: Projectile Motion
                </button>
              </li>
              <li>
                <button
                  onClick={() => startExperiment('physics-optics-snell')}
                  className="hover:text-teal-400 transition-colors text-left"
                >
                  Physics: Light Refraction &amp; Snell&apos;s Law
                </button>
              </li>
              <li>
                <button
                  onClick={() => startExperiment('chemistry-titration')}
                  className="hover:text-teal-400 transition-colors text-left"
                >
                  Chemistry: Acid-Base Titration
                </button>
              </li>
              <li>
                <button
                  onClick={() => startExperiment('chemistry-reactions')}
                  className="hover:text-teal-400 transition-colors text-left"
                >
                  Chemistry: Chemical Reactions
                </button>
              </li>
              <li>
                <button
                  onClick={() => startExperiment('chemistry-electrolysis')}
                  className="hover:text-teal-400 transition-colors text-left"
                >
                  Chemistry: Electrolysis of Water
                </button>
              </li>
              <li>
                <button
                  onClick={() => startExperiment('biology-microscope')}
                  className="hover:text-teal-400 transition-colors text-left"
                >
                  Biology: Virtual Microscope
                </button>
              </li>
              <li>
                <button
                  onClick={() => startExperiment('biology-plant-cell')}
                  className="hover:text-teal-400 transition-colors text-left"
                >
                  Biology: 3D Plant Cell Explorer
                </button>
              </li>
              <li>
                <button
                  onClick={() => startExperiment('biology-photosynthesis')}
                  className="hover:text-teal-400 transition-colors text-left"
                >
                  Biology: Photosynthesis &amp; Light
                </button>
              </li>
            </ul>
          </div>

          {/* Stakeholder Perspectives */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-slate-200 uppercase tracking-wider">
              Explore Perspectives
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => openPerspective('student')}
                  className="text-left hover:text-teal-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded transition-colors"
                >
                  Student Experience & Gamification
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openPerspective('teacher')}
                  className="text-left hover:text-teal-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded transition-colors"
                >
                  Teacher Classroom Management
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openPerspective('school')}
                  className="text-left hover:text-teal-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded transition-colors"
                >
                  School Administration &amp; VR Fleet
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setRoute('admin')}
                  className="text-left hover:text-teal-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded transition-colors"
                >
                  Platform Administration &amp; Approvals
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setRoute('immersive')}
                  className="text-left hover:text-teal-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded transition-colors"
                >
                  WebXR & AR Specimen Preview
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setRoute('offline')}
                  className="text-left hover:text-teal-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded transition-colors"
                >
                  Offline-First Architecture
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setRoute('trust')}
                  className="text-left font-semibold text-teal-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded transition-colors"
                >
                  {translate(locale, 'footerPrivacyLink')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setRoute('status')}
                  className="text-left hover:text-teal-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded transition-colors"
                >
                  System status
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Credits, Curriculum & Data Minimization Disclaimer */}
        <div className="pt-6 space-y-2 text-xs text-slate-500">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              © 2026 HezaLab Africa. Built for equitable STEM practical learning across Rwanda and Sub-Saharan Africa.
            </div>
            <div>
              Rwanda Basic Education Board (REB) Competence-Based Curriculum aligned.
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 border-t border-slate-800/80 pt-3">
            <span>
              Safety &amp; Privacy: Virtual simulations supplement physical laboratory PPE &amp; teacher supervision. Zero ad trackers; optional telemetry disabled by default.
            </span>
            <button
              type="button"
              onClick={() => setRoute('trust')}
              className="text-teal-400 hover:underline font-semibold"
            >
              {translate(locale, 'navTrust')}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

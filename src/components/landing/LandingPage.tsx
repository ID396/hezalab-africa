/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useApp } from '../../context/AppContext';
import { translate } from '../../i18n/translations';
import heroImage from '../../assets/images/hero_lab_simulation.webp';
import physicsImage from '../../assets/images/lab_physics_workspace.webp';
import chemistryImage from '../../assets/images/lab_chemistry_workspace.webp';
import biologyImage from '../../assets/images/lab_biology_microscope.webp';
import {
  FlaskConical,
  Atom,
  Dna,
  Play,
  ArrowRight,
  Users,
  GraduationCap,
  Building2,
  ShieldCheck,
  Sparkles
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  const { setRoute, setRequestedRole, openSubjectLab, isAuthenticated, role, isPlatformAdmin, locale, accessibility } = useApp();

  const openRoleDashboard = (target: 'student' | 'teacher' | 'school' | 'admin') => {
    if (target === 'admin') {
      setRoute('admin');
      return;
    }
    if (isAuthenticated && (role === target || (target === 'teacher' && role === 'school'))) {
      setRoute(target);
      return;
    }
    setRequestedRole(target);
    setRoute('auth');
  };

  return (
    <div className="space-y-24 pb-20">
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden pt-8 pb-16 lg:pt-16 lg:pb-24 bg-gradient-to-b from-white via-slate-50 to-white dark:from-slate-900 dark:via-slate-950 dark:to-slate-900 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Column: Headlines & CTAs (6 cols) */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{translate(locale, 'heroBadge')}</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-950 dark:text-white leading-[1.1]">
                {translate(locale, 'heroTitlePrefix')} <span className="text-teal-600 dark:text-teal-400">{translate(locale, 'heroTitleHighlight')}</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                {translate(locale, 'heroSubtitle')}
              </p>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  onClick={() => setRoute('lab')}
                  className="px-6 py-3.5 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-sm font-semibold flex items-center gap-2 transition-all shadow-lg hover:shadow-teal-500/25"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>{translate(locale, 'exploreLab')}</span>
                </button>

                <button
                  onClick={() => {
                    const el = document.getElementById('the-problem');
                    el?.scrollIntoView({ behavior: accessibility.reducedMotion ? 'auto' : 'smooth' });
                  }}
                  className="px-6 py-3.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-sm font-semibold transition-colors"
                >
                  {translate(locale, 'discoverHezaLab')}
                </button>
              </div>

              {/* Role Explorer Quick Switcher */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="text-xs text-slate-500 font-medium">Open role dashboard:</div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => openRoleDashboard('student')}
                    className="px-3 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-teal-100 transition-colors whitespace-nowrap"
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>Student</span>
                  </button>
                  <button
                    onClick={() => openRoleDashboard('teacher')}
                    className="px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-indigo-100 transition-colors whitespace-nowrap"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Teacher</span>
                  </button>
                  <button
                    onClick={() => openRoleDashboard('school')}
                    className="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-amber-100 transition-colors whitespace-nowrap"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>School Admin</span>
                  </button>
                  <button
                    onClick={() => openRoleDashboard('admin')}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-rose-700 dark:text-rose-400" />
                    <span>{isPlatformAdmin ? 'Admin Console' : 'Platform Admin'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Hero Visual (6 cols) */}
            <div className="lg:col-span-6 relative">
              <div className="relative rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 group">
                {!accessibility.lowBandwidth ? (
                  <img
                    src={heroImage}
                    loading="eager"
                    decoding="async"
                    alt="Students in Kigali conducting virtual reality science experiment with HezaLab Africa"
                    className="w-full h-[420px] object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                ) : (
                  <div
                    role="img"
                    aria-label="Low-bandwidth placeholder for Kigali secondary school virtual science laboratory bench"
                    className="w-full h-[420px] bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 flex items-center justify-center p-8 text-center"
                  >
                    <div className="space-y-2 text-slate-200">
                      <FlaskConical className="w-12 h-12 mx-auto text-teal-400" aria-hidden="true" />
                      <p className="text-sm font-semibold">Low-Bandwidth Mode Active</p>
                      <p className="text-xs text-slate-400 max-w-xs">
                        Large photographic assets skipped to preserve mobile data. All interactive simulations remain ready.
                      </p>
                    </div>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent flex items-end p-6">
                  <div className="text-white space-y-1">
                    <span className="text-[11px] font-semibold text-teal-400 uppercase tracking-wider block">
                      Rwanda Pilot Initiative
                    </span>
                    <h3 className="text-base font-bold">
                      Digital Transformation of Secondary STEM
                    </h3>
                    <p className="text-xs text-slate-300">
                      Physics, chemistry, and biology practical investigations rendered with zero consumable cost.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. The Problem Section */}
      <section id="the-problem" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wider">
            The challenge
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white">
            Practical science needs room to explore
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Access to laboratory equipment, consumables, and safe practice time can vary between schools. HezaLab provides browser-based simulations students can repeat and discuss.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12">
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Repeatable practice
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Explore physics, chemistry, and biology investigations at your own pace.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Learn by investigating
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Adjust experiment variables, observe outcomes, record notes, and check understanding with quizzes.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Designed for access
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Start with a modern browser; cached app assets can be available offline after an online visit.
            </p>
          </div>
        </div>
      </section>

      {/* 3. The Solution & How It Works */}
      <section className="bg-slate-900 text-white py-20 border-y border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <span className="text-xs font-semibold text-teal-400 uppercase tracking-wider">
              The HezaLab Africa Solution
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Transforming Any Device into a World-Class Science Laboratory
            </h2>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              No specialized VR hardware strictly required. Students can explore interactive 3D simulations directly in standard web browsers on low-cost school laptops, tablets, or mobile phones.
            </p>
          </div>

          {/* 3 Stages Workflow */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-6 rounded-2xl bg-slate-850 border border-slate-800 space-y-4 relative">
              <span className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/30 text-teal-400 font-mono font-bold flex items-center justify-center text-sm">
                01
              </span>
              <h3 className="text-lg font-bold text-white">Choose a Science Investigation</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Browse our curriculum-aligned catalog across Physics, Chemistry, and Biology mapped to the secondary school syllabus.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-850 border border-slate-800 space-y-4 relative">
              <span className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/30 text-teal-400 font-mono font-bold flex items-center justify-center text-sm">
                02
              </span>
              <h3 className="text-lg font-bold text-white">Explore & Perform Interactively</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Connect circuit components, adjust voltage, control titration burette valves, observe chemical reactions, and focus virtual microscopes in real time.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-850 border border-slate-800 space-y-4 relative">
              <span className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/30 text-teal-400 font-mono font-bold flex items-center justify-center text-sm">
                03
              </span>
              <h3 className="text-lg font-bold text-white">Learn, Measure & Evaluate Results</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Record findings in student observation logs, take practical assessment quizzes, and receive instant scientific feedback with XP rewards.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Explore the Laboratories Previews */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <span className="text-xs font-semibold text-teal-600 dark:text-teal-400 uppercase tracking-wider">
            Virtual Laboratory Wings
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white">
            Immersive 3D Environments for Every Subject
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Dedicated laboratory benches equipped with realistic scientific apparatus and interactive simulations.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Physics Lab Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow group flex flex-col justify-between">
            <div>
              <div className="relative h-48 overflow-hidden">
                {!accessibility.lowBandwidth ? (
                  <img
                    src={physicsImage}
                    loading="lazy"
                    decoding="async"
                    alt="Physics laboratory with multimeters and circuits"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center" aria-hidden="true">
                    <Atom className="w-12 h-12 text-teal-400" />
                  </div>
                )}
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-slate-950/80 backdrop-blur-sm text-teal-400 text-xs font-semibold flex items-center gap-1.5">
                  <Atom className="w-3.5 h-3.5" />
                  <span>Physics Wing</span>
                </div>
              </div>
              <div className="p-6 space-y-3">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Circuit Dynamics & Mechanics
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Interactive Ohm&apos;s Law electrical circuits, resistor color codes, and projectile kinematics simulations under Earth, Moon, and Mars gravity.
                </p>
              </div>
            </div>
            <div className="p-6 pt-0">
              <button
                onClick={() => openSubjectLab('physics')}
                className="w-full py-2.5 px-4 bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Enter Physics Lab</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Chemistry Lab Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow group flex flex-col justify-between">
            <div>
              <div className="relative h-48 overflow-hidden">
                {!accessibility.lowBandwidth ? (
                  <img
                    src={chemistryImage}
                    loading="lazy"
                    decoding="async"
                    alt="Chemistry laboratory titration setup"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center" aria-hidden="true">
                    <FlaskConical className="w-12 h-12 text-indigo-400" />
                  </div>
                )}
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-slate-950/80 backdrop-blur-sm text-indigo-400 text-xs font-semibold flex items-center gap-1.5">
                  <FlaskConical className="w-3.5 h-3.5" />
                  <span>Chemistry Wing</span>
                </div>
              </div>
              <div className="p-6 space-y-3">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Volumetric Titration & Reactions
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Precision burette stopcock control, dynamic pH titration curves with phenolphthalein color transition, and displacement precipitation tests.
                </p>
              </div>
            </div>
            <div className="p-6 pt-0">
              <button
                onClick={() => openSubjectLab('chemistry')}
                className="w-full py-2.5 px-4 bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Enter Chemistry Lab</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Biology Lab Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow group flex flex-col justify-between">
            <div>
              <div className="relative h-48 overflow-hidden">
                {!accessibility.lowBandwidth ? (
                  <img
                    src={biologyImage}
                    loading="lazy"
                    decoding="async"
                    alt="Biology laboratory microscope"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center" aria-hidden="true">
                    <Dna className="w-12 h-12 text-emerald-400" />
                  </div>
                )}
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-slate-950/80 backdrop-blur-sm text-emerald-400 text-xs font-semibold flex items-center gap-1.5">
                  <Dna className="w-3.5 h-3.5" />
                  <span>Biology Wing</span>
                </div>
              </div>
              <div className="p-6 space-y-3">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  3D Cytology & Virtual Microscopy
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  High-magnification compound optical microscope with focal blur, and interactive 3D WebGL plant cell organelle dissection.
                </p>
              </div>
            </div>
            <div className="p-6 pt-0">
              <button
                onClick={() => openSubjectLab('biology')}
                className="w-full py-2.5 px-4 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Enter Biology Lab</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Projected Impact & Institutional Targets */}
      <section className="bg-slate-100 dark:bg-slate-900/60 py-16 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-xs font-semibold text-teal-600 dark:text-teal-400 uppercase tracking-wider">
              Educational Impact Targets
            </span>
            <h2 className="text-3xl font-extrabold text-slate-950 dark:text-white">
              Sustainable Scalability for African Schools
            </h2>
            <p className="text-xs text-slate-500">
              Projected outcomes and operational efficiencies for participating institutions.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-center space-y-2">
              <div className="text-3xl font-bold font-mono text-teal-600 dark:text-teal-400">85%</div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">Infrastructure Cost Reduction Target</h4>
              <p className="text-[11px] text-slate-500">Compared to building and supplying dedicated physical wet laboratories.</p>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-center space-y-2">
              <div className="text-3xl font-bold font-mono text-emerald-600 dark:text-emerald-400">100%</div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">Safety & Zero Chemical Hazards</h4>
              <p className="text-[11px] text-slate-500">Zero acid splashes, toxic gas fumes, or broken glassware injuries.</p>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-center space-y-2">
              <div className="text-3xl font-bold font-mono text-indigo-600 dark:text-indigo-400">3x</div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">Experiment Frequency</h4>
              <p className="text-[11px] text-slate-500">Students can repeat trials freely without consumable reorder limitations.</p>
            </div>

            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-center space-y-2">
              <div className="text-3xl font-bold font-mono text-amber-600 dark:text-amber-400">100%</div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">Offline Readiness</h4>
              <p className="text-[11px] text-slate-500">Fully cached simulation engines designed for low-connectivity environments.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 5b. Role-Separated Dashboards */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
            Four connected workspaces
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
            One backend, four distinct dashboards
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Each account opens a dedicated workspace protected by role permissions and synced to Supabase.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden">
          <div className="p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">Student</p>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Learning Studio</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Track XP, study streaks, subject mastery, active assignments, teacher remarks, and offline sync queue.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openRoleDashboard('student')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400 self-start"
            >
              <span>Open student dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">Teacher</p>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Faculty Console</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Manage classrooms, invite codes, lab assignments, student grading, CSV exports, and Heza AI creation.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openRoleDashboard('teacher')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:underline dark:text-indigo-400 self-start"
            >
              <span>Open teacher dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">School admin</p>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Operations Portal</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Oversee school-wide classrooms, practical results, staff/student directory, and VR equipment inventory.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openRoleDashboard('school')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:underline dark:text-amber-400 self-start"
            >
              <span>Open school dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-rose-700 dark:text-rose-400">Platform admin</p>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Governance Console</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Review teacher and school administrator access applications, approve or decline roles, and inspect audit logs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openRoleDashboard('admin')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:underline dark:text-rose-400 self-start"
            >
              <span>Open admin console</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* 6. Call to Action */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-r from-teal-900 via-slate-900 to-indigo-950 rounded-3xl p-8 sm:p-14 text-white text-center border border-teal-800/40 shadow-xl space-y-6">
          <div className="max-w-2xl mx-auto space-y-3">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Join the Future of African STEM Education
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Experience the platform right now from any perspective, or connect with our education deployment team in Kigali.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <button
              onClick={() => setRoute('lab')}
              className="px-6 py-3.5 bg-teal-500 hover:bg-teal-400 text-slate-950 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Launch Virtual Lab Now</span>
            </button>
            <button
              onClick={() => { setRequestedRole('teacher'); setRoute('auth'); }}
              className="px-6 py-3.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-sm font-semibold transition-colors"
            >
              Explore Teacher Tools
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { lazy, Suspense, useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { useApp } from '../../context/AppContext';
import { Subject } from '../../types';
import {
  Atom,
  FlaskConical,
  Dna,
  CheckCircle2,
  BookOpen,
  Wrench,
  FileText,
  Play,
  HelpCircle,
  Award,
  Sparkles,
  ArrowRight,
  Maximize2,
  Minimize2,
  Boxes,
  Download,
  ShieldAlert,
  AlertTriangle
} from 'lucide-react';
import { downloadGeneratedLabFile } from '../../utils/generatedLabFile';
import { PASS_SCORE_PCT, earnsXp, getQuizOutcome } from '../../utils/quizOutcome';

const OhmsLawSim = lazy(() => import('../experiments/physics/OhmsLawSim').then(module => ({ default: module.OhmsLawSim })));
const ProjectileMotionSim = lazy(() => import('../experiments/physics/ProjectileMotionSim').then(module => ({ default: module.ProjectileMotionSim })));
const SnellsLawSim = lazy(() => import('../experiments/physics/SnellsLawSim').then(module => ({ default: module.SnellsLawSim })));
const TitrationSim = lazy(() => import('../experiments/chemistry/TitrationSim').then(module => ({ default: module.TitrationSim })));
const ReactionsSim = lazy(() => import('../experiments/chemistry/ReactionsSim').then(module => ({ default: module.ReactionsSim })));
const ElectrolysisSim = lazy(() => import('../experiments/chemistry/ElectrolysisSim').then(module => ({ default: module.ElectrolysisSim })));
const MicroscopeSim = lazy(() => import('../experiments/biology/MicroscopeSim').then(module => ({ default: module.MicroscopeSim })));
const PlantCell3D = lazy(() => import('../experiments/biology/PlantCell3D').then(module => ({ default: module.PlantCell3D })));
const PhotosynthesisSim = lazy(() => import('../experiments/biology/PhotosynthesisSim').then(module => ({ default: module.PhotosynthesisSim })));
const DiyLabSandbox = lazy(() => import('./DiyLabSandbox').then(module => ({ default: module.DiyLabSandbox })));
const GeneratedSimulationView = lazy(() => import('./GeneratedSimulationView').then(module => ({ default: module.GeneratedSimulationView })));

type LabTab = 'experiment' | 'objectives' | 'equipment' | 'instructions' | 'observations' | 'quiz' | 'results';

interface GuidedWorksheetState {
  step: 1 | 2 | 3 | 4;
  independentVar: string;
  dependentVar: string;
  controlledVars: string;
  hypothesis: string;
  measurements: string;
  uncertaintyNotes: string;
  errorSources: string;
  conclusion: string;
}

const EMPTY_WORKSHEET: GuidedWorksheetState = {
  step: 1,
  independentVar: '',
  dependentVar: '',
  controlledVars: '',
  hypothesis: '',
  measurements: '',
  uncertaintyNotes: '',
  errorSources: '',
  conclusion: ''
};

function formatWorksheetSummary(ws: GuidedWorksheetState): string {
  const parts: string[] = [];
  if (ws.hypothesis || ws.independentVar || ws.dependentVar || ws.controlledVars) {
    parts.push(
      `[Variables & Hypothesis] IV: ${ws.independentVar || '-'} | DV: ${ws.dependentVar || '-'} | Controls: ${ws.controlledVars || '-'}\nHypothesis: ${ws.hypothesis || '-'}`
    );
  }
  if (ws.measurements || ws.uncertaintyNotes) {
    parts.push(
      `[Measurements & Uncertainty] Data: ${ws.measurements || '-'}\nUncertainty: ${ws.uncertaintyNotes || '-'}`
    );
  }
  if (ws.errorSources) {
    parts.push(`[Error & Reproducibility] ${ws.errorSources}`);
  }
  if (ws.conclusion) {
    parts.push(`[Conclusion (CER)] ${ws.conclusion}`);
  }
  return parts.join('\n\n');
}

function loadSavedWorksheet(experimentId: string): GuidedWorksheetState {
  try {
    const raw = localStorage.getItem(`hezalab_worksheet_${experimentId}`);
    if (!raw) return EMPTY_WORKSHEET;
    const parsed = JSON.parse(raw) as Partial<GuidedWorksheetState>;
    const stepNum = parsed.step === 2 || parsed.step === 3 || parsed.step === 4 ? parsed.step : 1;
    return { ...EMPTY_WORKSHEET, ...parsed, step: stepNum };
  } catch {
    return EMPTY_WORKSHEET;
  }
}

const LabSimulatorFallback = () => (
  <div className="h-[600px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 flex items-center justify-center" role="status" aria-live="polite">
    <div className="text-center text-slate-600 dark:text-slate-300 space-y-3">
      <div className="w-8 h-8 mx-auto rounded-full border-2 border-slate-300 dark:border-slate-600 border-t-teal-600 animate-spin" />
      <p className="text-xs font-medium">Opening virtual workbench...</p>
    </div>
  </div>
);

export const LabView: React.FC = () => {
  const {
    selectedSubject,
    setSelectedSubject,
    selectedExperimentId,
    experiments,
    generatedLabs,
    offlinePackages,
    togglePackageDownload,
    completeExperiment,
    startExperiment,
    setRoute,
    isAuthenticated,
    isOfflineSimulated,
    studentProfile,
    studentProgress,
    accessibility,
    showToast
  } = useApp();

  const studioRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<LabTab>('experiment');
  const [worksheet, setWorksheet] = useState<GuidedWorksheetState>(EMPTY_WORKSHEET);
  const [observationNotes, setObservationNotes] = useState<string>('');
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);
  const [quizScore, setQuizScore] = useState<number>(0);
  const [xpAwardedThisRun, setXpAwardedThisRun] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [sandboxMode, setSandboxMode] = useState<boolean>(false);
  const sessionStartRef = useRef<number>(Date.now());
  const [lastSessionSeconds, setLastSessionSeconds] = useState<number>(0);
  const [lastMisconceptions, setLastMisconceptions] = useState<string[]>([]);

  const currentExp = experiments.find(e => e.id === selectedExperimentId) || experiments[0];
  const activeAiLab = generatedLabs.find(lab => lab.id === currentExp.id);
  const generatedIds = new Set(generatedLabs.map(lab => lab.id));
  const coreSubjectExperiments = experiments.filter(
    e => e.subject === selectedSubject && !generatedIds.has(e.id)
  );
  const subjectExperiments = experiments.filter(e => e.subject === selectedSubject);
  const currentSubjectPack = offlinePackages.find(pkg => pkg.subject === currentExp.subject);
  const isCurrentOfflineReady = Boolean(activeAiLab) || Boolean(currentSubjectPack?.isDownloaded);

  useEffect(() => {
    if (currentExp && currentExp.subject !== selectedSubject) {
      setSelectedSubject(currentExp.subject);
    }
  }, [currentExp, selectedSubject, setSelectedSubject]);

  useEffect(() => {
    const saved = loadSavedWorksheet(selectedExperimentId);
    setWorksheet(saved);
    setObservationNotes(formatWorksheetSummary(saved));
    setSelectedAnswers({});
    setQuizSubmitted(false);
    setActiveTab('experiment');
    sessionStartRef.current = Date.now();
    setLastSessionSeconds(0);
    setLastMisconceptions([]);
  }, [selectedExperimentId]);

  const updateWorksheet = (patch: Partial<GuidedWorksheetState>) => {
    setWorksheet(prev => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(`hezalab_worksheet_${currentExp.id}`, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues.
      }
      setObservationNotes(formatWorksheetSummary(next));
      return next;
    });
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && studioRef.current) {
        await studioRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be blocked inside embedded frames.
    }
  };

  const handleSelectSubject = (subj: Subject) => {
    setSandboxMode(false);
    setSelectedSubject(subj);
    const firstInSubj = experiments.find(e => e.subject === subj);
    if (firstInSubj) startExperiment(firstInSubj.id);
  };

  const handleSelectExperiment = (expId: string) => {
    setSandboxMode(false);
    startExperiment(expId);
  };

  const handleAnswerSelect = (qId: string, optIndex: number) => {
    if (quizSubmitted) return;
    setSelectedAnswers(prev => ({ ...prev, [qId]: optIndex }));
  };

  const handleSubmitQuiz = () => {
    if (!currentExp.questions || currentExp.questions.length === 0) return;

    let correctCount = 0;
    const detectedMisconceptions: string[] = [];
    currentExp.questions.forEach((q, idx) => {
      if (selectedAnswers[q.id] === q.correctIndex) {
        correctCount++;
      } else {
        const mapped = currentExp.commonMisconceptions[idx]?.misconception;
        detectedMisconceptions.push(mapped || `Concept check ${idx + 1}: ${q.question.slice(0, 80)}`);
      }
    });

    const elapsedSec = Math.max(10, Math.min(14400, Math.round((Date.now() - sessionStartRef.current) / 1000)));
    setLastSessionSeconds(elapsedSec);
    setLastMisconceptions(detectedMisconceptions);

    const scorePct = Math.round((correctCount / currentExp.questions.length) * 100);
    setQuizScore(scorePct);
    const priorAttempts = studentProgress.filter(
      record => record.studentId === studentProfile.id && record.experimentId === currentExp.id
    );
    setXpAwardedThisRun(
      isAuthenticated && !isOfflineSimulated && earnsXp(scorePct, priorAttempts) ? currentExp.xpReward : 0
    );
    setQuizSubmitted(true);
    setActiveTab('results');

    if (getQuizOutcome(scorePct).passed && !accessibility.reducedMotion) {
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
    }

    completeExperiment(
      currentExp.id,
      scorePct,
      observationNotes || 'Standard procedural observations recorded during experiment session.',
      {
        timeOnTaskSeconds: elapsedSec,
        misconceptionsDetected: detectedMisconceptions
      }
    );
  };

  const handleRetryQuiz = () => {
    setSelectedAnswers({});
    setQuizSubmitted(false);
    setActiveTab('quiz');
    sessionStartRef.current = Date.now();
  };

  const renderExperimentSimulator = () => {
    switch (currentExp.id) {
      case 'physics-ohms-law':
        return <Suspense fallback={<LabSimulatorFallback />}><OhmsLawSim /></Suspense>;
      case 'physics-projectile':
        return <Suspense fallback={<LabSimulatorFallback />}><ProjectileMotionSim /></Suspense>;
      case 'physics-optics-snell':
        return <Suspense fallback={<LabSimulatorFallback />}><SnellsLawSim /></Suspense>;
      case 'chemistry-titration':
        return <Suspense fallback={<LabSimulatorFallback />}><TitrationSim /></Suspense>;
      case 'chemistry-reactions':
        return <Suspense fallback={<LabSimulatorFallback />}><ReactionsSim /></Suspense>;
      case 'chemistry-electrolysis':
        return <Suspense fallback={<LabSimulatorFallback />}><ElectrolysisSim /></Suspense>;
      case 'biology-microscope':
        return <Suspense fallback={<LabSimulatorFallback />}><MicroscopeSim /></Suspense>;
      case 'biology-plant-cell':
        return <Suspense fallback={<LabSimulatorFallback />}><PlantCell3D /></Suspense>;
      case 'biology-photosynthesis':
        return <Suspense fallback={<LabSimulatorFallback />}><PhotosynthesisSim /></Suspense>;
      default: {
        const aiLab = generatedLabs.find(lab => lab.id === currentExp.id);
        if (aiLab) {
          return (
            <Suspense fallback={<LabSimulatorFallback />}>
              <GeneratedSimulationView lab={aiLab} />
            </Suspense>
          );
        }
        return (
          <div className="p-12 text-center bg-slate-900 text-white rounded-xl border border-slate-800 space-y-4">
            <FlaskConical className="w-12 h-12 text-teal-400 mx-auto" />
            <h3 className="text-lg font-bold">Simulation Unavailable</h3>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              Select an investigation from the studio toolbar above to start your practical session.
            </p>
          </div>
        );
      }
    }
  };

  const isCompleted = studentProfile.completedExperimentIds.includes(currentExp.id);
  const quizOutcome = getQuizOutcome(quizScore);

  const workflowTabs: { id: LabTab; label: string; icon: React.ReactNode }[] = [
    { id: 'experiment', label: 'Workbench', icon: <Play className="w-3.5 h-3.5" /> },
    { id: 'objectives', label: 'Objectives', icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: 'equipment', label: 'Apparatus', icon: <Wrench className="w-3.5 h-3.5" /> },
    { id: 'instructions', label: 'Procedure', icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'observations', label: 'Notebook', icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'quiz', label: 'Quiz', icon: <HelpCircle className="w-3.5 h-3.5" /> },
    ...(quizSubmitted ? [{ id: 'results' as LabTab, label: 'Results', icon: <Award className="w-3.5 h-3.5" /> }] : [])
  ];

  return (
    <div ref={studioRef} className="min-h-[calc(100vh-4rem)] bg-slate-100 dark:bg-slate-950 flex flex-col transition-colors">
      {/* Slim NOBOOK-Style Studio Top Toolbar */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 sm:px-4 py-2">
        <div className="max-w-[1680px] mx-auto flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Subject Switcher + Active Experiment Picker */}
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shrink-0">
              {(
                [
                  { id: 'physics', label: 'Physics', Icon: Atom },
                  { id: 'chemistry', label: 'Chemistry', Icon: FlaskConical },
                  { id: 'biology', label: 'Biology', Icon: Dna }
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectSubject(id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    !sandboxMode && selectedSubject === id
                      ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setSandboxMode(true);
                  setActiveTab('experiment');
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  sandboxMode
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Boxes className="w-3.5 h-3.5" />
                <span>DIY Sandbox</span>
              </button>
              <button
                type="button"
                onClick={() => setRoute('ai-studio')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Heza AI{generatedLabs.length > 0 ? ` (${generatedLabs.length})` : ''}</span>
              </button>
            </div>

            {!sandboxMode && (
              <>
                <label className="sr-only" htmlFor="lab-experiment-select">Select investigation</label>
                <select
                  id="lab-experiment-select"
                  value={selectedExperimentId}
                  onChange={e => handleSelectExperiment(e.target.value)}
                  className="max-w-[260px] sm:max-w-xs truncate rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <optgroup label={`Validated ${selectedSubject.charAt(0).toUpperCase() + selectedSubject.slice(1)} Labs`}>
                    {coreSubjectExperiments.map(exp => (
                      <option key={exp.id} value={exp.id}>
                        {exp.curriculumCode} · {exp.title} ({exp.gradeLevel})
                      </option>
                    ))}
                  </optgroup>
                  {generatedLabs.length > 0 && (
                    <optgroup label="AI-Generated Drafts (Verify Before Grading)">
                      {generatedLabs.map(lab => (
                        <option key={lab.id} value={lab.id}>
                          AI Draft: {lab.title} ({lab.subject})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>

                <span
                  className={`hidden xl:inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                    activeAiLab
                      ? activeAiLab.reviewStatus === 'teacher-reviewed'
                        ? 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200'
                        : 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
                      : 'bg-teal-50 text-teal-800 dark:bg-teal-950/50 dark:text-teal-200'
                  }`}
                >
                  {activeAiLab
                    ? activeAiLab.reviewStatus === 'teacher-reviewed'
                      ? 'AI Draft · Teacher Reviewed'
                      : 'AI Draft · Unreviewed'
                    : `Validated · ${currentExp.curriculumCode}`}
                  {isCompleted ? ' · Completed' : ''}
                </span>
              </>
            )}
          </div>

          {/* Right: Compact Workflow Switcher + Fullscreen */}
          <div className="flex items-center gap-1 overflow-x-auto max-w-full">
            {!sandboxMode && workflowTabs.map(tab => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.id === 'quiz' && isCompleted && (
                    <span className="text-[10px] font-bold">✓</span>
                  )}
                </button>
              );
            })}

            {!sandboxMode && (
              <button
                type="button"
                onClick={() => {
                  if (activeAiLab) {
                    downloadGeneratedLabFile(activeAiLab);
                    showToast(`Downloaded "${activeAiLab.title}" for offline use.`, 'success');
                  } else if (currentSubjectPack) {
                    togglePackageDownload(currentSubjectPack.id);
                  }
                }}
                title={
                  activeAiLab
                    ? 'Download Heza AI lab (.json) for offline backup'
                    : isCurrentOfflineReady
                      ? `${currentExp.subject} pack cached offline`
                      : `Download ${currentExp.subject} pack for offline use`
                }
                aria-label={activeAiLab ? 'Download AI lab offline' : 'Toggle offline pack download'}
                className={`ml-1 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                  activeAiLab
                    ? 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    : isCurrentOfflineReady
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {isCurrentOfflineReady && !activeAiLab ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span className="hidden md:inline">
                  {activeAiLab ? 'Save JSON' : isCurrentOfflineReady ? 'Offline ready' : 'Save offline'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="ml-1 p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen workbench'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Studio Body */}
      <div className={`flex-1 w-full max-w-[1680px] mx-auto ${sandboxMode || activeTab === 'experiment' ? 'p-0 lg:p-3' : 'px-4 sm:px-6 lg:px-8 py-6 max-w-4xl'}`}>
        {sandboxMode ? (
          <Suspense fallback={<LabSimulatorFallback />}><DiyLabSandbox /></Suspense>
        ) : (
          <>
            {activeTab === 'experiment' && renderExperimentSimulator()}

        {activeTab === 'objectives' && (
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="font-mono text-[11px] font-semibold rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                  {currentExp.curriculumCode}
                </span>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {currentExp.gradeLevel}
                </span>
                {currentExp.simulationType === 'deterministic' ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 dark:bg-teal-950/40 px-2 py-0.5 text-[11px] font-semibold text-teal-800 dark:text-teal-200">
                    <CheckCircle2 className="w-3 h-3" />
                    Educator-Reviewed Deterministic Lab
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="w-3 h-3" />
                    {currentExp.reviewStatus === 'teacher-reviewed' ? 'AI Draft · Teacher Reviewed' : 'AI Draft · Educator Review Required'}
                  </span>
                )}
              </div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">{currentExp.title} — Learning Objectives</h1>
              {currentExp.simulationType === 'deterministic' ? (
                <p className="mt-1 text-xs text-slate-500">
                  Aligned with Rwanda Basic Education Board (REB) Secondary Science standards · {currentExp.curriculumRef}
                  {currentExp.reviewedBy ? ` · Reviewed by ${currentExp.reviewedBy}` : ''}
                </p>
              ) : (
                <div className="mt-2 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200">
                  <strong>AI-Generated Content Notice:</strong> Suggested curriculum reference ({currentExp.curriculumRef}), objectives, formulas, and quiz answers are generated by AI and should not be treated as authoritative without educator verification.
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {currentExp.learningObjectives.map((obj, i) => (
                <div
                  key={i}
                  className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 flex items-start gap-3"
                >
                  <span className="w-6 h-6 rounded-full bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{obj}</p>
                </div>
              ))}
            </div>

            {currentExp.commonMisconceptions.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Common Misconceptions &amp; Scientific Corrections
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {currentExp.commonMisconceptions.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/40 p-3.5 text-xs space-y-1.5"
                    >
                      <div className="text-rose-700 dark:text-rose-300 font-semibold">
                        Misconception: {item.misconception}
                      </div>
                      <div className="text-emerald-800 dark:text-emerald-300 leading-relaxed">
                        <strong>Correction:</strong> {item.correction}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button onClick={() => setActiveTab('experiment')} className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                Back to Workbench
              </button>
              <button
                onClick={() => setActiveTab('equipment')}
                className="px-4 py-2 bg-teal-600 text-white text-xs font-semibold rounded-lg hover:bg-teal-500 flex items-center gap-1.5"
              >
                <span>Review Apparatus</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'equipment' && (
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Required Scientific Apparatus</h2>
              <p className="mt-1 text-xs text-slate-500">Virtual apparatus simulated with zero material cost and zero chemical hazard.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {currentExp.equipmentList.map((eq, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 flex items-center gap-3 text-xs text-slate-800 dark:text-slate-200"
                >
                  <Wrench className="w-4 h-4 text-teal-600 shrink-0" />
                  <span className="font-medium">{eq}</span>
                </div>
              ))}
            </div>

            {currentExp.safetyNotes.length > 0 && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/25 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>Laboratory Safety &amp; Bench Precautions</span>
                </div>
                <ul className="space-y-1.5 text-xs text-amber-900/90 dark:text-amber-100/90 list-disc pl-5">
                  {currentExp.safetyNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between">
              <button onClick={() => setActiveTab('objectives')} className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                Back to Objectives
              </button>
              <button
                onClick={() => setActiveTab('instructions')}
                className="px-4 py-2 bg-teal-600 text-white text-xs font-semibold rounded-lg hover:bg-teal-500 flex items-center gap-1.5"
              >
                <span>Read Procedure</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'instructions' && (
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Laboratory Procedure Steps</h2>
              <p className="mt-1 text-xs text-slate-500">Follow these instructions carefully inside the virtual workbench.</p>
            </div>

            <div className="space-y-3">
              {currentExp.instructions.map((step, i) => (
                <div
                  key={i}
                  className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 flex items-start gap-3 text-sm text-slate-800 dark:text-slate-200"
                >
                  <span className="w-6 h-6 rounded-md bg-teal-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <div className="leading-relaxed">{step}</div>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between">
              <button onClick={() => setActiveTab('equipment')} className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                Back to Apparatus
              </button>
              <button
                onClick={() => setActiveTab('experiment')}
                className="px-4 py-2 bg-teal-600 text-white text-xs font-semibold rounded-lg hover:bg-teal-500 flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Open Workbench</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'observations' && (
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Multi-Step Scientific Worksheet</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Complete all four inquiry stages before submitting your practical quiz. Drafts auto-save per module.
                </p>
              </div>
              <button
                type="button"
                onClick={() => updateWorksheet(EMPTY_WORKSHEET)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Reset Worksheet
              </button>
            </div>

            {/* 4-Step Progress Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {([
                { num: 1, title: '1. Variables & Hypothesis', ready: Boolean(worksheet.hypothesis.trim() || worksheet.independentVar.trim()) },
                { num: 2, title: '2. Measurements & Units', ready: Boolean(worksheet.measurements.trim() || worksheet.uncertaintyNotes.trim()) },
                { num: 3, title: '3. Error & Repeatability', ready: Boolean(worksheet.errorSources.trim()) },
                { num: 4, title: '4. CER Conclusion', ready: Boolean(worksheet.conclusion.trim()) }
              ] as const).map(s => (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => updateWorksheet({ step: s.num })}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    worksheet.step === s.num
                      ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-500 text-teal-900 dark:text-teal-200'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-semibold">
                    <span>{s.title}</span>
                    {s.ready && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                  </div>
                </button>
              ))}
            </div>

            {worksheet.step === 1 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Independent Variable (Changed)</span>
                    <input
                      type="text"
                      value={worksheet.independentVar}
                      onChange={e => updateWorksheet({ independentVar: e.target.value })}
                      placeholder="e.g., Supply Voltage (V)"
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Dependent Variable (Measured)</span>
                    <input
                      type="text"
                      value={worksheet.dependentVar}
                      onChange={e => updateWorksheet({ dependentVar: e.target.value })}
                      placeholder="e.g., Circuit Current (A)"
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Controlled Constants (Isolated)</span>
                    <input
                      type="text"
                      value={worksheet.controlledVars}
                      onChange={e => updateWorksheet({ controlledVars: e.target.value })}
                      placeholder="e.g., Load Resistance = 100 Ω"
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100"
                    />
                  </label>
                </div>
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Testable Hypothesis (If... then... because...)</span>
                  <textarea
                    value={worksheet.hypothesis}
                    onChange={e => updateWorksheet({ hypothesis: e.target.value })}
                    placeholder="If I double the independent variable while holding constants fixed, then the dependent variable will..."
                    rows={3}
                    className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100"
                  />
                </label>
              </div>
            )}

            {worksheet.step === 2 && (
              <div className="space-y-4">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Recorded Instrument Readings &amp; Units</span>
                  <textarea
                    value={worksheet.measurements}
                    onChange={e => updateWorksheet({ measurements: e.target.value })}
                    placeholder="Record at least 3 data points with SI/laboratory units (e.g., 6.00 V -> 0.060 A, 12.00 V -> 0.120 A...)"
                    rows={4}
                    className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100 font-mono"
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Instrument Precision &amp; Uncertainty Notes</span>
                  <textarea
                    value={worksheet.uncertaintyNotes}
                    onChange={e => updateWorksheet({ uncertaintyNotes: e.target.value })}
                    placeholder="Note meter tolerance (e.g., ±0.02 V, ±0.05 mL burette meniscus, ±0.5° protractor) and how close repeated trials stayed..."
                    rows={3}
                    className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100"
                  />
                </label>
              </div>
            )}

            {worksheet.step === 3 && (
              <div className="space-y-4">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Error Analysis, Edge Cases &amp; Reproducibility</span>
                  <textarea
                    value={worksheet.errorSources}
                    onChange={e => updateWorksheet({ errorSources: e.target.value })}
                    placeholder="Describe any safety limits/overloads observed (e.g., thermal heating, TIR critical angle, enzyme denaturation, over-titration) and how resets verified reproducibility..."
                    rows={5}
                    className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100"
                  />
                </label>
              </div>
            )}

            {worksheet.step === 4 && (
              <div className="space-y-4">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Claim, Evidence &amp; Reasoning (Conclusion)</span>
                  <textarea
                    value={worksheet.conclusion}
                    onChange={e => updateWorksheet({ conclusion: e.target.value })}
                    placeholder="State whether your evidence supports your hypothesis, citing calculated slopes, ratios, or equivalence values..."
                    rows={4}
                    className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100"
                  />
                </label>
                {observationNotes && (
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                    <div className="text-[11px] font-semibold text-slate-500">Compiled Lab Report Preview</div>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 dark:text-slate-200">{observationNotes}</pre>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <button onClick={() => setActiveTab('experiment')} className="px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Back to Workbench
                </button>
                {worksheet.step > 1 && (
                  <button
                    type="button"
                    onClick={() => updateWorksheet({ step: (worksheet.step - 1) as 1 | 2 | 3 | 4 })}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Previous Step
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {worksheet.step < 4 ? (
                  <button
                    type="button"
                    onClick={() => updateWorksheet({ step: (worksheet.step + 1) as 1 | 2 | 3 | 4 })}
                    className="px-4 py-2 bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 flex items-center gap-1.5"
                  >
                    <span>Next Step</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      showToast('Structured lab worksheet saved locally', 'success');
                      setActiveTab('quiz');
                    }}
                    className="px-4 py-2 bg-teal-600 text-white text-xs font-semibold rounded-lg hover:bg-teal-500 flex items-center gap-1.5"
                  >
                    <span>Save Report &amp; Take Quiz</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'quiz' && (
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 space-y-6">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Practical Assessment Quiz</h2>
                <span className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                  Reward: +{currentExp.xpReward} XP
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Verify your conceptual understanding of {currentExp.title}. Score {PASS_SCORE_PCT}% or more to pass and earn XP.
              </p>
            </div>

            <div className="space-y-4">
              {currentExp.questions.length === 0 && (
                <div className="p-6 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">
                  Interactive assessment questions for this module are not yet bundled. Complete one of the core laboratory modules to submit a graded practical.
                </div>
              )}
              {currentExp.questions.map((q, qIndex) => {
                const userChoice = selectedAnswers[q.id];
                return (
                  <div
                    key={q.id}
                    className="p-5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3"
                  >
                    <div className="font-semibold text-sm text-slate-900 dark:text-white flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs flex items-center justify-center shrink-0">
                        {qIndex + 1}
                      </span>
                      <span>{q.question}</span>
                    </div>

                    <div className="space-y-2 pt-1 pl-7">
                      {q.options.map((opt, optIndex) => {
                        const isSelected = userChoice === optIndex;
                        const isCorrect = q.correctIndex === optIndex;
                        let optionStyle = 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-750';
                        if (isSelected) {
                          optionStyle = 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-900 dark:text-teal-200 font-semibold';
                        }
                        if (quizSubmitted) {
                          if (isCorrect) {
                            optionStyle = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-bold';
                          } else if (isSelected && !isCorrect) {
                            optionStyle = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
                          }
                        }

                        return (
                          <button
                            key={optIndex}
                            onClick={() => handleAnswerSelect(q.id, optIndex)}
                            disabled={quizSubmitted}
                            className={`w-full text-left p-3 rounded-lg border text-xs transition-colors flex items-center justify-between ${optionStyle}`}
                          >
                            <span>{opt}</span>
                            {quizSubmitted && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                          </button>
                        );
                      })}
                    </div>

                    {quizSubmitted && (
                      <div className="mt-3 p-3 rounded-lg bg-teal-50/60 dark:bg-teal-950/30 border border-teal-100 dark:border-teal-900/40 text-xs text-teal-900 dark:text-teal-200">
                        <strong className="block font-semibold mb-0.5">Explanation:</strong>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
              <button onClick={() => setActiveTab('experiment')} className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                Back to Workbench
              </button>
              <button
                onClick={handleSubmitQuiz}
                disabled={
                  quizSubmitted ||
                  currentExp.questions.length === 0 ||
                  Object.keys(selectedAnswers).length < currentExp.questions.length
                }
                className="px-5 py-2.5 bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>Submit Assessment</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'results' && (
          <div className="bg-white dark:bg-slate-900 rounded-xl p-8 border border-slate-200 dark:border-slate-800 text-center max-w-2xl mx-auto space-y-6">
            <div
              className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto ${
                quizOutcome.passed
                  ? 'bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400'
                  : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
              }`}
            >
              {quizOutcome.passed ? <Award className="w-8 h-8" /> : <BookOpen className="w-8 h-8" />}
            </div>

            <div className="space-y-1">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{quizOutcome.heading}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">{quizOutcome.guidance}</p>
              <p className="text-xs text-slate-500">
                {!isAuthenticated
                  ? `Completed ${currentExp.title} in preview mode. Sign in to save results and earn XP.`
                  : isOfflineSimulated
                    ? `Completed ${currentExp.title}. Saved locally and queued to sync when back online.`
                    : `Your ${currentExp.title} lab record has been submitted.`}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-lg mx-auto">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <div className="text-xs text-slate-500">Mastery &amp; Score</div>
                <div className={`mt-1 text-2xl font-bold font-mono tabular-nums ${quizOutcome.passed ? 'text-teal-600 dark:text-teal-400' : 'text-amber-700 dark:text-amber-400'}`}>{quizScore}%</div>
                <div className="text-[11px] font-semibold text-slate-500 mt-0.5">
                  {quizOutcome.tierLabel}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <div className="text-xs text-slate-500">Time on Task</div>
                <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {(lastSessionSeconds / 60).toFixed(1)}m
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Workbench session</div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <div className="text-xs text-slate-500">Concept Gaps</div>
                <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                  {lastMisconceptions.length}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {xpAwardedThisRun > 0 ? `+${xpAwardedThisRun} XP badge` : 'Practice attempt'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setActiveTab('experiment')}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200"
              >
                Replay Workbench
              </button>
              {!quizOutcome.passed && (
                <>
                  <button
                    onClick={() => setActiveTab('quiz')}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200"
                  >
                    Review Answers
                  </button>
                  <button
                    onClick={handleRetryQuiz}
                    className="px-5 py-2 text-xs font-semibold rounded-lg bg-teal-600 hover:bg-teal-500 text-white"
                  >
                    Try Quiz Again
                  </button>
                </>
              )}
              <button
                onClick={() => {
                  const currentIndex = subjectExperiments.findIndex(e => e.id === selectedExperimentId);
                  const nextExp = subjectExperiments[currentIndex + 1] || subjectExperiments[0];
                  handleSelectExperiment(nextExp.id);
                }}
                className={`px-5 py-2 text-xs font-semibold rounded-lg flex items-center gap-1.5 ${
                  quizOutcome.passed
                    ? 'bg-teal-600 hover:bg-teal-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200'
                }`}
              >
                <span>Next Investigation</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
          </>
        )}
      </div>
    </div>
  );
};

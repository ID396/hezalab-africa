/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Beaker,
  CheckCircle2,
  FlaskConical,
  Gauge,
  RotateCcw,
  Sparkles,
  Wrench
} from 'lucide-react';
import { LabWorkbench, ApparatusItem, InspectorSlider } from './LabWorkbench';
import { evaluateSafeExpression } from '../../utils/safeMath';
import type { GeneratedLabPackage } from '../../types/generatedLab';

interface GeneratedSimulationViewProps {
  lab: GeneratedLabPackage;
}

function clampColor(hex: string | undefined, fallback: string): string {
  if (!hex || typeof hex !== 'string') return fallback;
  return /^#[0-9a-fA-F]{3,8}$|^rgba?\(/.test(hex.trim()) ? hex.trim() : fallback;
}

export const GeneratedSimulationView: React.FC<GeneratedSimulationViewProps> = ({ lab }) => {
  const { simulation } = lab;
  const controls = simulation.controls ?? [];
  const outputs = simulation.outputs ?? [];

  const [values, setValues] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const ctrl of controls) {
      initial[ctrl.id] = ctrl.defaultValue;
    }
    return initial;
  });
  const [inspectorTab, setInspectorTab] = useState<string>('controls');
  const [quizChoices, setQuizChoices] = useState<Record<string, number>>({});
  const [quizChecked, setQuizChecked] = useState<boolean>(false);

  // Reset values when switching generated labs
  useEffect(() => {
    const next: Record<string, number> = {};
    for (const ctrl of lab.simulation.controls ?? []) {
      next[ctrl.id] = ctrl.defaultValue;
    }
    setValues(next);
    setQuizChoices({});
    setQuizChecked(false);
    setInspectorTab('controls');
  }, [lab.id, lab.simulation.controls]);

  const computedOutputs = useMemo(() => {
    return outputs.map(out => {
      const val = evaluateSafeExpression(out.expression, values);
      const decimals = typeof out.decimals === 'number' ? Math.max(0, Math.min(4, out.decimals)) : 2;
      return {
        ...out,
        value: val,
        display: val !== null ? val.toFixed(decimals) : '—'
      };
    });
  }, [outputs, values]);

  // Normalized intensity 0..1 from the first control for live SVG visual response
  const primaryNorm = useMemo(() => {
    const first = controls[0];
    if (!first || first.max <= first.min) return 0.5;
    const raw = (values[first.id] ?? first.defaultValue) - first.min;
    return Math.max(0, Math.min(1, raw / (first.max - first.min)));
  }, [controls, values]);

  const secondaryNorm = useMemo(() => {
    const second = controls[1];
    if (!second || second.max <= second.min) return 0.5;
    const raw = (values[second.id] ?? second.defaultValue) - second.min;
    return Math.max(0, Math.min(1, raw / (second.max - second.min)));
  }, [controls, values]);

  const primaryColor = clampColor(simulation.visual?.primaryColor, '#0d9488');
  const secondaryColor = clampColor(simulation.visual?.secondaryColor, '#38bdf8');
  const vesselType = simulation.visual?.vesselType ?? 'beaker';

  const handleReset = () => {
    const next: Record<string, number> = {};
    for (const ctrl of controls) {
      next[ctrl.id] = ctrl.defaultValue;
    }
    setValues(next);
  };

  const renderVisualStage = (showLabels: boolean) => {
    if (vesselType === 'circuit') {
      const glow = 0.25 + primaryNorm * 0.75;
      const dashSpeed = Math.max(0.35, 1.8 - primaryNorm * 1.35);
      return (
        <svg viewBox="0 0 640 340" className="w-full h-full max-h-[420px]">
          <rect
            x="110"
            y="72"
            width="420"
            height="196"
            rx="16"
            fill="none"
            stroke="#334155"
            strokeWidth="8"
          />
          <rect
            x="110"
            y="72"
            width="420"
            height="196"
            rx="16"
            fill="none"
            stroke={primaryColor}
            strokeWidth="3"
            strokeDasharray="10 14"
            style={{ animation: `lab-flow ${dashSpeed.toFixed(2)}s linear infinite` }}
          />
          {/* Battery */}
          <rect x="82" y="132" width="56" height="76" rx="8" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
          <text x="110" y="176" textAnchor="middle" fill="#e2e8f0" fontSize="13" className="font-mono font-bold">
            DC
          </text>
          {/* Bulb / Load */}
          <circle cx="320" cy="72" r={30 + primaryNorm * 12} fill={secondaryColor} opacity={glow * 0.35} />
          <circle cx="320" cy="72" r="24" fill="#fef3c7" stroke="#f59e0b" strokeWidth="3" opacity={0.45 + glow * 0.55} />
          {/* Resistor */}
          <rect x="255" y="250" width="130" height="36" rx="6" fill="#0f172a" stroke={primaryColor} strokeWidth="2.5" />
          <text x="320" y="273" textAnchor="middle" fill="#e2e8f0" fontSize="12" className="font-mono">
            {computedOutputs[0] ? `${computedOutputs[0].display} ${computedOutputs[0].unit}` : 'Load'}
          </text>
          {showLabels && (
            <text x="320" y="320" textAnchor="middle" fill="currentColor" opacity="0.72" fontSize="12" className="font-mono">
              {simulation.equationFormula}
            </text>
          )}
        </svg>
      );
    }

    if (vesselType === 'ramp') {
      const angleDeg = 12 + primaryNorm * 58;
      const rad = (angleDeg * Math.PI) / 180;
      const startX = 110;
      const groundY = 278;
      const endX = startX + Math.cos(rad) * 340 * (0.45 + secondaryNorm * 0.55);
      const peakY = groundY - Math.sin(rad) * 185 * (0.45 + secondaryNorm * 0.55);
      const midX = (startX + endX) / 2;
      return (
        <svg viewBox="0 0 640 340" className="w-full h-full max-h-[420px]">
          <line x1="60" y1={groundY} x2="580" y2={groundY} stroke="rgba(100,116,139,0.55)" strokeWidth="3" />
          <path
            d={`M ${startX} ${groundY} Q ${midX} ${Math.max(40, peakY - 40)} ${Math.min(560, endX)} ${groundY}`}
            fill="none"
            stroke={primaryColor}
            strokeWidth="3.5"
            strokeDasharray="8 6"
          />
          <circle cx={startX} cy={groundY} r="10" fill={secondaryColor} />
          <circle cx={midX} cy={Math.max(48, (groundY + peakY) / 2 - 20)} r="9" fill={primaryColor} />
          {showLabels && (
            <>
              <text x="320" y="314" textAnchor="middle" fill="currentColor" opacity="0.72" fontSize="12" className="font-mono">
                {simulation.equationFormula}
              </text>
              <text x={midX} y={Math.max(30, peakY - 12)} textAnchor="middle" fill={primaryColor} fontSize="11" className="font-mono font-semibold">
                {computedOutputs[0] ? `${computedOutputs[0].label}: ${computedOutputs[0].display} ${computedOutputs[0].unit}` : ''}
              </text>
            </>
          )}
        </svg>
      );
    }

    if (vesselType === 'optics') {
      const incidentDeg = 10 + primaryNorm * 65;
      const refractedDeg = Math.max(6, incidentDeg * (0.45 + secondaryNorm * 0.45));
      const inRad = (incidentDeg * Math.PI) / 180;
      const refRad = (refractedDeg * Math.PI) / 180;
      const cx = 320;
      const cy = 165;
      return (
        <svg viewBox="0 0 640 340" className="w-full h-full max-h-[420px]">
          <rect x="80" y={cy} width="480" height="120" fill={secondaryColor} opacity="0.22" rx="4" />
          <line x1="80" y1={cy} x2="560" y2={cy} stroke="#64748b" strokeWidth="2" />
          <line x1={cx} y1="36" x2={cx} y2="294" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="5 5" />
          <line
            x1={cx - Math.sin(inRad) * 145}
            y1={cy - Math.cos(inRad) * 145}
            x2={cx}
            y2={cy}
            stroke={primaryColor}
            strokeWidth="4"
          />
          <line
            x1={cx}
            y1={cy}
            x2={cx + Math.sin(refRad) * 145}
            y2={cy + Math.cos(refRad) * 145}
            stroke={secondaryColor}
            strokeWidth="4"
          />
          {showLabels && (
            <text x="320" y="318" textAnchor="middle" fill="currentColor" opacity="0.72" fontSize="12" className="font-mono">
              {simulation.equationFormula}
            </text>
          )}
        </svg>
      );
    }

    if (vesselType === 'plant') {
      const leafScale = 0.72 + primaryNorm * 0.45;
      return (
        <svg viewBox="0 0 640 340" className="w-full h-full max-h-[420px]">
          <circle cx="140" cy="82" r={30 + primaryNorm * 18} fill="#fbbf24" opacity={0.3 + primaryNorm * 0.55} />
          <circle cx="140" cy="82" r="22" fill="#f59e0b" />
          <line x1="168" y1="98" x2="290" y2="165" stroke="#fbbf24" strokeWidth="2.5" strokeDasharray="6 6" opacity={0.35 + primaryNorm * 0.65} />
          <rect x="260" y="130" width="120" height="150" rx="10" fill="rgba(186,230,253,0.32)" stroke="#64748b" strokeWidth="3" />
          <g transform={`translate(320 220) scale(${leafScale})`}>
            <path d="M 0 40 Q -25 0 0 -55 Q 25 0 0 40 Z" fill={primaryColor} opacity="0.88" />
            <line x1="0" y1="40" x2="0" y2="-48" stroke="#ecfccb" strokeWidth="2" />
          </g>
          {simulation.visual?.hasBubbles &&
            [-14, 0, 16].map((ox, i) => (
              <circle
                key={i}
                cx={320 + ox}
                cy={190 - i * 16}
                r="4"
                fill="#e0f2fe"
                style={{ animation: `lab-rise ${Math.max(0.6, 1.8 - primaryNorm).toFixed(2)}s ease-in infinite` }}
              />
            ))}
          {showLabels && (
            <text x="320" y="315" textAnchor="middle" fill="currentColor" opacity="0.72" fontSize="12" className="font-mono">
              {simulation.equationFormula}
            </text>
          )}
        </svg>
      );
    }

    if (vesselType === 'chamber') {
      const pistonY = 66 + (1 - primaryNorm) * 110;
      return (
        <svg viewBox="0 0 640 340" className="w-full h-full max-h-[420px]">
          <rect x="220" y="56" width="200" height="226" fill="none" stroke="#475569" strokeWidth="4" rx="4" />
          <rect
            x="222"
            y={pistonY + 14}
            width="196"
            height={282 - (pistonY + 14)}
            fill={primaryColor}
            opacity={0.22 + secondaryNorm * 0.45}
          />
          <rect x="308" y="16" width="24" height={pistonY - 16} fill="#64748b" />
          <rect x="222" y={pistonY} width="196" height="14" fill="#94a3b8" stroke="#334155" strokeWidth="2" />
          {Array.from({ length: 12 }).map((_, i) => (
            <circle
              key={i}
              cx={248 + ((i * 37) % 145)}
              cy={pistonY + 32 + ((i * 29) % Math.max(24, 240 - pistonY))}
              r="5"
              fill={secondaryColor}
              style={{ animation: `lab-rise ${(0.7 + (i % 4) * 0.25).toFixed(2)}s ease-in-out infinite alternate` }}
            />
          ))}
          {showLabels && (
            <text x="320" y="316" textAnchor="middle" fill="currentColor" opacity="0.72" fontSize="12" className="font-mono">
              {simulation.equationFormula}
            </text>
          )}
        </svg>
      );
    }

    // Default chemistry glassware: beaker or flask
    const isFlask = vesselType === 'flask';
    const fillH = 60 + primaryNorm * 90;
    return (
      <svg viewBox="0 0 640 340" className="w-full h-full max-h-[420px]">
        <defs>
          <linearGradient id="genGlass" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(255,255,255,0.52)" />
            <stop offset="45%" stopColor="rgba(226,232,240,0.12)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.4)" />
          </linearGradient>
        </defs>

        {/* Flame underneath when enabled */}
        {simulation.visual?.hasFlame && (
          <g style={{ animation: 'lab-rise 0.8s ease-in-out infinite alternate' }}>
            <path d="M 320 262 Q 338 286 320 304 Q 302 286 320 262 Z" fill="rgba(56,189,248,0.85)" />
            <path d="M 320 274 Q 328 288 320 300 Q 312 288 320 274 Z" fill="rgba(224,242,254,0.95)" />
          </g>
        )}

        {/* Liquid fill */}
        {isFlask ? (
          <path
            d={`M 238 242 Q 238 256 254 256 L 386 256 Q 402 256 402 242 L ${360 - primaryNorm * 14} ${256 - fillH} L ${280 + primaryNorm * 14} ${256 - fillH} Z`}
            fill={primaryColor}
            opacity="0.72"
          />
        ) : (
          <rect
            x="246"
            y={256 - fillH}
            width="148"
            height={fillH}
            rx="6"
            fill={primaryColor}
            opacity="0.72"
          />
        )}

        {/* Precipitate */}
        {simulation.visual?.hasPrecipitate && (
          <rect x="256" y="242" width="128" height="12" rx="4" fill={secondaryColor} opacity="0.95" />
        )}

        {/* Bubbles */}
        {simulation.visual?.hasBubbles &&
          [-38, -14, 8, 28, 46].map((ox, i) => (
            <circle
              key={i}
              cx={320 + ox}
              cy={236 - (i % 3) * 20}
              r={4 + (i % 2) * 1.5}
              fill="#f8fafc"
              opacity="0.85"
              style={{ animation: `lab-rise ${(0.9 + i * 0.18).toFixed(2)}s ease-in infinite` }}
            />
          ))}

        {/* Glass silhouette */}
        {isFlask ? (
          <path
            d="M 294 64 L 346 64 L 346 122 L 406 238 Q 412 258 390 258 L 250 258 Q 228 258 234 238 L 294 122 Z"
            fill="url(#genGlass)"
            stroke="rgba(100,116,139,0.75)"
            strokeWidth="3"
          />
        ) : (
          <>
            <path
              d="M 244 80 L 244 248 Q 244 258 256 258 L 384 258 Q 396 258 396 248 L 396 80"
              fill="url(#genGlass)"
              stroke="rgba(100,116,139,0.75)"
              strokeWidth="3"
            />
            <line x1="236" y1="80" x2="404" y2="80" stroke="rgba(100,116,139,0.85)" strokeWidth="3.5" />
          </>
        )}

        {showLabels && (
          <text x="320" y="320" textAnchor="middle" fill="currentColor" opacity="0.72" fontSize="12" className="font-mono">
            {simulation.equationFormula}
          </text>
        )}
      </svg>
    );
  };

  const modelBadge =
    lab.generatedByModel === 'gemma-4-31b-it'
      ? 'Gemma 4 · 31B'
      : lab.generatedByModel === 'gemini-3.5-flash-lite'
        ? 'Gemini 3.5 · Lite'
        : 'Gemma 4 · 26B';
  const isReviewed = lab.reviewStatus === 'teacher-reviewed';

  return (
    <LabWorkbench
      stageTitle={lab.title}
      stageSubtitle={`${lab.subject.toUpperCase()} · ${lab.gradeLevel} · ${isReviewed ? 'Teacher-Reviewed AI Draft' : 'AI Draft (Needs Educator Review)'}`}
      statusLabel={`${modelBadge} · ${isReviewed ? 'Reviewed' : 'Unreviewed Draft'}`}
      statusTone={isReviewed ? 'active' : 'warning'}
      shelfTitle="Apparatus & Presets"
      inspectorTabs={[
        { id: 'controls', label: 'Controls' },
        { id: 'assignment', label: 'Assignment' },
        { id: 'quiz', label: 'Quiz' }
      ]}
      activeInspectorTab={inspectorTab}
      onInspectorTabChange={setInspectorTab}
      toolbarActions={
        <button
          type="button"
          onClick={handleReset}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      }
      shelfContent={
        <div className="space-y-4">
          {simulation.presetScenarios?.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Scenario Presets
              </div>
              {simulation.presetScenarios.map((preset, i) => (
                <ApparatusItem
                  key={i}
                  icon={<Sparkles className="w-4 h-4 text-teal-600" />}
                  name={preset.label}
                  spec={preset.expectedObservation}
                  onClick={() =>
                    setValues(prev => ({ ...prev, ...preset.values }))
                  }
                />
              ))}
            </div>
          )}

          <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Apparatus List
            </div>
            <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              {(lab.equipmentList ?? []).map((eq, i) => (
                <li key={i} className="flex items-start gap-2">
                  {vesselType === 'beaker' ? (
                    <Beaker className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                  ) : vesselType === 'flask' ? (
                    <FlaskConical className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                  ) : vesselType === 'chamber' ? (
                    <Gauge className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                  ) : (
                    <Wrench className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                  )}
                  <span className="leading-snug">{eq}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      }
      inspectorContent={
        inspectorTab === 'assignment' ? (
          <div className="space-y-3 text-xs">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {lab.assignment.title}
              </h3>
              <p className="font-mono text-[11px] text-teal-700 dark:text-teal-300 mt-0.5">
                Due {lab.assignment.dueDate}
              </p>
            </div>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              {lab.assignment.instructions}
            </p>
            <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="font-semibold text-slate-700 dark:text-slate-200">
                Grading Rubric
              </div>
              <ul className="space-y-1.5 text-slate-600 dark:text-slate-300">
                {(lab.assignment.rubricPoints ?? []).map((pt, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="font-mono text-teal-600 font-bold">{i + 1}.</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : inspectorTab === 'quiz' ? (
          <div className="space-y-3 text-xs">
            {(lab.questions ?? []).map((q, qi) => (
              <div key={q.id || qi} className="space-y-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="font-semibold text-slate-900 dark:text-white leading-snug">
                  {qi + 1}. {q.question}
                </div>
                <div className="space-y-1">
                  {(q.options ?? []).map((opt, oi) => {
                    const selected = quizChoices[q.id] === oi;
                    const isRight = q.correctIndex === oi;
                    let cls =
                      'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800';
                    if (selected && !quizChecked) {
                      cls = 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-900 dark:text-teal-200 font-semibold';
                    }
                    if (quizChecked && isRight) {
                      cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold';
                    } else if (quizChecked && selected && !isRight) {
                      cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
                    }
                    return (
                      <button
                        key={oi}
                        type="button"
                        onClick={() => !quizChecked && setQuizChoices(prev => ({ ...prev, [q.id]: oi }))}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 ${cls}`}
                      >
                        <span>{opt}</span>
                        {quizChecked && isRight && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                {quizChecked && q.explanation && (
                  <p className="text-[11px] text-teal-700 dark:text-teal-300 leading-snug">
                    {q.explanation}
                  </p>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => setQuizChecked(v => !v)}
              className="w-full py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-semibold"
            >
              {quizChecked ? 'Reset Quiz Check' : 'Check Answers'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-2.5 text-[11px] leading-relaxed text-amber-900 dark:text-amber-200">
              <strong>{isReviewed ? 'Teacher-Reviewed AI Simulation:' : 'AI-Generated Draft:'}</strong>{' '}
              Evaluated symbolically via user-supplied or AI-drafted formulas (not a validated core engine). Verify constants, units, safety, and quiz keys before authoritative grading.
            </div>
            <div className="space-y-3">
              {controls.map(ctrl => (
                <InspectorSlider
                  key={ctrl.id}
                  label={ctrl.label}
                  value={values[ctrl.id] ?? ctrl.defaultValue}
                  displayValue={`${Number(values[ctrl.id] ?? ctrl.defaultValue).toFixed(
                    ctrl.step < 1 ? 2 : 0
                  )} ${ctrl.unit}`.trim()}
                  min={ctrl.min}
                  max={ctrl.max}
                  step={ctrl.step}
                  onChange={val => setValues(prev => ({ ...prev, [ctrl.id]: val }))}
                />
              ))}
            </div>

            {computedOutputs.length > 0 && (
              <div className="grid grid-cols-2 gap-3 border-t border-slate-200 dark:border-slate-800 pt-3">
                {computedOutputs.map(out => (
                  <div key={out.id}>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {out.label}
                    </div>
                    <div className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                      {out.display}
                      {out.unit && (
                        <span className="text-[11px] font-medium text-slate-500 ml-1">
                          {out.unit}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs">
              <div className="font-semibold text-slate-700 dark:text-slate-200">
                Visual Behavior
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {simulation.visual?.description}
              </p>
            </div>
          </div>
        )
      }
    >
      {({ showLabels }) => renderVisualStage(showLabels)}
    </LabWorkbench>
  );
};

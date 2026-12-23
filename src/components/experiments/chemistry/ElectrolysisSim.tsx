/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Zap,
  FastForward,
  Flame,
  BatteryCharging,
  FlaskConical,
  AlertTriangle
} from 'lucide-react';
import { LabWorkbench, ApparatusItem, InspectorSlider } from '../../lab/LabWorkbench';
import { INSTRUMENT_SPECS, applyInstrumentUncertainty } from '../../../engines/simulationMath';

const FARADAY_CONSTANT = 96485; // C / mol e-
const MOLAR_GAS_VOLUME_ML = 24500; // mL / mol at 25°C, 1 atm
const MAX_TUBE_CAPACITY_ML = 50;

export interface ElectrolysisMetrics {
  isValid: boolean;
  isActive: boolean;
  chargeCoulombs: number;
  molesElectrons: number;
  hydrogenVolumeMl: number;
  oxygenVolumeMl: number;
  safetyWarning?: string;
}

export function calculateElectrolysisOutputs(
  voltage: number,
  currentAmps: number,
  elapsedSeconds: number
): ElectrolysisMetrics {
  if (
    !Number.isFinite(voltage) ||
    !Number.isFinite(currentAmps) ||
    !Number.isFinite(elapsedSeconds) ||
    voltage < 0 ||
    currentAmps < 0 ||
    elapsedSeconds < 0
  ) {
    return {
      isValid: false,
      isActive: false,
      chargeCoulombs: 0,
      molesElectrons: 0,
      hydrogenVolumeMl: 0,
      oxygenVolumeMl: 0,
      safetyWarning: 'Invalid input: voltage, current, and time must be non-negative.'
    };
  }

  const isActive = voltage >= 1.8 && currentAmps > 0;
  const effectiveSeconds = isActive ? elapsedSeconds : 0;
  const chargeCoulombs = currentAmps * effectiveSeconds;
  const molesElectrons = chargeCoulombs / FARADAY_CONSTANT;
  const hydrogenVolumeMl = (molesElectrons / 2) * MOLAR_GAS_VOLUME_ML;
  const oxygenVolumeMl = (molesElectrons / 4) * MOLAR_GAS_VOLUME_ML;

  let safetyWarning: string | undefined;
  if (hydrogenVolumeMl > MAX_TUBE_CAPACITY_ML) {
    safetyWarning = `Cathode tube capacity (${MAX_TUBE_CAPACITY_ML} mL) exceeded: reset or reduce electrolysis time.`;
  } else if (voltage > 15 || currentAmps > 4.0) {
    safetyWarning = 'High power input: electrolyte Joule heating increases gas expansion error.';
  }

  return {
    isValid: true,
    isActive,
    chargeCoulombs,
    molesElectrons,
    hydrogenVolumeMl,
    oxygenVolumeMl,
    safetyWarning
  };
}

export const ElectrolysisSim: React.FC = () => {
  const [voltage, setVoltage] = useState<number>(12);
  const [currentAmps, setCurrentAmps] = useState<number>(2.0);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(120);
  const [splintResult, setSplintResult] = useState<string>('');
  const [activeSplintSide, setActiveSplintSide] = useState<'h2' | 'o2' | null>(null);
  const [inspectorTab, setInspectorTab] = useState<string>('controls');
  const [realisticTolerance, setRealisticTolerance] = useState<boolean>(true);
  const [runSeed, setRunSeed] = useState<number>(1);

  const metrics = calculateElectrolysisOutputs(voltage, currentAmps, elapsedSeconds);
  const measuredH2Ml = applyInstrumentUncertainty(
    metrics.hydrogenVolumeMl,
    INSTRUMENT_SPECS.gasTube.uncertainty,
    realisticTolerance && metrics.hydrogenVolumeMl > 0,
    runSeed,
    elapsedSeconds + 1
  );
  const measuredO2Ml = applyInstrumentUncertainty(
    metrics.oxygenVolumeMl,
    INSTRUMENT_SPECS.gasTube.uncertainty,
    realisticTolerance && metrics.oxygenVolumeMl > 0,
    runSeed,
    elapsedSeconds + 2
  );

  useEffect(() => {
    if (!isRunning || voltage < 1.8) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds(prev => Math.min(prev + 5, 900));
    }, 500);
    return () => window.clearInterval(timer);
  }, [isRunning, voltage]);

  const handleReset = () => {
    setIsRunning(false);
    setElapsedSeconds(0);
    setVoltage(12);
    setCurrentAmps(2.0);
    setSplintResult('');
    setActiveSplintSide(null);
    setRunSeed(s => s + 1);
  };

  const h2FillPx = Math.min(148, metrics.hydrogenVolumeMl * 1.45);
  const o2FillPx = Math.min(148, metrics.oxygenVolumeMl * 1.45);

  const testHydrogen = () => {
    if (metrics.hydrogenVolumeMl < 2) return;
    setActiveSplintSide('h2');
    setSplintResult('Cathode (−): Burning splint produced a sharp squeaky "pop" — confirming Hydrogen (H₂) gas.');
  };

  const testOxygen = () => {
    if (metrics.oxygenVolumeMl < 1) return;
    setActiveSplintSide('o2');
    setSplintResult('Anode (+): Glowing wooden splint relit brightly — confirming Oxygen (O₂) gas.');
  };

  const shelfContent = (
    <>
      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-0.5">Voltameter Setup</div>
      <ApparatusItem
        icon={<FlaskConical className="w-4 h-4" />}
        name="Hofmann Voltameter"
        spec="Dilute H₂SO₄(aq)"
        active={isRunning}
        onClick={() => setInspectorTab('controls')}
      />
      <ApparatusItem
        icon={<BatteryCharging className="w-4 h-4" />}
        name="DC Power Supply"
        spec={`${voltage} V · ${currentAmps.toFixed(1)} A`}
        active={metrics.isActive}
        onClick={() => setInspectorTab('controls')}
      />

      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-2">Gas Verification Tests</div>
      <ApparatusItem
        icon={<Flame className="w-4 h-4" />}
        name="Test Cathode (H₂)"
        spec={`${metrics.hydrogenVolumeMl.toFixed(1)} mL collected`}
        active={activeSplintSide === 'h2'}
        onClick={testHydrogen}
      />
      <ApparatusItem
        icon={<Flame className="w-4 h-4" />}
        name="Test Anode (O₂)"
        spec={`${metrics.oxygenVolumeMl.toFixed(1)} mL collected`}
        active={activeSplintSide === 'o2'}
        onClick={testOxygen}
      />
    </>
  );

  const inspectorContent = inspectorTab === 'controls' ? (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">H₂ (Cathode −)</div>
          <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-teal-400">
            {measuredH2Ml.toFixed(1)} <span className="text-[10px] font-normal text-slate-400">mL</span>
          </div>
          <div className="text-[10px] text-slate-400 font-mono">
            {realisticTolerance ? `±${INSTRUMENT_SPECS.gasTube.uncertainty} mL` : 'Ideal meter'}
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">O₂ (Anode +)</div>
          <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-amber-400">
            {measuredO2Ml.toFixed(1)} <span className="text-[10px] font-normal text-slate-400">mL</span>
          </div>
          <div className="text-[10px] text-slate-400 font-mono">
            {realisticTolerance ? `±${INSTRUMENT_SPECS.gasTube.uncertainty} mL` : 'Ideal meter'}
          </div>
        </div>
      </div>

      {metrics.safetyWarning && (
        <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>{metrics.safetyWarning}</span>
        </div>
      )}

      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-4">
        <InspectorSlider
          label="DC Supply Voltage"
          ariaLabel="DC voltage in volts"
          value={voltage}
          displayValue={`${voltage.toFixed(1)} V`}
          min={0}
          max={12}
          step={0.5}
          ticks={['0V', '1.8V min', '12V']}
          onChange={setVoltage}
        />

        <InspectorSlider
          label="Current (I)"
          ariaLabel="Electric current in amperes"
          value={currentAmps}
          displayValue={`${currentAmps.toFixed(1)} A`}
          min={0.5}
          max={5.0}
          step={0.5}
          ticks={['0.5A', '2.5A', '5.0A']}
          accentClass="accent-amber-500"
          onChange={setCurrentAmps}
        />

        <label className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
          <span>Graduated tube uncertainty (±0.5 mL)</span>
          <input
            type="checkbox"
            checked={realisticTolerance}
            onChange={e => setRealisticTolerance(e.target.checked)}
            className="accent-teal-600"
          />
        </label>
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setIsRunning(r => !r)}
            disabled={!metrics.isActive}
            className="flex-1 py-2 px-3 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white flex items-center justify-center gap-1.5"
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isRunning ? 'Pause' : 'Run Electrolysis'}</span>
          </button>
          <button
            type="button"
            onClick={() => setElapsedSeconds(prev => Math.min(prev + 60, 900))}
            disabled={!metrics.isActive}
            className="py-2 px-2.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1 disabled:opacity-50"
          >
            <FastForward className="w-3.5 h-3.5" /> +60s
          </button>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="w-full py-2 px-3 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Apparatus</span>
        </button>
      </div>

      {splintResult && (
        <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-900 dark:text-emerald-200">
          {splintResult}
        </div>
      )}
    </div>
  ) : inspectorTab === 'data' ? (
    <div className="space-y-3 text-xs">
      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
        Gas Volume vs. Time (2 : 1 Slope)
      </div>
      {(() => {
        const maxT = Math.max(180, elapsedSeconds);
        const endMetrics = calculateElectrolysisOutputs(voltage, currentAmps, maxT);
        const maxV = Math.max(50, endMetrics.hydrogenVolumeMl * 1.1);
        const h2EndX = 36 + (elapsedSeconds / maxT) * 222;
        const h2EndY = 128 - Math.min(110, (metrics.hydrogenVolumeMl / maxV) * 108);
        const o2EndY = 128 - Math.min(110, (metrics.oxygenVolumeMl / maxV) * 108);
        const capY = 128 - Math.min(110, (MAX_TUBE_CAPACITY_ML / maxV) * 108);
        return (
          <svg viewBox="0 0 280 152" className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono">
            <line x1="36" y1="128" x2="262" y2="128" stroke="#64748b" strokeWidth="1.5" />
            <line x1="36" y1="16" x2="36" y2="128" stroke="#64748b" strokeWidth="1.5" />
            <line x1="36" y1={capY} x2="262" y2={capY} stroke="#ef4444" strokeWidth="1" strokeDasharray="3 3" />
            <text x="260" y={capY - 3} textAnchor="end" fill="#ef4444" fontSize="8">50 mL max</text>
            <text x="148" y="145" textAnchor="middle" fill="#64748b" fontSize="8">Elapsed Time (0–{maxT} s)</text>
            <text x="12" y="72" textAnchor="middle" fill="#64748b" fontSize="8" transform="rotate(-90 12 72)">mL</text>
            {metrics.isActive && (
              <>
                <line x1="36" y1="128" x2={h2EndX} y2={h2EndY} stroke="#14b8a6" strokeWidth="2.5" />
                <line x1="36" y1="128" x2={h2EndX} y2={o2EndY} stroke="#f59e0b" strokeWidth="2.5" />
                <circle cx={h2EndX} cy={h2EndY} r="3.5" fill="#14b8a6" />
                <circle cx={h2EndX} cy={o2EndY} r="3.5" fill="#f59e0b" />
              </>
            )}
            <text x="44" y="26" fill="#14b8a6" fontSize="8" fontWeight="700">H₂ (Cathode)</text>
            <text x="120" y="26" fill="#f59e0b" fontSize="8" fontWeight="700">O₂ (Anode)</text>
          </svg>
        );
      })()}
      <div className="grid grid-cols-1 gap-2">
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <span className="text-slate-500">Charge Passed (Q = I·t)</span>
          <span className="font-mono tabular-nums font-bold">{metrics.chargeCoulombs.toFixed(0)} C</span>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <span className="text-slate-500">Moles of Electrons</span>
          <span className="font-mono tabular-nums font-bold">{metrics.molesElectrons.toFixed(4)} mol</span>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <span className="text-slate-500">Elapsed Time (t)</span>
          <span className="font-mono tabular-nums font-bold">{elapsedSeconds} s</span>
        </div>
        <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 flex items-center justify-between">
          <span className="text-teal-800 dark:text-teal-200 font-semibold">H₂ : O₂ Ratio</span>
          <span className="font-mono tabular-nums font-bold text-teal-700 dark:text-teal-300">
            {metrics.oxygenVolumeMl > 0 ? '2.00 : 1' : '0 : 0'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-2">
        <button
          type="button"
          disabled={metrics.hydrogenVolumeMl < 2}
          onClick={testHydrogen}
          className="py-2 px-2 rounded-lg text-[11px] font-semibold bg-teal-600 text-white hover:bg-teal-500 disabled:opacity-45"
        >
          Pop Test (H₂)
        </button>
        <button
          type="button"
          disabled={metrics.oxygenVolumeMl < 1}
          onClick={testOxygen}
          className="py-2 px-2 rounded-lg text-[11px] font-semibold bg-amber-600 text-white hover:bg-amber-500 disabled:opacity-45"
        >
          Relight Test (O₂)
        </button>
      </div>
    </div>
  ) : (
    <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 font-mono text-[11px] space-y-1">
        <div className="font-bold text-teal-700 dark:text-teal-300">Cathode (−): 4H⁺ + 4e⁻ → 2H₂(g)</div>
        <div className="font-bold text-amber-700 dark:text-amber-300">Anode (+): 2H₂O → O₂(g) + 4H⁺ + 4e⁻</div>
      </div>
      <p>
        Electrolysis of acidified water requires a minimum decomposition voltage of 1.8 V. Because 4 electrons produce 2 mol H₂ for every 1 mol O₂, the hydrogen limb fills at exactly twice the rate of the oxygen limb.
      </p>
    </div>
  );

  return (
    <LabWorkbench
      stageTitle="Hofmann Voltameter Bench"
      stageSubtitle="2H₂O(l) → 2H₂(g) + O₂(g)"
      statusLabel={
        !metrics.isValid
          ? 'Invalid meter configuration'
          : metrics.safetyWarning
            ? 'Capacity / thermal warning'
            : !metrics.isActive
              ? 'Below threshold (< 1.8 V)'
              : isRunning
                ? `Electrolyzing · ${elapsedSeconds}s`
                : `Paused · ${elapsedSeconds}s`
      }
      statusTone={!metrics.isValid || Boolean(metrics.safetyWarning) || !metrics.isActive ? 'warning' : isRunning ? 'active' : 'nominal'}
      shelfTitle="Electrolysis Kit"
      shelfContent={shelfContent}
      inspectorTabs={[
        { id: 'controls', label: 'Controls' },
        { id: 'data', label: 'Stoichiometry' },
        { id: 'notes', label: 'Half-Cells' }
      ]}
      activeInspectorTab={inspectorTab}
      onInspectorTabChange={setInspectorTab}
      inspectorContent={inspectorContent}
      toolbarActions={
        <>
          <button
            type="button"
            onClick={() => setIsRunning(r => !r)}
            disabled={!metrics.isActive}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-500 disabled:opacity-45 text-white flex items-center gap-1 whitespace-nowrap"
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isRunning ? 'Pause' : 'Run'}</span>
          </button>
          <button
            type="button"
            onClick={() => setElapsedSeconds(prev => Math.min(prev + 60, 900))}
            disabled={!metrics.isActive}
            className="px-2 py-1 rounded-lg text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 flex items-center gap-1 whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5" /> +60s
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Reset apparatus"
            aria-label="Reset apparatus"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </>
      }
    >
      {({ showLabels }) => (
        <svg viewBox="0 0 740 400" className="w-full h-full max-w-[760px] select-none">
          <defs>
            <linearGradient id="elecGlass" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
              <stop offset="30%" stopColor="#ffffff" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.22" />
            </linearGradient>
            <filter id="voltShadow" x="-15%" y="-15%" width="130%" height="140%">
              <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#0f172a" floodOpacity="0.22" />
            </filter>
          </defs>

          <ellipse cx="370" cy="364" rx="215" ry="12" fill="#0f172a" opacity="0.16" />

          {/* Lab Stand Base & Vertical Rod */}
          <rect x="200" y="346" width="340" height="16" rx="4" fill="#334155" />
          <rect x="364" y="56" width="12" height="292" fill="#64748b" />

          {/* Connecting Glass Bridge */}
          <rect x="216" y="252" width="308" height="22" rx="11" fill="rgba(14, 165, 233, 0.36)" stroke="#64748b" strokeWidth="1.8" />

          {/* Center Reservoir Tube & Funnel Bulb */}
          <rect x="352" y="90" width="36" height="172" rx="4" fill="rgba(14, 165, 233, 0.3)" stroke="#64748b" strokeWidth="1.8" />
          <path d="M 332 42 Q 332 82 352 94 L 388 94 Q 408 82 408 42 Z" fill="rgba(14, 165, 233, 0.25)" stroke="#64748b" strokeWidth="1.8" />
          <ellipse cx="370" cy="42" rx="38" ry="8" fill="rgba(186, 230, 253, 0.48)" stroke="#64748b" strokeWidth="1.6" />

          {/* Power Supply Leads */}
          <path d="M 222 288 C 222 332, 260 330, 298 326" fill="none" stroke="#1e293b" strokeWidth="5" strokeLinecap="round" />
          <path d="M 518 288 C 518 332, 480 330, 442 326" fill="none" stroke="#dc2626" strokeWidth="5" strokeLinecap="round" />

          {/* LEFT LIMB: CATHODE (-) H2 */}
          <g transform="translate(222, 62)" filter="url(#voltShadow)">
            {/* Stopcock cap */}
            <rect x="-6" y="-20" width="12" height="20" rx="2" fill="#e2e8f0" stroke="#64748b" />
            <rect x="-15" y="-13" width="30" height="7" rx="3" fill="#0d9488" />
            {/* Tube Glass */}
            <rect x="-26" y="0" width="52" height="206" rx="8" fill="url(#elecGlass)" stroke="#64748b" strokeWidth="2" />
            {/* Gas Pocket (2x rate) */}
            {h2FillPx > 1 && (
              <rect x="-24" y="2" width="48" height={h2FillPx} rx="6" fill="rgba(45, 212, 191, 0.22)" />
            )}
            {/* Electrolyte liquid */}
            <rect
              x="-24"
              y={Math.max(4, h2FillPx)}
              width="48"
              height={Math.max(20, 204 - Math.max(4, h2FillPx))}
              rx="6"
              fill="rgba(14, 165, 233, 0.42)"
            />
            {/* Graduation Marks */}
            {[0, 10, 20, 30, 40, 50].map(m => (
              <line key={m} x1="-26" y1={14 + (m / 50) * 164} x2="-16" y2={14 + (m / 50) * 164} stroke="#334155" strokeWidth="1.2" className="dark:stroke-slate-300" />
            ))}
            {/* Platinum Electrode */}
            <rect x="-7" y="170" width="14" height="28" rx="2" fill="#cbd5e1" stroke="#475569" />
            <line x1="0" y1="198" x2="0" y2="226" stroke="#1e293b" strokeWidth="4" />
            {/* Rising H2 Bubbles (faster / denser than O2) */}
            {metrics.isActive && isRunning && (
              <g>
                {[-9, -3, 3, 8, -6, 2].map((bx, i) => (
                  <circle
                    key={i}
                    cx={bx}
                    cy={166}
                    r={2.5 + (i % 2)}
                    fill="#ccfbf1"
                    className="animate-lab-rise"
                    style={{ animationDelay: `${i * 0.25}s`, animationDuration: '1.2s' }}
                  />
                ))}
              </g>
            )}
            {activeSplintSide === 'h2' && (
              <g transform="translate(0, -32)">
                <line x1="-28" y1="-20" x2="0" y2="0" stroke="#92400e" strokeWidth="4" />
                <circle cx="0" cy="0" r="11" fill="#fde047" />
                <text x="14" y="-4" fill="#0d9488" fontSize="11" fontWeight="800">POP! H₂</text>
              </g>
            )}
            {showLabels && (
              <>
                <text x="0" y="-28" textAnchor="middle" fill="#0f766e" fontSize="11" fontWeight="700" className="dark:fill-teal-300">
                  Cathode (−) · H₂
                </text>
                <text x="-40" y="110" textAnchor="end" fill="#0f766e" fontSize="12" fontFamily="monospace" fontWeight="700" className="dark:fill-teal-300">
                  {metrics.hydrogenVolumeMl.toFixed(1)} mL
                </text>
              </>
            )}
          </g>

          {/* RIGHT LIMB: ANODE (+) O2 */}
          <g transform="translate(518, 62)" filter="url(#voltShadow)">
            <rect x="-6" y="-20" width="12" height="20" rx="2" fill="#e2e8f0" stroke="#64748b" />
            <rect x="-15" y="-13" width="30" height="7" rx="3" fill="#d97706" />
            <rect x="-26" y="0" width="52" height="206" rx="8" fill="url(#elecGlass)" stroke="#64748b" strokeWidth="2" />
            {o2FillPx > 1 && (
              <rect x="-24" y="2" width="48" height={o2FillPx} rx="6" fill="rgba(245, 158, 11, 0.2)" />
            )}
            <rect
              x="-24"
              y={Math.max(4, o2FillPx)}
              width="48"
              height={Math.max(20, 204 - Math.max(4, o2FillPx))}
              rx="6"
              fill="rgba(14, 165, 233, 0.42)"
            />
            {[0, 10, 20, 30, 40, 50].map(m => (
              <line key={m} x1="16" y1={14 + (m / 50) * 164} x2="26" y2={14 + (m / 50) * 164} stroke="#334155" strokeWidth="1.2" className="dark:stroke-slate-300" />
            ))}
            <rect x="-7" y="170" width="14" height="28" rx="2" fill="#cbd5e1" stroke="#475569" />
            <line x1="0" y1="198" x2="0" y2="226" stroke="#dc2626" strokeWidth="4" />
            {metrics.isActive && isRunning && (
              <g>
                {[-5, 3, -1].map((bx, i) => (
                  <circle
                    key={i}
                    cx={bx}
                    cy={166}
                    r={2.5}
                    fill="#fef3c7"
                    className="animate-lab-rise"
                    style={{ animationDelay: `${i * 0.6}s`, animationDuration: '2.0s' }}
                  />
                ))}
              </g>
            )}
            {activeSplintSide === 'o2' && (
              <g transform="translate(0, -32)">
                <line x1="28" y1="-20" x2="0" y2="0" stroke="#92400e" strokeWidth="4" />
                <circle cx="0" cy="0" r="10" fill="#fb923c" />
                <text x="-14" y="-4" textAnchor="end" fill="#b45309" fontSize="11" fontWeight="800">RELIT! O₂</text>
              </g>
            )}
            {showLabels && (
              <>
                <text x="0" y="-28" textAnchor="middle" fill="#b45309" fontSize="11" fontWeight="700" className="dark:fill-amber-300">
                  Anode (+) · O₂
                </text>
                <text x="40" y="110" textAnchor="start" fill="#b45309" fontSize="12" fontFamily="monospace" fontWeight="700" className="dark:fill-amber-300">
                  {metrics.oxygenVolumeMl.toFixed(1)} mL
                </text>
              </>
            )}
          </g>

          {/* BENCHTOP DC POWER SUPPLY */}
          <g transform="translate(296, 294)" filter="url(#voltShadow)">
            <rect x="0" y="0" width="148" height="48" rx="8" fill="#1e293b" stroke="#475569" strokeWidth="1.8" />
            <rect x="12" y="8" width="124" height="30" rx="4" fill="#090d16" stroke="#334155" />
            <text x="74" y="27" textAnchor="middle" fill={metrics.isActive ? '#4ade80' : '#f87171'} fontSize="13" fontFamily="monospace" fontWeight="700">
              {voltage.toFixed(1)}V · {currentAmps.toFixed(1)}A DC
            </text>
          </g>
        </svg>
      )}
    </LabWorkbench>
  );
};

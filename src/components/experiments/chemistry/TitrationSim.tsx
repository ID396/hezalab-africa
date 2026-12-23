/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Droplet,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  FlaskConical,
  Pipette,
  Thermometer
} from 'lucide-react';
import { LabWorkbench, ApparatusItem } from '../../lab/LabWorkbench';
import {
  INSTRUMENT_SPECS,
  applyInstrumentUncertainty,
  calculateStrongAcidBasePH
} from '../../../engines/simulationMath';

interface TitrationPoint {
  volAdded: number;
  pH: number;
}

const MAX_BURETTE_ML = 50;

export const TitrationSim: React.FC = () => {
  const [acidMolarity, setAcidMolarity] = useState<0.05 | 0.1 | 0.15>(0.1);
  const [volAdded, setVolAdded] = useState<number>(0);
  const [flowRate, setFlowRate] = useState<'off' | 'drip' | 'stream'>('off');
  const [stirrerOn, setStirrerOn] = useState<boolean>(true);
  const [inspectorTab, setInspectorTab] = useState<string>('controls');
  const [curveMode, setCurveMode] = useState<'ph' | 'derivative'>('ph');
  const [realisticTolerance, setRealisticTolerance] = useState<boolean>(true);
  const [runSeed, setRunSeed] = useState<number>(1);
  const [history, setHistory] = useState<TitrationPoint[]>([
    { volAdded: 0, pH: calculateStrongAcidBasePH(0, 0.1, 25, 0.1) }
  ]);

  const timerRef = useRef<number | null>(null);
  const volAddedRef = useRef<number>(0);
  const acidMolarityRef = useRef<0.05 | 0.1 | 0.15>(0.1);
  volAddedRef.current = volAdded;
  acidMolarityRef.current = acidMolarity;

  const calculatePH = (vAdded: number, molarity = acidMolarity): number => {
    return calculateStrongAcidBasePH(vAdded, molarity, 25, 0.1);
  };

  const equivalenceVolMl = Number(((25 * acidMolarity) / 0.1).toFixed(1));
  const currentPH = calculatePH(volAdded);
  const displayedPH = applyInstrumentUncertainty(
    currentPH,
    INSTRUMENT_SPECS.phMeter.uncertainty,
    realisticTolerance,
    runSeed,
    Math.round(volAdded * 100)
  );
  const displayedVolMl = applyInstrumentUncertainty(
    volAdded,
    INSTRUMENT_SPECS.burette.uncertainty,
    realisticTolerance && volAdded > 0,
    runSeed,
    Math.round(volAdded * 100) + 17
  );

  const getIndicatorColor = (ph: number) => {
    if (ph < 8.2) return 'rgba(186, 230, 253, 0.38)';
    if (ph < 10.5) return 'rgba(244, 114, 182, 0.56)';
    return 'rgba(219, 39, 119, 0.85)';
  };

  const getMeniscusColor = (ph: number) => {
    if (ph < 8.2) return 'rgba(224, 242, 254, 0.72)';
    if (ph < 10.5) return 'rgba(251, 207, 232, 0.82)';
    return 'rgba(244, 114, 182, 0.9)';
  };

  useEffect(() => {
    if (flowRate === 'off') {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    const interval = flowRate === 'drip' ? 200 : 60;
    const increment = flowRate === 'drip' ? 0.1 : 0.4;

    timerRef.current = window.setInterval(() => {
      const prev = volAddedRef.current;
      if (prev >= MAX_BURETTE_ML) {
        setFlowRate('off');
        return;
      }
      const nextVal = Math.min(MAX_BURETTE_ML, parseFloat((prev + increment).toFixed(2)));
      volAddedRef.current = nextVal;
      const molarity = acidMolarityRef.current;
      const eqVol = (25 * molarity) / 0.1;
      const ph = calculateStrongAcidBasePH(nextVal, molarity, 25, 0.1);
      setVolAdded(nextVal);
      setHistory(h => {
        if (
          h.length === 0 ||
          nextVal - h[h.length - 1].volAdded >= 0.5 ||
          Math.abs(nextVal - eqVol) <= 0.35 ||
          nextVal === MAX_BURETTE_ML
        ) {
          return [...h, { volAdded: nextVal, pH: ph }];
        }
        return h;
      });
      if (nextVal >= MAX_BURETTE_ML) setFlowRate('off');
    }, interval);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [flowRate]);

  const handleSingleDrop = () => {
    if (volAdded >= MAX_BURETTE_ML) return;
    const nextVal = Math.min(MAX_BURETTE_ML, parseFloat((volAdded + 0.1).toFixed(2)));
    setVolAdded(nextVal);
    setHistory(prev => [...prev, { volAdded: nextVal, pH: calculatePH(nextVal) }]);
  };

  const handleReset = (nextMolarity: 0.05 | 0.1 | 0.15 = acidMolarity) => {
    setFlowRate('off');
    setVolAdded(0);
    setRunSeed(s => s + 1);
    setHistory([{ volAdded: 0, pH: calculateStrongAcidBasePH(0, nextMolarity, 25, 0.1) }]);
  };

  const handleSelectMolarity = (nextMolarity: 0.05 | 0.1 | 0.15) => {
    setAcidMolarity(nextMolarity);
    handleReset(nextMolarity);
  };

  const isAtEquivalence = Math.abs(volAdded - equivalenceVolMl) <= 0.25;
  const isOverTitrated = volAdded > equivalenceVolMl + 0.4;

  // Burette remaining liquid (50 mL total)
  const buretteLiquidH = Math.max(0, 178 - (volAdded / MAX_BURETTE_ML) * 168);
  const buretteLiquidTopY = 188 - buretteLiquidH;

  // Conical flask liquid rises smoothly as NaOH is added (25 mL -> 75 mL)
  const fillFraction = Math.min(1, volAdded / MAX_BURETTE_ML);
  const flaskSurfaceY = 48 - fillFraction * 16;

  const shelfContent = (
    <>
      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-0.5">Glassware &amp; Setup</div>
      <ApparatusItem
        icon={<Pipette className="w-4 h-4" />}
        name="50 mL Burette"
        spec={`Dispensed ${displayedVolMl.toFixed(2)} mL`}
        active={flowRate !== 'off'}
        onClick={() => setFlowRate(f => (f === 'off' ? 'drip' : 'off'))}
      />
      <ApparatusItem
        icon={<FlaskConical className="w-4 h-4" />}
        name="Conical Flask"
        spec={`25.0 mL HCl (${acidMolarity.toFixed(2)} M)`}
        active
        onClick={() => setInspectorTab('controls')}
      />
      <ApparatusItem
        icon={<Thermometer className="w-4 h-4" />}
        name="Digital pH Probe"
        spec={`pH ${displayedPH.toFixed(2)}`}
        onClick={() => setInspectorTab('curve')}
      />

      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-2">Reagents on Bench</div>
      <div className="space-y-2 text-[11px]">
        <div className="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-md bg-sky-100 dark:bg-sky-950/60 border border-sky-300 dark:border-sky-800 flex items-center justify-center font-mono text-[10px] font-bold text-sky-700 dark:text-sky-300 shrink-0">
            OH⁻
          </span>
          <div className="min-w-0">
            <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">0.100 M NaOH</div>
            <div className="text-[10px] text-slate-500">Titrant in burette</div>
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-md bg-pink-100 dark:bg-pink-950/60 border border-pink-300 dark:border-pink-800 flex items-center justify-center font-mono text-[10px] font-bold text-pink-700 dark:text-pink-300 shrink-0">
            HPh
          </span>
          <div className="min-w-0">
            <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">Phenolphthalein</div>
            <div className="text-[10px] text-slate-500">Endpoint pH 8.2–10.0</div>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setStirrerOn(s => !s)}
        className={`w-full mt-2 py-2 px-3 rounded-lg text-[11px] font-semibold border transition-colors ${
          stirrerOn
            ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-300 dark:border-teal-800 text-teal-800 dark:text-teal-200'
            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
        }`}
      >
        Magnetic Stirrer: {stirrerOn ? 'ON' : 'OFF'}
      </button>
    </>
  );

  const inspectorContent = inspectorTab === 'controls' ? (
    <div className="space-y-4">
      {/* Dual LCD Meters */}
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">Solution pH</div>
          <div className="mt-0.5 font-mono tabular-nums text-xl font-bold text-sky-400">
            {displayedPH.toFixed(2)}
          </div>
          <div className="text-[10px] text-slate-400 font-mono">
            {realisticTolerance ? `±${INSTRUMENT_SPECS.phMeter.uncertainty} pH` : 'Ideal probe'}
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">NaOH Added</div>
          <div className="mt-0.5 font-mono tabular-nums text-xl font-bold text-teal-400">
            {displayedVolMl.toFixed(2)} <span className="text-[10px] font-normal text-slate-400">mL</span>
          </div>
          <div className="text-[10px] text-slate-300 font-mono">
            Target: {equivalenceVolMl.toFixed(1)} mL {realisticTolerance ? `(±${INSTRUMENT_SPECS.burette.uncertainty})` : ''}
          </div>
        </div>
      </div>

      {/* Variable Isolation: Analyte Concentration */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          Analyte Molarity (25.0 mL HCl)
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {([0.05, 0.1, 0.15] as const).map(m => (
            <button
              key={m}
              type="button"
              onClick={() => handleSelectMolarity(m)}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-mono font-semibold border transition-colors ${
                acidMolarity === m
                  ? 'bg-teal-600 text-white border-transparent'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {m.toFixed(2)} M
            </button>
          ))}
        </div>
      </div>

      {/* Indicator Swatch */}
      <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
        <div>
          <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">Indicator Color</div>
          <div className="text-[10px] text-slate-500">
            {currentPH < 8.2 ? 'Colorless (< 8.2)' : currentPH < 10.5 ? 'Pale Pink (Endpoint)' : 'Deep Fuchsia (> 10.5)'}
          </div>
        </div>
        <span
          className="w-8 h-8 rounded-full border-2 border-slate-300 dark:border-slate-600 shadow-inner transition-colors duration-300"
          style={{ backgroundColor: getIndicatorColor(currentPH) }}
        />
      </div>

      <label className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
        <span>Probe &amp; meniscus tolerance (±0.02 pH, ±0.05 mL)</span>
        <input
          type="checkbox"
          checked={realisticTolerance}
          onChange={e => setRealisticTolerance(e.target.checked)}
          className="accent-teal-600"
        />
      </label>

      {/* Stopcock Controls */}
      <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Burette Stopcock Valve</div>
        <button
          type="button"
          onClick={handleSingleDrop}
          disabled={volAdded >= MAX_BURETTE_ML}
          className="w-full py-2 px-3 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 flex items-center justify-center gap-1.5 disabled:opacity-50"
        >
          <Droplet className="w-3.5 h-3.5 text-sky-500" />
          <span>Dispense +0.1 mL Drop</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setFlowRate(flowRate === 'drip' ? 'off' : 'drip')}
            disabled={volAdded >= MAX_BURETTE_ML}
            className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 ${
              flowRate === 'drip'
                ? 'bg-amber-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {flowRate === 'drip' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>Slow Drip</span>
          </button>

          <button
            type="button"
            onClick={() => setFlowRate(flowRate === 'stream' ? 'off' : 'stream')}
            disabled={volAdded >= MAX_BURETTE_ML}
            className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 ${
              flowRate === 'stream'
                ? 'bg-teal-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {flowRate === 'stream' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>Stream</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleReset()}
          className="w-full py-2 px-3 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Refill Burette &amp; Reset Flask</span>
        </button>
      </div>

      {isAtEquivalence && (
        <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>
            <strong>Endpoint Reached!</strong> {equivalenceVolMl.toFixed(1)} mL NaOH neutralizes 25.0 mL HCl ({acidMolarity.toFixed(2)} M).
          </span>
        </div>
      )}

      {isOverTitrated && (
        <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-[11px] text-rose-900 dark:text-rose-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>
            <strong>Over-titrated:</strong> Excess base pushed pH above 10. Reset and drip slowly near {(equivalenceVolMl - 0.5).toFixed(1)} mL.
          </span>
        </div>
      )}
    </div>
  ) : inspectorTab === 'curve' ? (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {curveMode === 'ph' ? 'Live Titration Curve' : 'First Derivative (ΔpH/ΔV)'}
        </span>
        <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden text-[10px]">
          <button
            type="button"
            onClick={() => setCurveMode('ph')}
            className={`px-2 py-0.5 font-semibold ${
              curveMode === 'ph'
                ? 'bg-teal-600 text-white'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            pH
          </button>
          <button
            type="button"
            onClick={() => setCurveMode('derivative')}
            className={`px-2 py-0.5 font-semibold ${
              curveMode === 'derivative'
                ? 'bg-teal-600 text-white'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            ΔpH/ΔV
          </button>
        </div>
      </div>

      {curveMode === 'ph' ? (
        <svg viewBox="0 0 280 175" className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono">
          {[25, 50, 75, 100, 125].map(y => (
            <line key={y} x1="36" y1={y} x2="262" y2={y} stroke="currentColor" className="text-slate-200 dark:text-slate-800" />
          ))}
          <line x1="36" y1="145" x2="262" y2="145" stroke="#64748b" strokeWidth="1.5" />
          <line x1="36" y1="18" x2="36" y2="145" stroke="#64748b" strokeWidth="1.5" />

          {[0, 7, 14].map(p => (
            <text key={p} x="30" y={148 - (p / 14) * 120} textAnchor="end" fill="#64748b" fontSize="8">
              {p}
            </text>
          ))}
          {[0, 12.5, 25, 37.5, 50].map(v => (
            <text key={v} x={36 + (v / MAX_BURETTE_ML) * 222} y="158" textAnchor="middle" fill="#64748b" fontSize="8">
              {v}
            </text>
          ))}

          {/* Equivalence dashed guideline */}
          <line
            x1={36 + (equivalenceVolMl / MAX_BURETTE_ML) * 222}
            y1="18"
            x2={36 + (equivalenceVolMl / MAX_BURETTE_ML) * 222}
            y2="145"
            stroke="#e11d48"
            strokeWidth="1"
            strokeDasharray="3 3"
          />

          {history.length >= 2 && (
            <path
              d={history.reduce((acc, pt, i) => {
                const sx = 36 + (pt.volAdded / MAX_BURETTE_ML) * 222;
                const sy = 145 - (pt.pH / 14) * 120;
                return i === 0 ? `M ${sx} ${sy}` : `${acc} L ${sx} ${sy}`;
              }, '')}
              fill="none"
              stroke="#0d9488"
              strokeWidth="2.5"
            />
          )}
          <circle
            cx={36 + (volAdded / MAX_BURETTE_ML) * 222}
            cy={145 - (currentPH / 14) * 120}
            r="4.5"
            fill="#e11d48"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 280 175" className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono">
          <line x1="36" y1="145" x2="262" y2="145" stroke="#64748b" strokeWidth="1.5" />
          <line x1="36" y1="18" x2="36" y2="145" stroke="#64748b" strokeWidth="1.5" />
          {[0, 12.5, 25, 37.5, 50].map(v => (
            <text key={v} x={36 + (v / MAX_BURETTE_ML) * 222} y="158" textAnchor="middle" fill="#64748b" fontSize="8">
              {v}
            </text>
          ))}
          <text x="14" y="82" textAnchor="middle" fill="#64748b" fontSize="8" transform="rotate(-90 14 82)">ΔpH/ΔV</text>
          {(() => {
            const slopes: { v: number; d: number }[] = [];
            for (let i = 1; i < history.length; i++) {
              const dv = history[i].volAdded - history[i - 1].volAdded;
              if (dv > 0.01) {
                slopes.push({
                  v: (history[i].volAdded + history[i - 1].volAdded) / 2,
                  d: Math.min(25, Math.abs(history[i].pH - history[i - 1].pH) / dv)
                });
              }
            }
            return slopes.length >= 2 ? (
              <path
                d={slopes.reduce((acc, s, i) => {
                  const sx = 36 + (s.v / MAX_BURETTE_ML) * 222;
                  const sy = 145 - (s.d / 25) * 118;
                  return i === 0 ? `M ${sx} ${sy}` : `${acc} L ${sx} ${sy}`;
                }, '')}
                fill="none"
                stroke="#0284c7"
                strokeWidth="2"
              />
            ) : null;
          })()}
          <line
            x1={36 + (equivalenceVolMl / MAX_BURETTE_ML) * 222}
            y1="18"
            x2={36 + (equivalenceVolMl / MAX_BURETTE_ML) * 222}
            y2="145"
            stroke="#e11d48"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        </svg>
      )}
      <p className="text-[11px] text-slate-500">
        Equivalence point sits vertically at <span className="font-mono font-semibold text-rose-500">V = {equivalenceVolMl.toFixed(1)} mL, pH = 7.00</span>.
      </p>
    </div>
  ) : (
    <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 font-mono text-center">
        HCl(aq) + NaOH(aq) → NaCl(aq) + H₂O(l)
      </div>
      <p>
        At equivalence, moles of added OH⁻ exactly equal initial moles of H⁺ (CₐVₐ = CᵦVᵦ).
      </p>
      <p>
        Stopcock tip can be clicked right on the bench to start or stop dripping. Switch to slow drip after 23.0 mL to capture the sharp vertical pH jump.
      </p>
    </div>
  );

  return (
    <LabWorkbench
      stageTitle="Acid–Base Titration Station"
      stageSubtitle="HCl + NaOH · Phenolphthalein"
      statusLabel={
        isAtEquivalence
          ? 'Equivalence reached (pH 7.00)'
          : isOverTitrated
            ? 'Over-titrated'
            : flowRate !== 'off'
              ? `Dispensing (${flowRate})`
              : `pH ${displayedPH.toFixed(2)}`
      }
      statusTone={isAtEquivalence ? 'nominal' : isOverTitrated ? 'warning' : flowRate !== 'off' ? 'active' : 'idle'}
      shelfTitle="Reagents & Glassware"
      shelfContent={shelfContent}
      inspectorTabs={[
        { id: 'controls', label: 'Controls' },
        { id: 'curve', label: 'pH Curve' },
        { id: 'notes', label: 'Reaction' }
      ]}
      activeInspectorTab={inspectorTab}
      onInspectorTabChange={setInspectorTab}
      inspectorContent={inspectorContent}
      toolbarActions={
        <>
          <button
            type="button"
            onClick={handleSingleDrop}
            disabled={volAdded >= MAX_BURETTE_ML}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 flex items-center gap-1 whitespace-nowrap"
          >
            <Droplet className="w-3.5 h-3.5 text-sky-500" />
            <span>+0.1 mL</span>
          </button>
          <button
            type="button"
            onClick={() => setFlowRate(f => (f === 'drip' ? 'off' : 'drip'))}
            disabled={volAdded >= MAX_BURETTE_ML}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 whitespace-nowrap ${
              flowRate === 'drip' ? 'bg-amber-600 text-white' : 'bg-teal-600 text-white hover:bg-teal-500'
            } disabled:opacity-45`}
          >
            {flowRate === 'drip' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{flowRate === 'drip' ? 'Pause' : 'Drip'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleReset()}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Reset burette"
            aria-label="Reset burette"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </>
      }
    >
      {({ showLabels }) => (
        <svg viewBox="0 0 700 400" className="w-full h-full max-w-[720px] select-none">
          <defs>
            <linearGradient id="steelRod" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#64748b" />
              <stop offset="40%" stopColor="#cbd5e1" />
              <stop offset="70%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
            <linearGradient id="ironBase" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
            <linearGradient id="glassTube" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
              <stop offset="22%" stopColor="#ffffff" stopOpacity="0.1" />
              <stop offset="80%" stopColor="#94a3b8" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.32" />
            </linearGradient>
            <linearGradient id="stirrerTop" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
            <filter id="chemShadow" x="-15%" y="-15%" width="130%" height="140%">
              <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#0f172a" floodOpacity="0.22" />
            </filter>
          </defs>

          {/* Benchtop Contact Shadow */}
          <ellipse cx="340" cy="364" rx="185" ry="12" fill="#0f172a" opacity="0.16" />

          {/* 1. RETORT STAND (Cast-iron Base + Brushed Steel Rod + Double Clamps) */}
          <g filter="url(#chemShadow)">
            <rect x="175" y="348" width="320" height="16" rx="4" fill="url(#ironBase)" />
            <rect x="206" y="18" width="12" height="334" rx="2" fill="url(#steelRod)" />
            <circle cx="212" cy="18" r="7" fill="#64748b" />
            {/* Upper Bosshead & Clamp */}
            <rect x="200" y="96" width="24" height="18" rx="3" fill="#334155" />
            <rect x="220" y="101" width="102" height="8" fill="url(#steelRod)" />
            <rect x="318" y="94" width="18" height="22" rx="4" fill="#475569" stroke="#1e293b" />
            {/* Lower Clamp */}
            <rect x="200" y="196" width="24" height="18" rx="3" fill="#334155" />
            <rect x="220" y="201" width="102" height="8" fill="url(#steelRod)" />
            <rect x="318" y="194" width="18" height="22" rx="4" fill="#475569" stroke="#1e293b" />
          </g>

          {/* 2. MAGNETIC STIRRER HOTPLATE */}
          <g transform="translate(260, 316)" filter="url(#chemShadow)">
            <rect x="0" y="10" width="160" height="28" rx="6" fill="#334155" stroke="#1e293b" />
            <rect x="6" y="0" width="148" height="12" rx="4" fill="url(#stirrerTop)" stroke="#94a3b8" />
            <circle cx="28" cy="24" r="6" fill={stirrerOn ? '#22c55e' : '#64748b'} />
            <text x="42" y="27" fill="#e2e8f0" fontSize="8" fontFamily="monospace">
              STIR {stirrerOn ? '600 RPM' : 'OFF'}
            </text>
            <circle cx="136" cy="24" r="7" fill="#1e293b" stroke="#94a3b8" />
          </g>

          {/* 3. GRADUATED 50 mL BOROSILICATE BURETTE */}
          <g transform="translate(340, 26)">
            {/* Flared Top Rim */}
            <ellipse cx="0" cy="0" rx="14" ry="4" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
            {/* Glass Cylinder */}
            <rect x="-11" y="0" width="22" height="190" rx="2" fill="url(#glassTube)" stroke="#94a3b8" strokeWidth="1.5" />

            {/* NaOH Liquid Column */}
            <rect
              x="-9.5"
              y={buretteLiquidTopY}
              width="19"
              height={buretteLiquidH}
              fill="rgba(56, 189, 248, 0.42)"
            />
            {/* Concave Meniscus */}
            <path
              d={`M -9.5 ${buretteLiquidTopY} Q 0 ${buretteLiquidTopY + 5} 9.5 ${buretteLiquidTopY}`}
              fill="none"
              stroke="#0284c7"
              strokeWidth="1.5"
            />

            {/* Crisp Graduations 0–50 mL */}
            {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50].map(mark => {
              const my = 12 + (mark / 50) * 168;
              const isMajor = mark % 10 === 0;
              return (
                <g key={mark} transform={`translate(0, ${my})`}>
                  <line x1="-11" y1="0" x2={isMajor ? '-2' : '-6'} y2="0" stroke="#334155" strokeWidth={isMajor ? '1.1' : '0.8'} className="dark:stroke-slate-300" />
                  {isMajor && (
                    <text x="-15" y="3" textAnchor="end" fill="#475569" fontSize="8" fontFamily="monospace" className="dark:fill-slate-300">
                      {mark}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Clickable PTFE Stopcock Valve */}
            <g
              transform="translate(0, 196)"
              className="cursor-pointer"
              onClick={() => setFlowRate(f => (f === 'off' ? 'drip' : 'off'))}
            >
              <rect x="-5" y="-6" width="10" height="12" fill="#e2e8f0" stroke="#64748b" />
              <g transform={`rotate(${flowRate !== 'off' ? 0 : 90})`} style={{ transition: 'transform 160ms ease-out' }}>
                <rect x="-4" y="-12" width="8" height="24" rx="3" fill={flowRate !== 'off' ? '#0d9488' : '#0284c7'} stroke="#0f172a" strokeWidth="1" />
              </g>
              <circle cx="0" cy="0" r="3" fill="#ffffff" />
            </g>

            {/* Tapered Glass Jet Tip */}
            <polygon points="-4,202 4,202 1.2,218 -1.2,218" fill="rgba(255,255,255,0.5)" stroke="#64748b" strokeWidth="1.2" />

            {/* Falling Droplet Animation */}
            {flowRate !== 'off' && (
              <g transform="translate(0, 220)">
                <ellipse cx="0" cy="4" rx="2.8" ry="4" fill="#38bdf8" className="animate-lab-drop" style={{ animationDuration: flowRate === 'stream' ? '0.32s' : '0.68s' }} />
                {flowRate === 'stream' && (
                  <ellipse cx="0" cy="18" rx="2.5" ry="5" fill="#38bdf8" className="animate-lab-drop" style={{ animationDuration: '0.32s', animationDelay: '0.16s' }} />
                )}
              </g>
            )}

            {showLabels && (
              <text x="20" y="54" fill="#475569" fontSize="10" fontWeight="600" className="dark:fill-slate-300">
                0.100 M NaOH
              </text>
            )}
          </g>

          {/* 4. 250 mL ERLENMEYER CONICAL FLASK */}
          <g transform="translate(340, 248)">
            {/* Back Glass Neck */}
            <path
              d="M -16 0 L -16 14 L -52 60 Q -55 68 -44 68 L 44 68 Q 55 68 52 60 L 16 14 L 16 0"
              fill="rgba(255,255,255,0.22)"
              stroke="#64748b"
              strokeWidth="2"
            />
            {/* Liquid inside Flask */}
            <path
              d={`M ${-22 - (68 - flaskSurfaceY) * 0.52} ${flaskSurfaceY} L -50 61 Q -52 66 -43 66 L 43 66 Q 52 66 50 61 L ${22 + (68 - flaskSurfaceY) * 0.52} ${flaskSurfaceY} Z`}
              fill={getIndicatorColor(currentPH)}
              style={{ transition: 'fill 320ms ease' }}
            />
            {/* Liquid Surface Ellipse */}
            <ellipse
              cx="0"
              cy={flaskSurfaceY}
              rx={22 + (68 - flaskSurfaceY) * 0.5}
              ry="4.5"
              fill={getMeniscusColor(currentPH)}
              style={{ transition: 'fill 320ms ease' }}
            />
            {/* Animated Impact Ripple */}
            {flowRate !== 'off' && (
              <ellipse cx="0" cy={flaskSurfaceY} rx="11" ry="2.5" fill="none" stroke="#ffffff" strokeWidth="1.2" className="animate-lab-ripple" />
            )}
            {/* Magnetic Stir Bar */}
            {stirrerOn && (
              <rect x="-12" y="59" width="24" height="5" rx="2.5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.8" />
            )}
            {/* Glass Specular Reflection Streak */}
            <path d="M -10 18 L -38 56" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" opacity="0.45" />
            {/* Flared Mouth */}
            <ellipse cx="0" cy="0" rx="18" ry="4" fill="rgba(255,255,255,0.3)" stroke="#64748b" strokeWidth="1.8" />

            {showLabels && (
              <text x="0" y="54" textAnchor="middle" fill="#0f172a" fontSize="9.5" fontWeight="700" opacity="0.72">
                HCl + HPh
              </text>
            )}
          </g>

          {/* 5. BENCHTOP DIGITAL pH METER & PROBE */}
          <g transform="translate(475, 166)" filter="url(#chemShadow)">
            {/* Probe Cable */}
            <path d="M 4 50 C -35 50, -90 42, -108 118" fill="none" stroke="#0f172a" strokeWidth="3" />
            {/* Meter Body */}
            <rect x="0" y="0" width="122" height="106" rx="10" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
            <text x="61" y="20" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontWeight="700" letterSpacing="1">
              DIGITAL pH METER
            </text>
            <rect x="12" y="28" width="98" height="44" rx="5" fill="#082f49" stroke="#0284c7" strokeWidth="1.2" />
            <text x="102" y="56" textAnchor="end" fill="#38bdf8" fontSize="22" fontFamily="monospace" fontWeight="700">
              {currentPH.toFixed(2)}
            </text>
            <text x="18" y="66" fill="#7dd3fc" fontSize="8" fontFamily="monospace">25.0 °C</text>
            <text x="61" y="88" textAnchor="middle" fill="#cbd5e1" fontSize="9" fontFamily="monospace">
              {currentPH < 7 ? 'ACIDIC' : currentPH === 7 ? 'NEUTRAL' : 'ALKALINE'}
            </text>
          </g>

          {/* Glass pH Electrode Tip dipping into Flask */}
          <rect x="364" y="274" width="5" height="36" rx="2" fill="#0ea5e9" stroke="#0369a1" strokeWidth="0.8" />
        </svg>
      )}
    </LabWorkbench>
  );
};

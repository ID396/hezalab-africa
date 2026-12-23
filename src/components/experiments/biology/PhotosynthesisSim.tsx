/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Sun, Plus, RotateCcw, Sprout, Thermometer, Beaker, AlertTriangle } from 'lucide-react';
import { LabWorkbench, ApparatusItem, InspectorSlider } from '../../lab/LabWorkbench';
import { INSTRUMENT_SPECS, applyInstrumentUncertainty } from '../../../engines/simulationMath';

export interface PhotosynthesisMetrics {
  isValid: boolean;
  isDenatured: boolean;
  relativeLightIntensity: number;
  bubblesPerMinute: number;
  limitingFactor: 'Light Intensity' | 'CO₂ Concentration' | 'Temperature';
  warning?: string;
}

export function calculatePhotosynthesisRate(
  lampDistanceCm: number,
  co2Percent: number,
  temperatureC: number
): PhotosynthesisMetrics {
  if (
    !Number.isFinite(lampDistanceCm) ||
    !Number.isFinite(co2Percent) ||
    !Number.isFinite(temperatureC) ||
    lampDistanceCm <= 0 ||
    co2Percent < 0 ||
    temperatureC <= 0
  ) {
    return {
      isValid: false,
      isDenatured: false,
      relativeLightIntensity: 0,
      bubblesPerMinute: 0,
      limitingFactor: 'Temperature',
      warning: 'Invalid range: lamp distance must be > 0 cm, CO₂ ≥ 0%, and liquid water > 0°C.'
    };
  }

  const clampedDistance = Math.max(10, Math.min(60, lampDistanceCm));
  const relativeLightIntensity = Math.pow(10 / clampedDistance, 2) * 100;

  const lightFactor = relativeLightIntensity / (relativeLightIntensity + 18);
  const co2Factor = (co2Percent + 0.05) / (co2Percent + 0.25);
  const isDenatured = temperatureC > 42;
  const tempFactor = isDenatured
    ? 0.08
    : Math.max(0.1, Math.exp(-Math.pow(temperatureC - 28, 2) / 180));

  const minFactor = Math.min(lightFactor, co2Factor, tempFactor);
  const limitingFactor: PhotosynthesisMetrics['limitingFactor'] =
    minFactor === lightFactor
      ? 'Light Intensity'
      : minFactor === co2Factor
        ? 'CO₂ Concentration'
        : 'Temperature';

  const maxRate = 90;
  const bubblesPerMinute = Math.round(maxRate * lightFactor * co2Factor * tempFactor);

  return {
    isValid: true,
    isDenatured,
    relativeLightIntensity,
    bubblesPerMinute,
    limitingFactor,
    warning: isDenatured
      ? 'Enzyme denaturation (> 42°C): Photosynthetic proteins lose tertiary structure.'
      : undefined
  };
}

interface LoggedPhotoPoint {
  distanceCm: number;
  intensityPct: number;
  co2Pct: number;
  bubblesPerMin: number;
}

export const PhotosynthesisSim: React.FC = () => {
  const [lampDistanceCm, setLampDistanceCm] = useState<number>(20);
  const [co2Percent, setCo2Percent] = useState<number>(0.5);
  const [temperatureC, setTemperatureC] = useState<number>(25);
  const [inspectorTab, setInspectorTab] = useState<string>('controls');
  const [curveAxis, setCurveAxis] = useState<'distance' | 'intensity'>('distance');
  const [realisticTolerance, setRealisticTolerance] = useState<boolean>(true);
  const [runSeed, setRunSeed] = useState<number>(1);
  const [loggedPoints, setLoggedPoints] = useState<LoggedPhotoPoint[]>([
    { distanceCm: 10, intensityPct: 100, co2Pct: 0.5, bubblesPerMin: 56 },
    { distanceCm: 20, intensityPct: 25, co2Pct: 0.5, bubblesPerMin: 39 },
    { distanceCm: 40, intensityPct: 6.3, co2Pct: 0.5, bubblesPerMin: 17 }
  ]);

  const metrics = calculatePhotosynthesisRate(lampDistanceCm, co2Percent, temperatureC);
  const measuredBubbles = Math.max(
    0,
    Math.round(
      applyInstrumentUncertainty(
        metrics.bubblesPerMinute,
        INSTRUMENT_SPECS.bubbleCounter.uncertainty,
        realisticTolerance,
        runSeed,
        lampDistanceCm + temperatureC
      )
    )
  );
  const lampX = 285 + ((lampDistanceCm - 10) / 50) * 320;
  const visibleBubbleCount = Math.min(8, Math.max(1, Math.round(metrics.bubblesPerMinute / 9)));
  const bubbleAnimDuration = Math.max(0.8, 3.2 - metrics.bubblesPerMinute / 32);

  const handleLogPoint = () => {
    const next: LoggedPhotoPoint = {
      distanceCm: lampDistanceCm,
      intensityPct: Number(metrics.relativeLightIntensity.toFixed(1)),
      co2Pct: co2Percent,
      bubblesPerMin: measuredBubbles
    };
    setLoggedPoints(prev =>
      [...prev.filter(p => !(p.distanceCm === next.distanceCm && p.co2Pct === next.co2Pct)), next]
        .sort((a, b) => a.distanceCm - b.distanceCm)
    );
  };

  const handleReset = () => {
    setLampDistanceCm(20);
    setCo2Percent(0.5);
    setTemperatureC(25);
    setRunSeed(s => s + 1);
    setLoggedPoints([
      { distanceCm: 10, intensityPct: 100, co2Pct: 0.5, bubblesPerMin: 56 },
      { distanceCm: 20, intensityPct: 25, co2Pct: 0.5, bubblesPerMin: 39 },
      { distanceCm: 40, intensityPct: 6.3, co2Pct: 0.5, bubblesPerMin: 17 }
    ]);
  };

  const shelfContent = (
    <>
      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-0.5">Bench Apparatus</div>
      <ApparatusItem
        icon={<Sprout className="w-4 h-4" />}
        name="Cabomba Pondweed"
        spec={`${metrics.bubblesPerMinute} O₂ bub/min`}
        active
        onClick={() => setInspectorTab('controls')}
      />
      <ApparatusItem
        icon={<Sun className="w-4 h-4" />}
        name="100W Halogen Lamp"
        spec={`d = ${lampDistanceCm} cm`}
        onClick={() => setInspectorTab('controls')}
      />
      <ApparatusItem
        icon={<Thermometer className="w-4 h-4" />}
        name="Water Bath Temp"
        spec={`${temperatureC} °C`}
        onClick={() => setInspectorTab('controls')}
      />

      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-2">CO₂ Enrichment (NaHCO₃)</div>
      <div className="grid grid-cols-2 gap-1.5">
        {[
          { val: 0, label: '0.0%' },
          { val: 0.2, label: '0.2%' },
          { val: 0.5, label: '0.5%' },
          { val: 1.0, label: '1.0%' }
        ].map(opt => (
          <button
            key={opt.val}
            type="button"
            onClick={() => setCo2Percent(opt.val)}
            className={`py-2 px-2 rounded-lg text-[11px] font-mono font-semibold border transition-colors flex items-center justify-center gap-1 ${
              co2Percent === opt.val
                ? 'bg-emerald-600 text-white border-transparent'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Beaker className="w-3 h-3" /> {opt.label}
          </button>
        ))}
      </div>
    </>
  );

  const inspectorContent = inspectorTab === 'controls' ? (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">O₂ Bubble Rate</div>
          <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-emerald-400">
            {measuredBubbles} <span className="text-[10px] font-normal text-slate-400">/min</span>
          </div>
          <div className="text-[10px] text-slate-400 font-mono">
            {realisticTolerance ? `±${INSTRUMENT_SPECS.bubbleCounter.uncertainty} bub/min` : 'Ideal counter'}
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">Light Intensity</div>
          <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-amber-400">
            {metrics.relativeLightIntensity.toFixed(1)}%
          </div>
          <div className="text-[10px] text-slate-400 font-mono">100·(10/d)²</div>
        </div>
      </div>

      {metrics.warning && (
        <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[11px] text-rose-900 dark:text-rose-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{metrics.warning}</span>
        </div>
      )}

      <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-[11px] text-emerald-900 dark:text-emerald-200">
        Limiting factor: <strong>{metrics.limitingFactor}</strong>
      </div>

      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-4">
        <InspectorSlider
          label="Lamp Distance (d)"
          ariaLabel="Lamp distance in centimeters"
          value={lampDistanceCm}
          displayValue={`${lampDistanceCm} cm`}
          min={10}
          max={60}
          step={5}
          ticks={['10 cm', '35 cm', '60 cm']}
          accentClass="accent-amber-500"
          onChange={setLampDistanceCm}
        />

        <InspectorSlider
          label="Water Temperature"
          ariaLabel="Water temperature in degrees Celsius"
          value={temperatureC}
          displayValue={`${temperatureC}°C`}
          min={10}
          max={45}
          step={1}
          ticks={['10°C', '28°C opt', '45°C']}
          accentClass="accent-emerald-600"
          onChange={setTemperatureC}
        />

        <label className="block space-y-1 text-xs">
          <span className="font-medium text-slate-700 dark:text-slate-300">NaHCO₃ (CO₂ Source)</span>
          <select
            value={co2Percent}
            onChange={e => setCo2Percent(Number(e.target.value))}
            className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs"
          >
            <option value={0}>0.0% (Distilled Water)</option>
            <option value={0.2}>0.2% NaHCO₃ (Low CO₂)</option>
            <option value={0.5}>0.5% NaHCO₃ (Standard)</option>
            <option value={1.0}>1.0% NaHCO₃ (Saturated CO₂)</option>
          </select>
        </label>

        <label className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
          <span>Stopwatch counting jitter (±1 bub/min)</span>
          <input
            type="checkbox"
            checked={realisticTolerance}
            onChange={e => setRealisticTolerance(e.target.checked)}
            className="accent-emerald-600"
          />
        </label>
      </div>

      <button
        type="button"
        onClick={handleLogPoint}
        className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center gap-1.5"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Record Rate Measurement</span>
      </button>
    </div>
  ) : inspectorTab === 'data' ? (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {curveAxis === 'distance' ? 'Rate vs. Distance (d)' : 'Rate vs. Light Intensity (1/d²)'}
        </span>
        <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden text-[10px]">
          <button
            type="button"
            onClick={() => setCurveAxis('distance')}
            className={`px-2 py-0.5 font-semibold ${
              curveAxis === 'distance'
                ? 'bg-emerald-600 text-white'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            d (cm)
          </button>
          <button
            type="button"
            onClick={() => setCurveAxis('intensity')}
            className={`px-2 py-0.5 font-semibold ${
              curveAxis === 'intensity'
                ? 'bg-emerald-600 text-white'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            1/d² (%)
          </button>
        </div>
      </div>

      {/* Live Rate SVG Chart */}
      <svg viewBox="0 0 280 155" className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono">
        <line x1="36" y1="128" x2="262" y2="128" stroke="#64748b" strokeWidth="1.5" />
        <line x1="36" y1="16" x2="36" y2="128" stroke="#64748b" strokeWidth="1.5" />
        <text x="150" y="147" textAnchor="middle" fill="#64748b" fontSize="9">
          {curveAxis === 'distance' ? 'Lamp Distance (10–60 cm)' : 'Relative Intensity 1/d² (0–100%)'}
        </text>
        <text x="12" y="72" textAnchor="middle" fill="#64748b" fontSize="8" transform="rotate(-90 12 72)">O₂/min</text>
        {(() => {
          const sorted = [...loggedPoints].sort((a, b) =>
            curveAxis === 'distance' ? a.distanceCm - b.distanceCm : a.intensityPct - b.intensityPct
          );
          const xOf = (pt: { distanceCm: number; intensityPct: number }) =>
            curveAxis === 'distance'
              ? 36 + ((pt.distanceCm - 10) / 50) * 220
              : 36 + (pt.intensityPct / 100) * 220;
          return (
            <>
              {sorted.length >= 2 && (
                <path
                  d={sorted.reduce((acc, pt, i) => {
                    const x = xOf(pt);
                    const y = 128 - (pt.bubblesPerMin / 90) * 105;
                    return i === 0 ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
                  }, '')}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2"
                />
              )}
              {sorted.map((pt, i) => (
                <circle
                  key={i}
                  cx={xOf(pt)}
                  cy={128 - (pt.bubblesPerMin / 90) * 105}
                  r="4"
                  fill="#10b981"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              ))}
              <circle
                cx={xOf({ distanceCm: lampDistanceCm, intensityPct: metrics.relativeLightIntensity })}
                cy={128 - (measuredBubbles / 90) * 105}
                r="5"
                fill="#f59e0b"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            </>
          );
        })()}
      </svg>

      <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-lg">
        <table className="w-full text-left text-[11px] font-mono tabular-nums">
          <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 border-b border-slate-200 dark:border-slate-700">
            <tr>
              <th className="py-1.5 px-2">Dist</th>
              <th className="py-1.5 px-2">1/d²</th>
              <th className="py-1.5 px-2">CO₂</th>
              <th className="py-1.5 px-2 text-right">O₂/min</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loggedPoints.map((pt, idx) => (
              <tr key={idx}>
                <td className="py-1.5 px-2 font-semibold">{pt.distanceCm} cm</td>
                <td className="py-1.5 px-2 text-amber-600 dark:text-amber-400">{pt.intensityPct}%</td>
                <td className="py-1.5 px-2">{pt.co2Pct}%</td>
                <td className="py-1.5 px-2 text-right font-bold text-emerald-600 dark:text-emerald-400">{pt.bubblesPerMin}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  ) : (
    <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 font-mono text-[11px] text-center">
        6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂
      </div>
      <p>
        Light intensity follows the inverse-square law (I ∝ 1/d²). Doubling lamp distance from 10 cm to 20 cm reduces light intensity to one quarter.
      </p>
      <p>
        Enzymes peak near 28°C and denature rapidly above 40°C, halting oxygen evolution regardless of light or CO₂.
      </p>
    </div>
  );

  return (
    <LabWorkbench
      stageTitle="Cabomba Pondweed Bench"
      stageSubtitle="6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂"
      statusLabel={`${measuredBubbles} O₂ bubbles/min · ${metrics.limitingFactor}`}
      statusTone={!metrics.isValid || metrics.isDenatured ? 'warning' : 'nominal'}
      shelfTitle="Biology Kit"
      shelfContent={shelfContent}
      inspectorTabs={[
        { id: 'controls', label: 'Controls' },
        { id: 'data', label: 'Rate Curve' },
        { id: 'notes', label: 'Theory' }
      ]}
      activeInspectorTab={inspectorTab}
      onInspectorTabChange={setInspectorTab}
      inspectorContent={inspectorContent}
      toolbarActions={
        <>
          <button
            type="button"
            onClick={handleLogPoint}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Rate</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Reset experiment"
            aria-label="Reset experiment"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </>
      }
    >
      {({ showLabels }) => (
        <svg viewBox="0 0 740 400" className="w-full h-full max-w-[760px] select-none">
          <defs>
            <linearGradient id="photoWater" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0.34" />
            </linearGradient>
            <linearGradient id="lampBeam" x1="1" y1="0.5" x2="0" y2="0.5">
              <stop offset="0%" stopColor="#fef08a" stopOpacity={Math.min(0.65, 0.14 + metrics.relativeLightIntensity / 190)} />
              <stop offset="100%" stopColor="#fde047" stopOpacity="0.02" />
            </linearGradient>
            <filter id="bioShadow" x="-15%" y="-15%" width="130%" height="140%">
              <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#0f172a" floodOpacity="0.2" />
            </filter>
          </defs>

          {/* Bench Shadow */}
          <ellipse cx="370" cy="350" rx="300" ry="12" fill="#0f172a" opacity="0.14" />

          {/* Volumetric Light Cone (Inverse-square opacity) */}
          <polygon points={`${lampX - 24},195 232,148 232,312`} fill="url(#lampBeam)" />

          {/* Calibrated Steel Meter Rule on Bench */}
          <rect x="235" y="330" width="420" height="18" rx="3" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
          {[10, 20, 30, 40, 50, 60].map(cm => {
            const rx = 285 + ((cm - 10) / 50) * 320;
            return (
              <g key={cm} transform={`translate(${rx}, 330)`}>
                <line x1="0" y1="0" x2="0" y2="8" stroke="#334155" strokeWidth="1.4" />
                <text x="0" y="34" textAnchor="middle" fill="#475569" fontSize="10" fontFamily="monospace" className="dark:fill-slate-300">
                  {cm} cm
                </text>
              </g>
            );
          })}

          {/* 1. BOROSILICATE WATER BEAKER + INVERTED FUNNEL + CABOMBA */}
          <g transform="translate(155, 134)" filter="url(#bioShadow)">
            {/* Beaker Liquid */}
            <rect x="-72" y="16" width="144" height="196" rx="10" fill="url(#photoWater)" />
            <ellipse cx="0" cy="16" rx="72" ry="8" fill="#e0f2fe" fillOpacity="0.7" stroke="#0284c7" strokeOpacity="0.4" />
            {/* Beaker Glass Wall */}
            <path d="M -74 0 L -74 202 Q -74 214 -60 214 L 60 214 Q 74 214 74 202 L 74 0" fill="none" stroke="#64748b" strokeWidth="2.5" />
            {/* Specular highlight */}
            <path d="M -62 24 L -62 198" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" opacity="0.5" />

            {/* Inverted Collecting Tube (Graduated) */}
            <rect x="-15" y="-66" width="30" height="148" rx="6" fill="rgba(186, 230, 253, 0.35)" stroke="#64748b" strokeWidth="1.8" />
            {/* Collected O2 Gas Pocket */}
            <rect x="-13" y="-64" width="26" height={Math.min(54, 10 + metrics.bubblesPerMinute * 0.55)} rx="4" fill="#ecfdf5" fillOpacity="0.82" />
            {/* Inverted Glass Funnel */}
            <polygon points="-46,192 46,192 15,82 -15,82" fill="rgba(255,255,255,0.22)" stroke="#64748b" strokeWidth="1.8" />

            {/* Cabomba Aquatic Pondweed Sprig */}
            <g stroke="#15803d" strokeLinecap="round">
              <line x1="0" y1="196" x2="0" y2="108" strokeWidth="4" />
              {[184, 168, 152, 136, 122].map((ly, i) => (
                <g key={ly}>
                  <path d={`M 0 ${ly} Q -18 ${ly - 8} -24 ${ly - 16}`} fill="none" stroke={i % 2 === 0 ? '#16a34a' : '#22c55e'} strokeWidth="3.5" />
                  <path d={`M 0 ${ly - 4} Q 18 ${ly - 12} 24 ${ly - 20}`} fill="none" stroke={i % 2 === 0 ? '#22c55e' : '#16a34a'} strokeWidth="3.5" />
                </g>
              ))}
            </g>

            {/* Animated Rising O2 Bubbles */}
            {Array.from({ length: visibleBubbleCount }).map((_, idx) => (
              <circle
                key={idx}
                cx={(idx % 2 === 0 ? -4 : 4)}
                cy={80}
                r={3}
                fill="#ffffff"
                stroke="#10b981"
                strokeWidth="0.9"
                className="animate-lab-rise"
                style={{
                  animationDuration: `${bubbleAnimDuration}s`,
                  animationDelay: `${idx * (bubbleAnimDuration / visibleBubbleCount)}s`
                }}
              />
            ))}

            {/* Small thermometer clipped inside beaker */}
            <rect x="46" y="18" width="8" height="110" rx="4" fill="#f8fafc" stroke="#64748b" />
            <rect x="48" y={118 - ((temperatureC - 10) / 35) * 80} width="4" height={((temperatureC - 10) / 35) * 80} rx="2" fill="#dc2626" />

            {showLabels && (
              <>
                <text x="0" y="-76" textAnchor="middle" fill="#047857" fontSize="11" fontWeight="700" className="dark:fill-emerald-300">
                  O₂ Gas ({metrics.bubblesPerMinute}/min)
                </text>
                <text x="0" y="232" textAnchor="middle" fill="#475569" fontSize="10.5" fontWeight="600" className="dark:fill-slate-300">
                  {temperatureC}°C · {co2Percent}% NaHCO₃
                </text>
              </>
            )}
          </g>

          {/* 2. MOVABLE ARTICULATED HALOGEN LAMP */}
          <g transform={`translate(${lampX}, 195)`} filter="url(#bioShadow)" style={{ transition: 'transform 160ms ease-out' }}>
            {/* Base */}
            <rect x="-26" y="122" width="52" height="14" rx="4" fill="#334155" />
            {/* Stand Neck */}
            <rect x="-6" y="14" width="12" height="112" rx="3" fill="#475569" />
            {/* Lamp Housing */}
            <path d="M 18 -26 L -22 -18 L -22 18 L 18 26 Z" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
            <ellipse cx="-22" cy="0" rx="7" ry="18" fill="#fef08a" stroke="#f59e0b" strokeWidth="2" />
            {showLabels && (
              <text x="0" y="-36" textAnchor="middle" fill="#b45309" fontSize="10.5" fontFamily="monospace" fontWeight="700" className="dark:fill-amber-300">
                100W Lamp ({lampDistanceCm} cm)
              </text>
            )}
          </g>
        </svg>
      )}
    </LabWorkbench>
  );
};

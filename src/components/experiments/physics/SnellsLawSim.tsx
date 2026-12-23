/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Plus, RotateCcw, CheckCircle2, Layers, Sun, Lightbulb } from 'lucide-react';
import { LabWorkbench, ApparatusItem, InspectorSlider } from '../../lab/LabWorkbench';

interface MediumOption {
  id: string;
  name: string;
  n: number;
  fill: string;
  tint: string;
}

const MEDIA: MediumOption[] = [
  { id: 'air', name: 'Air', n: 1.0, fill: '#0b1222', tint: 'rgba(148, 163, 184, 0.08)' },
  { id: 'water', name: 'Water', n: 1.33, fill: '#082f49', tint: 'rgba(14, 165, 233, 0.34)' },
  { id: 'acrylic', name: 'Acrylic Block', n: 1.49, fill: '#134e4a', tint: 'rgba(45, 212, 191, 0.3)' },
  { id: 'crown-glass', name: 'Crown Glass', n: 1.52, fill: '#1e3a8a', tint: 'rgba(96, 165, 250, 0.34)' },
  { id: 'flint-glass', name: 'Flint Glass', n: 1.66, fill: '#312e81', tint: 'rgba(129, 140, 248, 0.36)' },
  { id: 'diamond', name: 'Diamond', n: 2.42, fill: '#4c1d95', tint: 'rgba(192, 132, 252, 0.4)' }
];

export interface RefractionResult {
  isValid: boolean;
  refractedAngleDeg: number | null;
  isTotalInternalReflection: boolean;
  criticalAngleDeg: number | null;
  sinTheta1: number;
  sinTheta2: number | null;
  warning?: string;
}

export function calculateSnellsRefraction(
  n1: number,
  n2: number,
  incidentAngleDeg: number
): RefractionResult {
  if (
    !Number.isFinite(n1) ||
    !Number.isFinite(n2) ||
    !Number.isFinite(incidentAngleDeg) ||
    n1 < 1.0 ||
    n2 < 1.0 ||
    incidentAngleDeg < 0 ||
    incidentAngleDeg >= 90
  ) {
    return {
      isValid: false,
      refractedAngleDeg: null,
      isTotalInternalReflection: false,
      criticalAngleDeg: null,
      sinTheta1: 0,
      sinTheta2: null,
      warning: 'Physically invalid optical input: require n₁, n₂ ≥ 1.00 and 0° ≤ θ₁ < 90°.'
    };
  }
  const rad1 = (incidentAngleDeg * Math.PI) / 180;
  const sin1 = Math.sin(rad1);
  const sin2 = (n1 * sin1) / n2;
  const criticalAngleDeg = n1 > n2 ? (Math.asin(n2 / n1) * 180) / Math.PI : null;

  if (sin2 > 1) {
    return {
      isValid: true,
      refractedAngleDeg: null,
      isTotalInternalReflection: true,
      criticalAngleDeg,
      sinTheta1: sin1,
      sinTheta2: null
    };
  }

  const refractedAngleDeg = (Math.asin(sin2) * 180) / Math.PI;
  return {
    isValid: true,
    refractedAngleDeg,
    isTotalInternalReflection: false,
    criticalAngleDeg,
    sinTheta1: sin1,
    sinTheta2: sin2
  };
}

interface LoggedRayPoint {
  medium1: string;
  medium2: string;
  theta1: number;
  theta2: string;
  n1Sin1: number;
  n2Sin2: string;
}

export const SnellsLawSim: React.FC = () => {
  const [medium1Id, setMedium1Id] = useState<string>('air');
  const [medium2Id, setMedium2Id] = useState<string>('crown-glass');
  const [incidentAngle, setIncidentAngle] = useState<number>(35);
  const [laserOn, setLaserOn] = useState<boolean>(true);
  const [inspectorTab, setInspectorTab] = useState<string>('controls');
  const [loggedPoints, setLoggedPoints] = useState<LoggedRayPoint[]>([
    {
      medium1: 'Air (1.00)',
      medium2: 'Crown Glass (1.52)',
      theta1: 30,
      theta2: '19.2°',
      n1Sin1: 0.5,
      n2Sin2: '0.500'
    }
  ]);

  const medium1 = MEDIA.find(m => m.id === medium1Id) ?? MEDIA[0];
  const medium2 = MEDIA.find(m => m.id === medium2Id) ?? MEDIA[3];
  const result = calculateSnellsRefraction(medium1.n, medium2.n, incidentAngle);

  const cx = 380;
  const cy = 200;
  const rayLen = 158;
  const rad1 = (incidentAngle * Math.PI) / 180;
  const incStartX = cx - rayLen * Math.sin(rad1);
  const incStartY = cy - rayLen * Math.cos(rad1);
  const reflEndX = cx + rayLen * Math.sin(rad1);
  const reflEndY = cy - rayLen * Math.cos(rad1);

  const rad2 = result.refractedAngleDeg !== null ? (result.refractedAngleDeg * Math.PI) / 180 : 0;
  const refrEndX = cx + rayLen * Math.sin(rad2);
  const refrEndY = cy + rayLen * Math.cos(rad2);

  const handleLogPoint = () => {
    if (!laserOn) return;
    const entry: LoggedRayPoint = {
      medium1: `${medium1.name} (${medium1.n.toFixed(2)})`,
      medium2: `${medium2.name} (${medium2.n.toFixed(2)})`,
      theta1: incidentAngle,
      theta2: result.isTotalInternalReflection ? 'TIR' : `${result.refractedAngleDeg!.toFixed(1)}°`,
      n1Sin1: Number((medium1.n * result.sinTheta1).toFixed(3)),
      n2Sin2: result.sinTheta2 !== null ? (medium2.n * result.sinTheta2).toFixed(3) : 'Reflected'
    };
    setLoggedPoints(prev => [entry, ...prev].slice(0, 6));
  };

  const handleReset = () => {
    setMedium1Id('air');
    setMedium2Id('crown-glass');
    setIncidentAngle(35);
    setLaserOn(true);
    setLoggedPoints([
      {
        medium1: 'Air (1.00)',
        medium2: 'Crown Glass (1.52)',
        theta1: 30,
        theta2: '19.2°',
        n1Sin1: 0.5,
        n2Sin2: '0.500'
      }
    ]);
  };

  const shelfContent = (
    <>
      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-0.5">Optical Source</div>
      <ApparatusItem
        icon={<Lightbulb className="w-4 h-4" />}
        name="Red Laser Emitter"
        spec={laserOn ? '650 nm · ON' : 'Standby · OFF'}
        active={laserOn}
        onClick={() => setLaserOn(on => !on)}
      />

      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-2">Target Optical Block (n₂)</div>
      {MEDIA.map(m => (
        <ApparatusItem
          key={m.id}
          icon={<Layers className="w-4 h-4" />}
          name={m.name}
          spec={`n = ${m.n.toFixed(2)}`}
          active={medium2Id === m.id}
          onClick={() => setMedium2Id(m.id)}
        />
      ))}
    </>
  );

  const inspectorContent = inspectorTab === 'controls' ? (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">Refracted (θ₂ ±0.5°)</div>
          <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-teal-400">
            {result.isTotalInternalReflection ? 'TIR' : `${result.refractedAngleDeg!.toFixed(1)}°`}
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">Critical (θc)</div>
          <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-amber-400">
            {result.criticalAngleDeg !== null ? `${result.criticalAngleDeg.toFixed(1)}°` : 'N/A'}
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <InspectorSlider
          label="Incident Angle (θ₁)"
          ariaLabel="Incident angle in degrees"
          value={incidentAngle}
          displayValue={`${incidentAngle}°`}
          min={0}
          max={85}
          step={1}
          ticks={['0°', '45°', '85°']}
          accentClass="accent-rose-500"
          onChange={setIncidentAngle}
        />

        <label className="block space-y-1 text-xs">
          <span className="font-medium text-slate-700 dark:text-slate-300">Incident Medium (n₁)</span>
          <select
            value={medium1Id}
            onChange={e => setMedium1Id(e.target.value)}
            className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs"
          >
            {MEDIA.map(m => (
              <option key={m.id} value={m.id}>{m.name} (n = {m.n.toFixed(2)})</option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs">
          <span className="font-medium text-slate-700 dark:text-slate-300">Target Medium (n₂)</span>
          <select
            value={medium2Id}
            onChange={e => setMedium2Id(e.target.value)}
            className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs"
          >
            {MEDIA.map(m => (
              <option key={m.id} value={m.id}>{m.name} (n = {m.n.toFixed(2)})</option>
            ))}
          </select>
        </label>
      </div>

      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <button
          type="button"
          onClick={() => {
            setMedium1Id('crown-glass');
            setMedium2Id('air');
            setIncidentAngle(50);
            setLaserOn(true);
          }}
          className="w-full py-2 px-3 rounded-lg text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 transition-colors"
        >
          Load Total Internal Reflection Demo
        </button>

        <button
          type="button"
          onClick={handleLogPoint}
          disabled={!laserOn}
          className="w-full py-2 px-3 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-500 text-white flex items-center justify-center gap-1.5 disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Log Ray Measurement</span>
        </button>
      </div>
    </div>
  ) : inspectorTab === 'data' ? (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">sin(θ₁) vs sin(θ₂) Linearity</span>
        <button type="button" onClick={handleReset} className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center gap-1">
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
      </div>
      <svg viewBox="0 0 280 140" className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono">
        <line x1="34" y1="114" x2="260" y2="114" stroke="#64748b" strokeWidth="1.2" />
        <line x1="34" y1="14" x2="34" y2="114" stroke="#64748b" strokeWidth="1.2" />
        <text x="148" y="132" textAnchor="middle" fill="#64748b" fontSize="8.5">sin(θ₂)</text>
        <text x="11" y="64" textAnchor="middle" fill="#64748b" fontSize="8" transform="rotate(-90 11 64)">sin(θ₁)</text>
        <line
          x1="34"
          y1="114"
          x2={34 + Math.min(1, medium1.n / medium2.n) * 220}
          y2={114 - Math.min(1, medium2.n / medium1.n) * 95}
          stroke="#0d9488"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        {result.sinTheta2 !== null && (
          <circle
            cx={34 + result.sinTheta2 * 220}
            cy={114 - result.sinTheta1 * 95}
            r="4.5"
            fill="#e11d48"
            stroke="#ffffff"
            strokeWidth="1.2"
          />
        )}
      </svg>
      <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-lg">
        <table className="w-full text-left text-[11px] font-mono tabular-nums">
          <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 border-b border-slate-200 dark:border-slate-700">
            <tr>
              <th className="py-1.5 px-2">θ₁</th>
              <th className="py-1.5 px-2">θ₂</th>
              <th className="py-1.5 px-2">n₁sinθ₁</th>
              <th className="py-1.5 px-2">n₂sinθ₂</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loggedPoints.map((pt, idx) => (
              <tr key={idx}>
                <td className="py-1.5 px-2 text-rose-500 font-semibold">{pt.theta1}°</td>
                <td className="py-1.5 px-2 text-teal-600 dark:text-teal-400 font-semibold">{pt.theta2}</td>
                <td className="py-1.5 px-2">{pt.n1Sin1.toFixed(3)}</td>
                <td className="py-1.5 px-2 flex items-center gap-1">
                  <span>{pt.n2Sin2}</span>
                  {pt.theta2 !== 'TIR' && <CheckCircle2 className="w-3 h-3 text-emerald-500" />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  ) : (
    <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 font-mono text-center space-y-1">
        <div className="text-sm font-bold text-slate-900 dark:text-white">n₁ sin(θ₁) = n₂ sin(θ₂)</div>
        <div className="text-[11px] text-slate-500">Critical angle: sin(θc) = n₂ / n₁</div>
      </div>
      <p>
        Light bends toward the normal when entering a denser optical medium (n₂ &gt; n₁), and away from the normal when exiting into a less dense medium (n₂ &lt; n₁).
      </p>
      <p>
        When θ₁ exceeds the critical angle θc, no ray exits into Medium 2 — Total Internal Reflection occurs.
      </p>
    </div>
  );

  return (
    <LabWorkbench
      stageTitle="Optical Goniometer Bench"
      stageSubtitle="n₁ sin(θ₁) = n₂ sin(θ₂)"
      stageSurface="optics"
      statusLabel={
        !laserOn
          ? 'Laser standby'
          : result.isTotalInternalReflection
            ? 'Total internal reflection'
            : `Refracted · θ₂ = ${result.refractedAngleDeg!.toFixed(1)}°`
      }
      statusTone={!laserOn ? 'idle' : result.isTotalInternalReflection ? 'warning' : 'nominal'}
      shelfTitle="Optics Cabinet"
      shelfContent={shelfContent}
      inspectorTabs={[
        { id: 'controls', label: 'Controls' },
        { id: 'data', label: 'Data Log' },
        { id: 'notes', label: 'Law' }
      ]}
      activeInspectorTab={inspectorTab}
      onInspectorTabChange={setInspectorTab}
      inspectorContent={inspectorContent}
      toolbarActions={
        <>
          <button
            type="button"
            onClick={() => setLaserOn(on => !on)}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
              laserOn ? 'bg-rose-600 text-white hover:bg-rose-500' : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span>{laserOn ? 'Laser ON' : 'Laser OFF'}</span>
          </button>
          <button
            type="button"
            onClick={handleLogPoint}
            disabled={!laserOn}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-teal-600 text-white hover:bg-teal-500 disabled:opacity-45 flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Ray</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
            title="Reset optics bench"
            aria-label="Reset optics bench"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </>
      }
    >
      {({ showLabels }) => (
        <svg viewBox="0 0 760 400" className="w-full h-full max-w-[780px] select-none">
          <defs>
            <filter id="laserGlow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Upper & Lower Optical Media Slabs */}
          <rect x="44" y="20" width="672" height="180" rx="10" fill={medium1.fill} />
          <rect x="44" y="200" width="672" height="180" rx="10" fill={medium2.fill} />
          {/* Optical Glass Block Specular Edge */}
          <rect x="44" y="200" width="672" height="180" rx="10" fill={medium2.tint} stroke="#94a3b8" strokeOpacity="0.35" strokeWidth="1.5" />
          <line x1="44" y1="200" x2="716" y2="200" stroke="#e2e8f0" strokeWidth="2" />

          {/* Precision 360° Goniometer Dial */}
          <circle cx={cx} cy={cy} r="152" fill="none" stroke="#475569" strokeWidth="1.2" />
          <circle cx={cx} cy={cy} r="142" fill="none" stroke="#334155" strokeWidth="1" strokeDasharray="3 4" />
          {Array.from({ length: 36 }, (_, i) => {
            const deg = i * 10;
            const r = (deg * Math.PI) / 180;
            const inner = deg % 30 === 0 ? 138 : 145;
            return (
              <g key={deg}>
                <line
                  x1={cx + inner * Math.sin(r)}
                  y1={cy - inner * Math.cos(r)}
                  x2={cx + 152 * Math.sin(r)}
                  y2={cy - 152 * Math.cos(r)}
                  stroke={deg % 90 === 0 ? '#cbd5e1' : '#64748b'}
                  strokeWidth={deg % 30 === 0 ? '1.5' : '0.8'}
                />
                {deg % 30 === 0 && deg !== 90 && deg !== 270 && (
                  <text
                    x={cx + 165 * Math.sin(r)}
                    y={cy - 165 * Math.cos(r) + 3}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="9"
                    fontFamily="monospace"
                  >
                    {deg > 180 ? 360 - deg : deg > 90 ? 180 - deg : deg}°
                  </text>
                )}
              </g>
            );
          })}

          {/* Normal Line */}
          <line x1={cx} y1="28" x2={cx} y2="372" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="6 5" />
          {showLabels && (
            <>
              <text x="64" y="46" fill="#cbd5e1" fontSize="11.5" fontWeight="700">
                Medium 1: {medium1.name} (n₁ = {medium1.n.toFixed(2)})
              </text>
              <text x="64" y="362" fill="#e2e8f0" fontSize="11.5" fontWeight="700">
                Medium 2: {medium2.name} (n₂ = {medium2.n.toFixed(2)})
              </text>
            </>
          )}

          {/* Active Laser Rays */}
          {laserOn && (
            <g>
              {/* Incident Beam + Glow */}
              <line x1={incStartX} y1={incStartY} x2={cx} y2={cy} stroke="#fb7185" strokeWidth="7" opacity="0.28" filter="url(#laserGlow)" />
              <line x1={incStartX} y1={incStartY} x2={cx} y2={cy} stroke="#f43f5e" strokeWidth="3.2" strokeLinecap="round" />

              {/* Reflected Beam */}
              <line
                x1={cx}
                y1={cy}
                x2={reflEndX}
                y2={reflEndY}
                stroke="#f43f5e"
                strokeWidth={result.isTotalInternalReflection ? '3.4' : '1.6'}
                strokeOpacity={result.isTotalInternalReflection ? 0.95 : 0.4}
                filter={result.isTotalInternalReflection ? 'url(#laserGlow)' : undefined}
              />

              {/* Refracted Beam */}
              {!result.isTotalInternalReflection && (
                <>
                  <line x1={cx} y1={cy} x2={refrEndX} y2={refrEndY} stroke="#5eead4" strokeWidth="7" opacity="0.28" filter="url(#laserGlow)" />
                  <line x1={cx} y1={cy} x2={refrEndX} y2={refrEndY} stroke="#2dd4bf" strokeWidth="3.2" strokeLinecap="round" />
                </>
              )}
              {/* Bright hit point on interface */}
              <circle cx={cx} cy={cy} r="5" fill="#fff1f2" filter="url(#laserGlow)" />
            </g>
          )}

          {/* Machined Aluminum Laser Pointer Housing */}
          <g transform={`translate(${incStartX}, ${incStartY}) rotate(${90 - incidentAngle})`}>
            <rect x="-42" y="-11" width="44" height="22" rx="4" fill="#334155" stroke="#94a3b8" strokeWidth="1.2" />
            <rect x="-6" y="-8" width="8" height="16" rx="1" fill="#475569" />
            <circle cx="-30" cy="0" r="3" fill={laserOn ? '#ef4444' : '#64748b'} />
          </g>

          {/* Angle Arcs & On-Canvas Readouts */}
          <path
            d={`M ${cx} ${cy - 44} A 44 44 0 0 0 ${cx - 44 * Math.sin(rad1)} ${cy - 44 * Math.cos(rad1)}`}
            fill="none"
            stroke="#fb7185"
            strokeWidth="2"
          />
          {!result.isTotalInternalReflection && (
            <path
              d={`M ${cx} ${cy + 44} A 44 44 0 0 0 ${cx + 44 * Math.sin(rad2)} ${cy + 44 * Math.cos(rad2)}`}
              fill="none"
              stroke="#2dd4bf"
              strokeWidth="2"
            />
          )}

          {showLabels && (
            <>
              <text x={cx - 86} y={cy - 18} fill="#fda4af" fontSize="11.5" fontFamily="monospace" fontWeight="700">
                θ₁ = {incidentAngle}°
              </text>
              <text x={cx + 22} y={cy + 34} fill={result.isTotalInternalReflection ? '#fcd34d' : '#5eead4'} fontSize="11.5" fontFamily="monospace" fontWeight="700">
                {result.isTotalInternalReflection
                  ? `TIR (θr = ${incidentAngle}°)`
                  : `θ₂ = ${result.refractedAngleDeg!.toFixed(1)}°`}
              </text>
            </>
          )}
        </svg>
      )}
    </LabWorkbench>
  );
};

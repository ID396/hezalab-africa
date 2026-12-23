/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Play, RotateCcw, Crosshair, Globe, Gauge, Compass } from 'lucide-react';
import { LabWorkbench, ApparatusItem, InspectorSlider } from '../../lab/LabWorkbench';
import {
  INSTRUMENT_SPECS,
  applyInstrumentUncertainty,
  calculateProjectileMetrics,
  sampleProjectileEnergyProfile
} from '../../../engines/simulationMath';

interface TrajectoryPoint {
  x: number;
  y: number;
}

interface StoredTrajectory {
  angle: number;
  velocity: number;
  gravity: number;
  range: number;
  maxHeight: number;
  flightTime: number;
  color: string;
  points: TrajectoryPoint[];
}

type ProjectileIsolation = 'free' | 'angle' | 'velocity' | 'gravity';

const GRAVITY_PRESETS = [
  { label: 'Earth', g: 9.8, desc: '9.80 m/s²' },
  { label: 'Moon', g: 1.62, desc: '1.62 m/s²' },
  { label: 'Mars', g: 3.71, desc: '3.71 m/s²' }
];

export const ProjectileMotionSim: React.FC = () => {
  const [angle, setAngle] = useState<number>(45);
  const [velocity, setVelocity] = useState<number>(25);
  const [gravity, setGravity] = useState<number>(9.8);
  const [isolation, setIsolation] = useState<ProjectileIsolation>('free');
  const [realisticTolerance, setRealisticTolerance] = useState<boolean>(false);
  const [runSeed, setRunSeed] = useState<number>(1);
  const [isLaunching, setIsLaunching] = useState<boolean>(false);
  const [currentProgress, setCurrentProgress] = useState<number>(0);
  const [hasFired, setHasFired] = useState<boolean>(false);
  const [showVectors, setShowVectors] = useState<boolean>(true);
  const [inspectorTab, setInspectorTab] = useState<string>('controls');
  const [comparisonRuns, setComparisonRuns] = useState<StoredTrajectory[]>([]);

  const animationRef = useRef<number | null>(null);

  const metrics = calculateProjectileMetrics({
    angleDeg: angle,
    velocityMs: velocity,
    gravityMps2: gravity
  });
  const rad = (angle * Math.PI) / 180;
  const flightTime = metrics.flightTimeS;
  const maxHeight = metrics.maxHeightM;
  const range = metrics.rangeM;
  const measuredRange = applyInstrumentUncertainty(
    range,
    INSTRUMENT_SPECS.rulerMeters.uncertainty,
    realisticTolerance,
    runSeed + angle + velocity,
    1
  );
  const energyProfile = sampleProjectileEnergyProfile({
    angleDeg: angle,
    velocityMs: velocity,
    gravityMps2: gravity
  });
  const complementaryAngle = 90 - angle;

  const generateTrajectoryPoints = (
    ang: number,
    vel: number,
    g: number,
    tFlight: number
  ): TrajectoryPoint[] => {
    const r = (ang * Math.PI) / 180;
    const steps = 60;
    const pts: TrajectoryPoint[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * tFlight;
      const x = vel * Math.cos(r) * t;
      const y = vel * Math.sin(r) * t - 0.5 * g * Math.pow(t, 2);
      pts.push({ x, y: Math.max(0, y) });
    }
    return pts;
  };

  const handleLaunch = () => {
    if (isLaunching) return;
    setIsLaunching(true);
    setHasFired(true);
    setCurrentProgress(0);

    const startTime = performance.now();
    const duration = Math.min(2400, Math.max(1100, flightTime * 580));

    const animate = (time: number) => {
      const elapsed = time - startTime;
      const progress = Math.min(1, elapsed / duration);
      setCurrentProgress(progress);

      if (progress < 1) {
        animationRef.current = requestAnimationFrame(animate);
      } else {
        setIsLaunching(false);
        const points = generateTrajectoryPoints(angle, velocity, gravity, flightTime);
        const colors = ['#0d9488', '#f59e0b', '#2563eb', '#db2777'];
        setComparisonRuns(prev => {
          const color = colors[prev.length % colors.length];
          return [
            ...prev.slice(-3),
            {
              angle,
              velocity,
              gravity,
              range: parseFloat(range.toFixed(1)),
              maxHeight: parseFloat(maxHeight.toFixed(1)),
              flightTime: parseFloat(flightTime.toFixed(2)),
              color,
              points
            }
          ];
        });
      }
    };

    animationRef.current = requestAnimationFrame(animate);
  };

  useEffect(() => {
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, []);

  const clearComparisons = () => {
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    setIsLaunching(false);
    setHasFired(false);
    setComparisonRuns([]);
    setCurrentProgress(0);
    setRunSeed(s => s + 1);
  };

  // Dynamic trajectory scaling so Earth, Mars, and Moon arcs always fit
  const maxVisibleRange = Math.max(120, range, ...comparisonRuns.map(run => run.range));
  const maxVisibleHeight = Math.max(60, maxHeight, ...comparisonRuns.map(run => run.maxHeight));
  const niceRangeMax = Math.ceil(maxVisibleRange / 20) * 20;
  const originX = 95;
  const originY = 328;
  const scaleX = 595 / niceRangeMax;
  const scaleY = 250 / (maxVisibleHeight * 1.15);
  const tickStep = niceRangeMax / 6;
  const distanceTicks = Array.from({ length: 7 }, (_, i) => Math.round(i * tickStep));

  const activeT = currentProgress * flightTime;
  const currentX = velocity * Math.cos(rad) * activeT;
  const currentY = Math.max(0, velocity * Math.sin(rad) * activeT - 0.5 * gravity * Math.pow(activeT, 2));
  const vx = velocity * Math.cos(rad);
  const vy = velocity * Math.sin(rad) - gravity * activeT;

  const livePoints = generateTrajectoryPoints(angle, velocity, gravity, flightTime);
  const livePathD = livePoints.reduce((acc, pt, i) => {
    const sx = originX + pt.x * scaleX;
    const sy = originY - pt.y * scaleY;
    return i === 0 ? `M ${sx} ${sy}` : `${acc} L ${sx} ${sy}`;
  }, '');

  const shelfContent = (
    <>
      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-0.5">Launch Apparatus</div>
      <ApparatusItem
        icon={<Compass className="w-4 h-4" />}
        name="Elevation Cannon"
        spec={`θ = ${angle}°`}
        active
        onClick={() => setInspectorTab('controls')}
      />
      <ApparatusItem
        icon={<Gauge className="w-4 h-4" />}
        name="Velocity Vectors"
        spec={showVectors ? 'Overlay ON' : 'Overlay OFF'}
        active={showVectors}
        onClick={() => setShowVectors(v => !v)}
      />
      <ApparatusItem
        icon={<Crosshair className="w-4 h-4" />}
        name="Range Target"
        spec={`${range.toFixed(1)} m`}
        onClick={() => setInspectorTab('data')}
      />

      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-2">Gravity Environment</div>
      {GRAVITY_PRESETS.map(p => (
        <ApparatusItem
          key={p.label}
          icon={<Globe className="w-4 h-4" />}
          name={p.label}
          spec={p.desc}
          active={Math.abs(gravity - p.g) < 0.05}
          onClick={() => {
            if (!isLaunching && (isolation === 'free' || isolation === 'gravity')) {
              setGravity(p.g);
            }
          }}
        />
      ))}
    </>
  );

  const inspectorContent = inspectorTab === 'controls' ? (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <div className="p-2 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">Range (R)</div>
          <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-teal-400">
            {measuredRange.toFixed(1)}m
          </div>
          <div className="text-[9px] text-slate-400">±0.1 m</div>
        </div>
        <div className="p-2 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">Apex (H)</div>
          <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-rose-400">
            {maxHeight.toFixed(1)}m
          </div>
          <div className="text-[9px] text-slate-400">vᵧ=0</div>
        </div>
        <div className="p-2 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">Time (T)</div>
          <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-amber-400">
            {flightTime.toFixed(2)}s
          </div>
          <div className="text-[9px] text-slate-400">g={gravity}</div>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-4">
        <div className="space-y-1">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Variable Isolation
          </div>
          <div className="grid grid-cols-4 gap-1">
            {(
              [
                { id: 'free', label: 'Free' },
                { id: 'angle', label: 'Only θ' },
                { id: 'velocity', label: 'Only v₀' },
                { id: 'gravity', label: 'Only g' }
              ] as const
            ).map(opt => (
              <button
                key={opt.id}
                type="button"
                disabled={isLaunching}
                onClick={() => setIsolation(opt.id)}
                className={`py-1 px-1 rounded-md text-[10px] font-semibold border ${
                  isolation === opt.id
                    ? 'bg-teal-600 text-white border-transparent'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <InspectorSlider
          label="Launch Angle (θ)"
          ariaLabel="Launch angle in degrees"
          value={angle}
          displayValue={`${angle}° (±0.5°)`}
          min={10}
          max={85}
          step={1}
          disabled={isLaunching || (isolation !== 'free' && isolation !== 'angle')}
          ticks={['10°', '45°', '85°']}
          onChange={setAngle}
        />

        <InspectorSlider
          label="Muzzle Speed (v₀)"
          ariaLabel="Muzzle speed in meters per second"
          value={velocity}
          displayValue={`${velocity} m/s`}
          min={10}
          max={45}
          step={1}
          disabled={isLaunching || (isolation !== 'free' && isolation !== 'velocity')}
          ticks={['10', '25', '45 m/s']}
          accentClass="accent-amber-500"
          onChange={setVelocity}
        />

        <button
          type="button"
          onClick={() => setRealisticTolerance(t => !t)}
          className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold border flex items-center justify-between ${
            realisticTolerance
              ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200'
              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <span>Range Uncertainty (±0.1 m)</span>
          <span className="font-mono">{realisticTolerance ? 'ON' : 'IDEAL'}</span>
        </button>

        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-slate-500">Quick angle comparison</div>
          <div className="grid grid-cols-3 gap-1.5">
            {[30, 45, 60].map(a => (
              <button
                key={a}
                type="button"
                disabled={isLaunching}
                onClick={() => setAngle(a)}
                className={`py-1.5 rounded-md text-xs font-mono font-semibold border transition-colors ${
                  angle === a
                    ? 'bg-teal-600 text-white border-transparent'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {a}°
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <button
          type="button"
          onClick={handleLaunch}
          disabled={isLaunching}
          className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white flex items-center justify-center gap-1.5 transition-colors"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>{isLaunching ? 'Projectile in Flight...' : 'Fire Projectile'}</span>
        </button>

        <button
          type="button"
          onClick={clearComparisons}
          className="w-full py-2 px-3 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Clear Flight Trails</span>
        </button>
      </div>
    </div>
  ) : inspectorTab === 'data' ? (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Comparison Runs</span>
        {comparisonRuns.length > 0 && (
          <button type="button" onClick={clearComparisons} className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center gap-1">
            <RotateCcw className="w-3 h-3" /> Clear
          </button>
        )}
      </div>

      {comparisonRuns.length === 0 ? (
        <div className="p-4 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg text-center text-xs text-slate-500">
          Fire the cannon to record and overlay trajectories on the range rail.
        </div>
      ) : (
        <div className="space-y-2">
          {comparisonRuns.map((r, i) => (
            <div key={i} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs">
              <div className="flex items-center justify-between font-semibold">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: r.color }} />
                  {r.angle}° @ {r.velocity} m/s
                </span>
                <span className="font-mono text-[10px] text-slate-500">g={r.gravity}</span>
              </div>
              <div className="mt-1.5 flex items-center justify-between font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300">
                <span>R: {r.range}m</span>
                <span>H: {r.maxHeight}m</span>
                <span>T: {r.flightTime}s</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-800 dark:text-slate-200">Mechanical Energy vs Time</span>
          <span className="font-mono text-[10px] text-slate-500">E = {metrics.totalEnergyPerKg.toFixed(0)} J/kg</span>
        </div>
        <svg viewBox="0 0 280 120" className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono">
          <line x1="30" y1="98" x2="262" y2="98" stroke="#64748b" strokeWidth="1.2" />
          <line x1="30" y1="14" x2="30" y2="98" stroke="#64748b" strokeWidth="1.2" />
          <text x="146" y="113" textAnchor="middle" fill="#64748b" fontSize="8">Time (0 – {flightTime.toFixed(1)} s)</text>
          <line x1="30" y1="20" x2="260" y2="20" stroke="#94a3b8" strokeDasharray="3 3" strokeWidth="1" />
          {energyProfile.length >= 2 && (
            <>
              <path
                d={energyProfile.reduce((acc, pt, idx) => {
                  const x = 30 + (pt.t / Math.max(0.01, flightTime)) * 230;
                  const y = 98 - (pt.kePerKg / Math.max(1, metrics.totalEnergyPerKg)) * 78;
                  return `${idx === 0 ? 'M' : `${acc} L`} ${x.toFixed(1)} ${y.toFixed(1)}`;
                }, '')}
                fill="none"
                stroke="#0284c7"
                strokeWidth="2"
              />
              <path
                d={energyProfile.reduce((acc, pt, idx) => {
                  const x = 30 + (pt.t / Math.max(0.01, flightTime)) * 230;
                  const y = 98 - (pt.pePerKg / Math.max(1, metrics.totalEnergyPerKg)) * 78;
                  return `${idx === 0 ? 'M' : `${acc} L`} ${x.toFixed(1)} ${y.toFixed(1)}`;
                }, '')}
                fill="none"
                stroke="#e11d48"
                strokeWidth="2"
              />
            </>
          )}
          <text x="200" y="13" fill="#0284c7" fontSize="8">KE</text>
          <text x="224" y="13" fill="#e11d48" fontSize="8">PE</text>
          <text x="246" y="13" fill="#64748b" fontSize="8">E_tot</text>
        </svg>
      </div>

      <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
        {angle === 45
          ? `45° is the theoretical angle of maximum horizontal range (${range.toFixed(1)} m at ${velocity} m/s).`
          : `Complementary angles (${angle}° and ${complementaryAngle}°) achieve the same horizontal range (${range.toFixed(1)} m at ${velocity} m/s).`}
      </div>
    </div>
  ) : (
    <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 font-mono text-[11px] space-y-1">
        <div>R = v₀² sin(2θ) / g</div>
        <div>H = (v₀ sin θ)² / 2g</div>
        <div>T = 2 v₀ sin θ / g</div>
      </div>
      <p>
        Ignoring air resistance, horizontal velocity (vₓ) remains constant throughout flight while vertical velocity (vᵧ) decelerates at −g.
      </p>
      <p>
        On level ground, launching at 45° achieves the maximum possible horizontal range for a given muzzle speed.
      </p>
    </div>
  );

  return (
    <LabWorkbench
      stageTitle="Kinematics Ballistic Track"
      stageSubtitle={`g = ${gravity} m/s²`}
      statusLabel={isLaunching ? `In flight · t = ${activeT.toFixed(2)}s` : `Ready · θ = ${angle}°`}
      statusTone={isLaunching ? 'active' : 'nominal'}
      shelfTitle="Ballistics Kit"
      shelfContent={shelfContent}
      inspectorTabs={[
        { id: 'controls', label: 'Controls' },
        { id: 'data', label: 'Trails' },
        { id: 'notes', label: 'Equations' }
      ]}
      activeInspectorTab={inspectorTab}
      onInspectorTabChange={setInspectorTab}
      inspectorContent={inspectorContent}
      toolbarActions={
        <>
          <button
            type="button"
            onClick={handleLaunch}
            disabled={isLaunching}
            className="px-3 py-1 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white flex items-center gap-1.5 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{isLaunching ? 'Launching...' : 'Fire'}</span>
          </button>
          <button
            type="button"
            onClick={clearComparisons}
            className="px-2.5 py-1 rounded-lg text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </>
      }
    >
      {({ showLabels }) => (
        <svg viewBox="0 0 760 400" className="w-full h-full max-w-[780px] select-none">
          <defs>
            <linearGradient id="trackMetal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#94a3b8" />
              <stop offset="40%" stopColor="#64748b" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
            <linearGradient id="cannonBarrel" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="50%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <radialGradient id="projBall" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </radialGradient>
          </defs>

          {/* Calibrated Altitude Axis (Left) */}
          <line x1={originX} y1="44" x2={originX} y2={originY} stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="3 3" />
          {[0, 0.5, 1].map((frac, i) => {
            const hVal = Math.round(maxVisibleHeight * frac);
            const py = originY - hVal * scaleY;
            return (
              <g key={i}>
                <line x1={originX - 6} y1={py} x2={originX} y2={py} stroke="#64748b" strokeWidth="1.5" />
                <text x={originX - 10} y={py + 3} textAnchor="end" fill="#64748b" fontSize="9" fontFamily="monospace">
                  {hVal}m
                </text>
              </g>
            );
          })}

          {/* Steel Range Rail / Floor */}
          <rect x="40" y={originY} width="680" height="16" rx="3" fill="url(#trackMetal)" />
          <rect x="40" y={originY} width="680" height="2" fill="#e2e8f0" opacity="0.55" />

          {/* Distance Ruler Marks */}
          {distanceTicks.map((dist, idx) => (
            <g key={idx} transform={`translate(${originX + dist * scaleX}, ${originY})`}>
              <line x1="0" y1="0" x2="0" y2="9" stroke="#f8fafc" strokeWidth="1.5" />
              <text x="0" y="30" textAnchor="middle" fill="#475569" fontSize="10" fontFamily="monospace" className="dark:fill-slate-300">
                {dist}m
              </text>
            </g>
          ))}

          {/* Stored Comparison Trails */}
          {comparisonRuns.map((run, idx) => {
            const d = run.points.reduce((acc, pt, i) => {
              const sx = originX + pt.x * scaleX;
              const sy = originY - pt.y * scaleY;
              return i === 0 ? `M ${sx} ${sy}` : `${acc} L ${sx} ${sy}`;
            }, '');
            return (
              <path key={idx} d={d} fill="none" stroke={run.color} strokeWidth="2.2" strokeDasharray="5 4" opacity="0.65" />
            );
          })}

          {/* Live Predicted Parabola */}
          <path d={livePathD} fill="none" stroke="#0d9488" strokeWidth="2.8" strokeDasharray="7 5" opacity="0.88" />

          {/* Apex Indicator */}
          <g transform={`translate(${originX + (range / 2) * scaleX}, ${originY - maxHeight * scaleY})`}>
            <line x1="0" y1="0" x2="0" y2={maxHeight * scaleY} stroke="#e11d48" strokeWidth="1" strokeDasharray="3 3" opacity="0.45" />
            <circle cx="0" cy="0" r="4.5" fill="#e11d48" stroke="#fff" strokeWidth="1.5" />
            {showLabels && (
              <g transform="translate(0, -14)">
                <rect x="-40" y="-11" width="80" height="16" rx="4" fill="#0f172a" fillOpacity="0.85" />
                <text x="0" y="0" textAnchor="middle" fill="#fda4af" fontSize="9" fontFamily="monospace" fontWeight="600">
                  H = {maxHeight.toFixed(1)}m
                </text>
              </g>
            )}
          </g>

          {/* Target Bullseye on Track */}
          <g transform={`translate(${originX + range * scaleX}, ${originY})`}>
            <ellipse cx="0" cy="0" rx="18" ry="4" fill="#dc2626" />
            <ellipse cx="0" cy="0" rx="11" ry="2.6" fill="#ffffff" />
            <ellipse cx="0" cy="0" rx="5" ry="1.3" fill="#dc2626" />
            {showLabels && (
              <g transform="translate(0, -24)">
                <line x1="0" y1="6" x2="0" y2="20" stroke="#0d9488" strokeWidth="1.5" />
                <rect x="-38" y="-10" width="76" height="17" rx="4" fill="#0d9488" />
                <text x="0" y="2" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontFamily="monospace" fontWeight="700">
                  R = {range.toFixed(1)}m
                </text>
              </g>
            )}
          </g>

          {/* Protractor Arc & Launcher Cannon */}
          <g transform={`translate(${originX}, ${originY})`}>
            {/* Translucent Protractor Quarter-Arc */}
            <path d="M 0 0 L 66 0 A 66 66 0 0 0 0 -66 Z" fill="#0d9488" fillOpacity="0.08" stroke="#64748b" strokeWidth="1" />
            {[15, 30, 45, 60, 75].map(deg => {
              const r = (deg * Math.PI) / 180;
              return (
                <line
                  key={deg}
                  x1={56 * Math.cos(r)}
                  y1={-56 * Math.sin(r)}
                  x2={66 * Math.cos(r)}
                  y2={-66 * Math.sin(r)}
                  stroke="#475569"
                  strokeWidth={deg === 45 ? '1.8' : '1'}
                />
              );
            })}
            {/* Angle fill wedge */}
            <path
              d={`M 0 0 L 42 0 A 42 42 0 0 0 ${42 * Math.cos(rad)} ${-42 * Math.sin(rad)} Z`}
              fill="#0d9488"
              fillOpacity="0.22"
            />

            {/* Rotating Cannon Barrel */}
            <g transform={`rotate(${-angle})`} style={{ transition: 'transform 120ms ease-out' }}>
              <rect x="-10" y="-11" width="58" height="22" rx="6" fill="url(#cannonBarrel)" stroke="#64748b" strokeWidth="1.2" />
              <rect x="44" y="-12" width="7" height="24" rx="2" fill="#0d9488" />
              <rect x="-4" y="-6" width="44" height="4" rx="2" fill="#94a3b8" opacity="0.35" />
            </g>

            {/* Brass Pivot Wheel Base */}
            <path d="M -22 0 L -14 -14 L 14 -14 L 22 0 Z" fill="#475569" stroke="#1e293b" strokeWidth="1.5" />
            <circle cx="0" cy="0" r="10" fill="#d97706" stroke="#78350f" strokeWidth="2" />
            <circle cx="0" cy="0" r="4" fill="#fef3c7" />

            {showLabels && (
              <text x="50" y="-16" fill="#0f766e" fontSize="11" fontFamily="monospace" fontWeight="700" className="dark:fill-teal-300">
                {angle}°
              </text>
            )}
          </g>

          {/* Animated Projectile & Velocity Vectors */}
          {(isLaunching || hasFired) && (
            <g transform={`translate(${originX + currentX * scaleX}, ${originY - currentY * scaleY})`}>
              {showVectors && isLaunching && (
                <>
                  {/* Horizontal vx vector */}
                  <line x1="0" y1="0" x2={vx * 1.4} y2="0" stroke="#0284c7" strokeWidth="2" />
                  <text x={vx * 1.4 + 4} y="3" fill="#0284c7" fontSize="8.5" fontFamily="monospace" fontWeight="700">
                    vₓ
                  </text>
                  {/* Vertical vy vector */}
                  <line x1="0" y1="0" x2="0" y2={-vy * 1.4} stroke="#e11d48" strokeWidth="2" />
                  <text x="4" y={-vy * 1.4 + 3} fill="#e11d48" fontSize="8.5" fontFamily="monospace" fontWeight="700">
                    vᵧ
                  </text>
                </>
              )}
              <circle cx="0" cy="0" r="9" fill="url(#projBall)" stroke="#78350f" strokeWidth="1.5" />
            </g>
          )}
        </svg>
      )}
    </LabWorkbench>
  );
};

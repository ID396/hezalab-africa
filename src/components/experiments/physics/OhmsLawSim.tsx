/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Zap,
  RotateCcw,
  Plus,
  CheckCircle2,
  BatteryCharging,
  Gauge,
  ToggleRight,
  Cpu,
  Activity
} from 'lucide-react';
import { LabWorkbench, ApparatusItem, InspectorSlider } from '../../lab/LabWorkbench';
import {
  INSTRUMENT_SPECS,
  applyInstrumentUncertainty,
  calculateOhmsLawMetrics
} from '../../../engines/simulationMath';

interface DataPoint {
  voltage: number;
  current: number;
  powerW: number;
  calculatedR: number;
}

type SelectedPart = 'supply' | 'switch' | 'resistor' | 'ammeter' | 'voltmeter';
type IsolationMode = 'free' | 'isolate-v' | 'isolate-r';
type GraphMode = 'vi' | 'pv';

export const OhmsLawSim: React.FC = () => {
  const [voltage, setVoltage] = useState<number>(12);
  const [resistance, setResistance] = useState<number>(40);
  const [isSwitchClosed, setIsSwitchClosed] = useState<boolean>(true);
  const [realisticTolerance, setRealisticTolerance] = useState<boolean>(false);
  const [isolationMode, setIsolationMode] = useState<IsolationMode>('free');
  const [graphMode, setGraphMode] = useState<GraphMode>('vi');
  const [runSeed, setRunSeed] = useState<number>(1);
  const [selectedPart, setSelectedPart] = useState<SelectedPart>('supply');
  const [inspectorTab, setInspectorTab] = useState<string>('controls');
  const [dataPoints, setDataPoints] = useState<DataPoint[]>([
    { voltage: 4, current: 0.1, powerW: 0.4, calculatedR: 40 },
    { voltage: 8, current: 0.2, powerW: 1.6, calculatedR: 40 },
    { voltage: 12, current: 0.3, powerW: 3.6, calculatedR: 40 }
  ]);

  const metrics = calculateOhmsLawMetrics({
    voltageV: voltage,
    resistanceOhm: resistance,
    isSwitchClosed,
    ratedPowerW: 5.0,
    ammeterMaxA: 1.5
  });
  const measuredVoltage = isSwitchClosed
    ? Math.max(0, applyInstrumentUncertainty(voltage, INSTRUMENT_SPECS.voltmeter.uncertainty, realisticTolerance, runSeed + voltage, 1))
    : 0;
  const current = isSwitchClosed
    ? Math.max(0, applyInstrumentUncertainty(metrics.currentA, INSTRUMENT_SPECS.ammeter.uncertainty, realisticTolerance, runSeed + voltage + resistance, 2))
    : 0;
  const power = isSwitchClosed ? measuredVoltage * current : 0;
  // Analog needle angles (-50 deg to +50 deg)
  const ammeterNeedleAngle = -48 + Math.min(1, current / 1.5) * 96;
  const voltmeterNeedleAngle = -48 + Math.min(1, measuredVoltage / 24) * 96;

  const handleRecordPoint = () => {
    if (!isSwitchClosed || !metrics.isValid) return;
    const recordedV = Number(measuredVoltage.toFixed(2));
    const recordedI = Number(current.toFixed(3));
    const newPoint: DataPoint = {
      voltage: recordedV,
      current: recordedI,
      powerW: Number((recordedV * recordedI).toFixed(2)),
      calculatedR: recordedI > 0 ? Number((recordedV / recordedI).toFixed(1)) : 0
    };
    if (!dataPoints.some(p => Math.abs(p.voltage - recordedV) < 0.05 && Math.abs(p.current - recordedI) < 0.002)) {
      setDataPoints(prev => [...prev, newPoint].sort((a, b) => a.voltage - b.voltage));
    }
  };

  const handleReset = () => {
    setVoltage(12);
    setResistance(40);
    setIsSwitchClosed(true);
    setIsolationMode('free');
    setRunSeed(s => s + 1);
    setDataPoints([
      { voltage: 4, current: 0.1, powerW: 0.4, calculatedR: 40 },
      { voltage: 8, current: 0.2, powerW: 1.6, calculatedR: 40 },
      { voltage: 12, current: 0.3, powerW: 3.6, calculatedR: 40 }
    ]);
  };

  const getResistorBands = (r: number) => {
    const colors = ['#1e293b', '#8b5a2b', '#dc2626', '#ea580c', '#eab308', '#16a34a', '#2563eb', '#9333ea', '#64748b', '#f8fafc'];
    const rStr = Math.round(r).toString();
    const digit1 = parseInt(rStr[0], 10) || 1;
    const digit2 = rStr.length > 1 ? parseInt(rStr[1], 10) : 0;
    const multiplier = Math.max(0, rStr.length - 2);
    return [colors[digit1], colors[digit2], colors[Math.min(multiplier, colors.length - 1)]];
  };

  const bands = getResistorBands(resistance);
  const matchingPoints = dataPoints.filter(pt => Math.abs(pt.calculatedR - resistance) <= 0.5);
  const allMatch = dataPoints.length > 0 && matchingPoints.length === dataPoints.length;
  const animDuration = `${Math.max(0.22, 1.35 - Math.min(current, 1.1) * 0.9)}s`;

  const shelfContent = (
    <>
      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-0.5">Bench Instruments</div>
      <ApparatusItem
        icon={<BatteryCharging className="w-4 h-4" />}
        name="DC Power Supply"
        spec={`0–24 V · ${voltage.toFixed(1)} V`}
        active={selectedPart === 'supply'}
        onClick={() => { setSelectedPart('supply'); setInspectorTab('controls'); }}
      />
      <ApparatusItem
        icon={<ToggleRight className="w-4 h-4" />}
        name="Knife Switch"
        spec={isSwitchClosed ? 'Closed (ON)' : 'Open (OFF)'}
        active={selectedPart === 'switch'}
        onClick={() => { setSelectedPart('switch'); setIsSwitchClosed(s => !s); }}
      />
      <ApparatusItem
        icon={<Cpu className="w-4 h-4" />}
        name="Axial Resistor"
        spec={`R = ${resistance} Ω`}
        active={selectedPart === 'resistor'}
        onClick={() => { setSelectedPart('resistor'); setInspectorTab('controls'); }}
      />
      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-2">Measuring Meters</div>
      <ApparatusItem
        icon={<Gauge className="w-4 h-4" />}
        name="Ammeter (Series)"
        spec={`${current.toFixed(3)} A`}
        active={selectedPart === 'ammeter'}
        onClick={() => { setSelectedPart('ammeter'); setInspectorTab('data'); }}
      />
      <ApparatusItem
        icon={<Activity className="w-4 h-4" />}
        name="Voltmeter (Parallel)"
        spec={`${(isSwitchClosed ? voltage : 0).toFixed(1)} V`}
        active={selectedPart === 'voltmeter'}
        onClick={() => { setSelectedPart('voltmeter'); setInspectorTab('data'); }}
      />
      <div className="mt-3 p-2.5 rounded-lg bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
        Click the knife switch on the bench to break or close the circuit, or select any instrument to adjust it.
      </div>
    </>
  );

  const inspectorContent = inspectorTab === 'controls' ? (
    <div className="space-y-4">
      {/* Live LCD Summary */}
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">Current (I)</div>
          <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-teal-400">
            {current.toFixed(3)} <span className="text-[10px] font-normal text-slate-400">A</span>
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">Power (P)</div>
          <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-amber-400">
            {power.toFixed(2)} <span className="text-[10px] font-normal text-slate-400">W</span>
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-4">
        <div className="space-y-1">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Variable Isolation
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'free', label: 'Free' },
                { id: 'isolate-v', label: 'Vary V (R fixed)' },
                { id: 'isolate-r', label: 'Vary R (V fixed)' }
              ] as const
            ).map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setIsolationMode(opt.id)}
                className={`py-1 px-1.5 rounded-md text-[10px] font-semibold border transition-colors ${
                  isolationMode === opt.id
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
          label="DC Supply Voltage (V)"
          ariaLabel="Power supply voltage in volts"
          value={voltage}
          displayValue={`${voltage} V (±0.02)`}
          min={1}
          max={24}
          step={1}
          disabled={isolationMode === 'isolate-r'}
          ticks={['1V', '12V', '24V']}
          onChange={setVoltage}
        />

        <InspectorSlider
          label="Resistor Value (R)"
          ariaLabel="Resistor value in ohms"
          value={resistance}
          displayValue={`${resistance} Ω (±5%)`}
          min={10}
          max={200}
          step={5}
          disabled={isolationMode === 'isolate-v'}
          ticks={['10Ω', '100Ω', '200Ω']}
          accentClass="accent-amber-500"
          onChange={setResistance}
        />

        <button
          type="button"
          onClick={() => setRealisticTolerance(t => !t)}
          className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors flex items-center justify-between ${
            realisticTolerance
              ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200'
              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <span>Meter Uncertainty (±0.02V, ±0.005A)</span>
          <span className="font-mono">{realisticTolerance ? 'ON' : 'IDEAL'}</span>
        </button>

        {metrics.safetyWarning && (
          <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[11px] text-rose-800 dark:text-rose-200 leading-snug">
            <strong>Safety Fault:</strong> {metrics.safetyWarning}
          </div>
        )}

        {/* Quick Resistor Presets */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-slate-500">Standard resistor presets</div>
          <div className="grid grid-cols-4 gap-1.5">
            {[20, 40, 100, 200].map(val => (
              <button
                key={val}
                type="button"
                onClick={() => setResistance(val)}
                className={`py-1.5 rounded-md text-[11px] font-mono font-semibold border transition-colors ${
                  resistance === val
                    ? 'bg-amber-500/15 border-amber-500 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
                }`}
              >
                {val}Ω
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <button
          type="button"
          onClick={() => setIsSwitchClosed(s => !s)}
          className={`w-full py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border ${
            isSwitchClosed
              ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 hover:bg-rose-100'
              : 'bg-emerald-600 text-white border-transparent hover:bg-emerald-500'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>{isSwitchClosed ? 'Open Knife Switch' : 'Close Knife Switch'}</span>
        </button>

        <button
          type="button"
          onClick={handleRecordPoint}
          disabled={!isSwitchClosed}
          className="w-full py-2 px-3 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-500 text-white flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Record Reading to Table</span>
        </button>
      </div>
    </div>
  ) : inspectorTab === 'data' ? (
    <div className="space-y-4">
      {/* Live V-I or Power Representation Plot */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => setGraphMode('vi')}
              className={`px-2 py-1 ${graphMode === 'vi' ? 'bg-teal-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
            >
              V–I Linear
            </button>
            <button
              type="button"
              onClick={() => setGraphMode('pv')}
              className={`px-2 py-1 ${graphMode === 'pv' ? 'bg-amber-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
            >
              P–V Quadratic
            </button>
          </div>
          <span className="font-mono text-[10px] text-slate-500">
            {graphMode === 'vi' ? 'Slope = 1/R' : 'P = V²/R'}
          </span>
        </div>
        <svg viewBox="0 0 280 155" className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-mono">
          {/* Grid */}
          {[40, 80, 120, 160, 200, 240].map(x => (
            <line key={x} x1={x} y1="16" x2={x} y2="128" stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeWidth="1" />
          ))}
          {[32, 56, 80, 104].map(y => (
            <line key={y} x1="36" y1={y} x2="262" y2={y} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeWidth="1" />
          ))}
          <line x1="36" y1="128" x2="262" y2="128" stroke="#64748b" strokeWidth="1.5" />
          <line x1="36" y1="16" x2="36" y2="128" stroke="#64748b" strokeWidth="1.5" />
          <text x="150" y="147" textAnchor="middle" fill="#64748b" fontSize="9">Voltage V (0–24 V)</text>
          <text x="12" y="72" textAnchor="middle" fill="#64748b" fontSize="8" transform="rotate(-90 12 72)">
            {graphMode === 'vi' ? 'I (A)' : 'P (W)'}
          </text>

          {graphMode === 'vi' ? (
            <>
              <line
                x1="36"
                y1="128"
                x2={36 + 220}
                y2={Math.max(16, 128 - (24 / resistance / 1.5) * 105)}
                stroke="#0d9488"
                strokeWidth="1.5"
                strokeDasharray="4 3"
                opacity="0.6"
              />
              {dataPoints.map((pt, i) => {
                const px = 36 + (pt.voltage / 24) * 220;
                const py = Math.max(18, 128 - (pt.current / 1.5) * 105);
                return (
                  <circle key={i} cx={px} cy={py} r="4" fill="#0d9488" stroke="#ffffff" strokeWidth="1.5" />
                );
              })}
              {isSwitchClosed && (
                <circle
                  cx={36 + (measuredVoltage / 24) * 220}
                  cy={Math.max(18, 128 - (current / 1.5) * 105)}
                  r="5"
                  fill="#f59e0b"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              )}
            </>
          ) : (
            <>
              <path
                d={Array.from({ length: 13 }, (_, idx) => {
                  const v = idx * 2;
                  const p = (v * v) / resistance;
                  const px = 36 + (v / 24) * 220;
                  const py = Math.max(16, 128 - (p / 15) * 105);
                  return `${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
                }).join(' ')}
                fill="none"
                stroke="#d97706"
                strokeWidth="1.6"
                strokeDasharray="4 3"
              />
              {dataPoints.map((pt, i) => {
                const px = 36 + (pt.voltage / 24) * 220;
                const py = Math.max(18, 128 - (pt.powerW / 15) * 105);
                return (
                  <circle key={i} cx={px} cy={py} r="4" fill="#d97706" stroke="#ffffff" strokeWidth="1.5" />
                );
              })}
              {isSwitchClosed && (
                <circle
                  cx={36 + (measuredVoltage / 24) * 220}
                  cy={Math.max(18, 128 - (power / 15) * 105)}
                  r="5"
                  fill="#e11d48"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              )}
            </>
          )}
        </svg>
      </div>

      {/* Data Table */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Logged Measurements</span>
          <button
            type="button"
            onClick={handleReset}
            className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
        </div>
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-lg">
          <table className="w-full text-left text-[11px] font-mono tabular-nums">
            <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="py-1.5 px-2">V</th>
                <th className="py-1.5 px-2">I (A)</th>
                <th className="py-1.5 px-2">V/I (Ω)</th>
                <th className="py-1.5 px-2 text-right">Match</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {dataPoints.map((pt, idx) => (
                <tr key={idx}>
                  <td className="py-1.5 px-2 text-teal-600 dark:text-teal-400 font-semibold">{pt.voltage} V</td>
                  <td className="py-1.5 px-2">{pt.current.toFixed(3)}</td>
                  <td className="py-1.5 px-2 font-semibold">{pt.calculatedR}</td>
                  <td className="py-1.5 px-2 text-right">
                    <CheckCircle2 className={`w-3.5 h-3.5 inline ${Math.abs(pt.calculatedR - resistance) <= 0.5 ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-600'}`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="p-2.5 rounded-lg bg-teal-50 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-900 text-[11px] text-teal-900 dark:text-teal-200">
        {allMatch
          ? `All ${dataPoints.length} logged points maintain V/I ≈ ${resistance} Ω, confirming Ohmic linearity.`
          : `${matchingPoints.length} of ${dataPoints.length} points match R = ${resistance} Ω. Log points at the new resistance or reset.`}
      </div>
    </div>
  ) : (
    <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 font-mono text-center space-y-1">
        <div className="text-sm font-bold text-slate-900 dark:text-white">V = I × R</div>
        <div className="text-[11px] text-slate-500">I = V / R · P = V × I = I²R</div>
      </div>
      <p>
        At constant temperature, current through an Ohmic conductor is directly proportional to the potential difference across it.
      </p>
      <ul className="space-y-1.5 list-disc pl-4 text-[11px]">
        <li>Ammeter (A) is connected in <strong>series</strong> to measure total current.</li>
        <li>Voltmeter (V) is connected in <strong>parallel</strong> across the resistor to measure potential drop.</li>
        <li>Resistor color bands update live to reflect standard 4-band EIA coding.</li>
      </ul>
    </div>
  );

  return (
    <LabWorkbench
      stageTitle="Series DC Circuit Bench"
      stageSubtitle="V = I · R"
      statusLabel={
        metrics.safetyWarning
          ? metrics.isOverloaded
            ? `Overload · ${power.toFixed(1)} W`
            : `Over-range · ${current.toFixed(2)} A`
          : isSwitchClosed
            ? `Energized · ${current.toFixed(3)} A`
            : 'Switch open (0 A)'
      }
      statusTone={!isSwitchClosed || Boolean(metrics.safetyWarning) ? 'warning' : 'nominal'}
      shelfTitle="Electrical Apparatus"
      shelfContent={shelfContent}
      inspectorTabs={[
        { id: 'controls', label: 'Controls' },
        { id: 'data', label: 'V–I Graph' },
        { id: 'notes', label: 'Formula' }
      ]}
      activeInspectorTab={inspectorTab}
      onInspectorTabChange={setInspectorTab}
      inspectorContent={inspectorContent}
      toolbarActions={
        <>
          <button
            type="button"
            onClick={() => setIsSwitchClosed(s => !s)}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              isSwitchClosed
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'bg-emerald-600 text-white hover:bg-emerald-500'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{isSwitchClosed ? 'Open Switch' : 'Close Switch'}</span>
          </button>
          <button
            type="button"
            onClick={handleRecordPoint}
            disabled={!isSwitchClosed}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-teal-600 text-white hover:bg-teal-500 disabled:opacity-45 flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Point</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Reset circuit"
            aria-label="Reset circuit"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </>
      }
    >
      {({ showLabels }) => (
        <svg viewBox="0 0 760 400" className="w-full h-full max-w-[780px] select-none">
          <defs>
            <linearGradient id="psuBody" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
            <linearGradient id="meterHousing" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <linearGradient id="resistorBody" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f5e6c8" />
              <stop offset="45%" stopColor="#e8cfa0" />
              <stop offset="100%" stopColor="#c4a265" />
            </linearGradient>
            <linearGradient id="brassMetal" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
            <filter id="dropShadow" x="-15%" y="-15%" width="130%" height="140%">
              <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#0f172a" floodOpacity="0.28" />
            </filter>
          </defs>

          {/* Subtle Bench Contact Shadows */}
          <ellipse cx="145" cy="340" rx="88" ry="12" fill="#0f172a" opacity="0.16" />
          <ellipse cx="380" cy="326" rx="95" ry="9" fill="#0f172a" opacity="0.14" />
          <ellipse cx="615" cy="336" rx="80" ry="11" fill="#0f172a" opacity="0.16" />

          {/* INSULATED JUMPER CABLES (Main Series Loop) */}
          {/* Red positive cable: PSU+ -> Switch Left */}
          <path
            d="M 190 198 C 228 198, 224 92, 315 92"
            fill="none"
            stroke="#dc2626"
            strokeWidth="7"
            strokeLinecap="round"
          />
          {/* Red cable: Switch Right -> Ammeter + */}
          <path
            d="M 445 92 C 538 92, 540 135, 570 165"
            fill="none"
            stroke="#dc2626"
            strokeWidth="7"
            strokeLinecap="round"
          />
          {/* Blue cable: Ammeter - -> Resistor Right */}
          <path
            d="M 655 245 C 668 308, 560 314, 488 292"
            fill="none"
            stroke="#0284c7"
            strokeWidth="7"
            strokeLinecap="round"
          />
          {/* Black negative return cable: Resistor Left -> PSU- */}
          <path
            d="M 272 292 C 218 308, 222 252, 190 252"
            fill="none"
            stroke="#1e293b"
            strokeWidth="7"
            strokeLinecap="round"
          />

          {/* Voltmeter Parallel Leads (Dashed purple probe wires) */}
          <path
            d="M 290 292 C 290 232, 312 206, 336 196"
            fill="none"
            stroke="#7c3aed"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M 470 292 C 470 232, 448 206, 424 196"
            fill="none"
            stroke="#7c3aed"
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          {/* Animated Electron/Current Flow Overlay */}
          {isSwitchClosed && current > 0 && (
            <g className="pointer-events-none">
              <path
                d="M 190 198 C 228 198, 224 92, 315 92"
                fill="none"
                stroke="#fde047"
                strokeWidth="2.5"
                strokeDasharray="6 14"
                className="animate-lab-flow"
                style={{ animationDuration: animDuration }}
              />
              <path
                d="M 445 92 C 538 92, 540 135, 570 165"
                fill="none"
                stroke="#fde047"
                strokeWidth="2.5"
                strokeDasharray="6 14"
                className="animate-lab-flow"
                style={{ animationDuration: animDuration }}
              />
              <path
                d="M 655 245 C 668 308, 560 314, 488 292"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.5"
                strokeDasharray="6 14"
                className="animate-lab-flow"
                style={{ animationDuration: animDuration }}
              />
              <path
                d="M 272 292 C 218 308, 222 252, 190 252"
                fill="none"
                stroke="#5eead4"
                strokeWidth="2.5"
                strokeDasharray="6 14"
                className="animate-lab-flow"
                style={{ animationDuration: animDuration }}
              />
            </g>
          )}

          {/* 1. BENCHTOP DC POWER SUPPLY UNIT */}
          <g
            transform="translate(65, 130)"
            filter="url(#dropShadow)"
            className="cursor-pointer"
            onClick={() => { setSelectedPart('supply'); setInspectorTab('controls'); }}
          >
            <rect
              x="0"
              y="0"
              width="132"
              height="198"
              rx="10"
              fill="url(#psuBody)"
              stroke={selectedPart === 'supply' ? '#2dd4bf' : '#475569'}
              strokeWidth={selectedPart === 'supply' ? '2.5' : '1.5'}
            />
            {/* Front Panel */}
            <rect x="10" y="12" width="112" height="174" rx="6" fill="#0f172a" stroke="#334155" strokeWidth="1" />
            <text x="66" y="29" textAnchor="middle" fill="#94a3b8" fontSize="8" fontWeight="700" letterSpacing="1">
              DC POWER SUPPLY
            </text>
            {/* Green LED Readout Screen */}
            <rect x="18" y="38" width="96" height="44" rx="4" fill="#052e16" stroke="#166534" strokeWidth="1.5" />
            <text x="104" y="61" textAnchor="end" fill="#4ade80" fontSize="20" fontFamily="monospace" fontWeight="700">
              {voltage.toFixed(1)}
            </text>
            <text x="104" y="75" textAnchor="end" fill="#86efac" fontSize="8" fontFamily="monospace">
              VOLTS · {(current).toFixed(2)} A
            </text>
            {/* Rotary Voltage Knob */}
            <g transform="translate(66, 118)">
              <circle cx="0" cy="0" r="22" fill="#334155" stroke="#64748b" strokeWidth="2" />
              <circle cx="0" cy="0" r="15" fill="#1e293b" />
              <g transform={`rotate(${-130 + (voltage / 24) * 260})`}>
                <line x1="0" y1="0" x2="0" y2="-13" stroke="#2dd4bf" strokeWidth="3" strokeLinecap="round" />
              </g>
            </g>
            {/* Rubber Feet */}
            <rect x="14" y="196" width="20" height="6" rx="2" fill="#0f172a" />
            <rect x="98" y="196" width="20" height="6" rx="2" fill="#0f172a" />
            {/* Banana Binding Posts */}
            <circle cx="125" cy="68" r="9" fill="#dc2626" stroke="#fecaca" strokeWidth="1.5" />
            <text x="111" y="71" textAnchor="end" fill="#fca5a5" fontSize="9" fontWeight="bold">+</text>
            <circle cx="125" cy="122" r="9" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
            <text x="111" y="125" textAnchor="end" fill="#cbd5e1" fontSize="11" fontWeight="bold">−</text>
            {/* Power LED */}
            <circle cx="28" cy="166" r="4" fill={isSwitchClosed ? '#22c55e' : '#f59e0b'} />
            <text x="38" y="169" fill="#94a3b8" fontSize="7" fontFamily="monospace">
              {isSwitchClosed ? 'LOAD ON' : 'STANDBY'}
            </text>
          </g>

          {/* 2. CLICKABLE KNIFE SWITCH (Bakelite & Brass) */}
          <g
            transform="translate(380, 92)"
            filter="url(#dropShadow)"
            className="cursor-pointer"
            onClick={() => { setSelectedPart('switch'); setIsSwitchClosed(s => !s); }}
          >
            {/* Bakelite Base Block */}
            <rect
              x="-76"
              y="-14"
              width="152"
              height="38"
              rx="6"
              fill="#292524"
              stroke={selectedPart === 'switch' ? '#2dd4bf' : '#575a5e'}
              strokeWidth={selectedPart === 'switch' ? '2.5' : '1.5'}
            />
            <rect x="-70" y="-8" width="140" height="26" rx="4" fill="#3f3a36" />
            {/* Left & Right Brass Posts */}
            <circle cx="-62" cy="0" r="8" fill="url(#brassMetal)" stroke="#78350f" strokeWidth="1" />
            <circle cx="62" cy="0" r="8" fill="url(#brassMetal)" stroke="#78350f" strokeWidth="1" />
            {/* Brass Contact Jaw */}
            <rect x="44" y="-10" width="10" height="20" rx="2" fill="url(#brassMetal)" />
            {/* Pivoting Knife Blade */}
            <g transform={`translate(-62, 0) rotate(${isSwitchClosed ? 0 : -34})`} style={{ transition: 'transform 180ms ease-out' }}>
              <line x1="0" y1="0" x2="108" y2="0" stroke="url(#brassMetal)" strokeWidth="6" strokeLinecap="round" />
              {/* Insulated Handle */}
              <rect x="96" y="-8" width="28" height="16" rx="5" fill={isSwitchClosed ? '#0d9488' : '#e11d48'} stroke="#f8fafc" strokeWidth="1" />
            </g>
            {showLabels && (
              <text x="0" y="42" textAnchor="middle" fill="#475569" fontSize="10" fontWeight="600" className="dark:fill-slate-300">
                Knife Switch ({isSwitchClosed ? 'Closed' : 'Open'}) — click to toggle
              </text>
            )}
          </g>

          {/* 3. ANALOG + DIGITAL AMMETER (Right) */}
          <g
            transform="translate(555, 130)"
            filter="url(#dropShadow)"
            className="cursor-pointer"
            onClick={() => { setSelectedPart('ammeter'); setInspectorTab('data'); }}
          >
            <rect
              x="0"
              y="0"
              width="124"
              height="164"
              rx="10"
              fill="url(#meterHousing)"
              stroke={selectedPart === 'ammeter' ? '#fbbf24' : '#475569'}
              strokeWidth={selectedPart === 'ammeter' ? '2.5' : '1.5'}
            />
            {/* Analog Dial Face */}
            <rect x="12" y="14" width="100" height="72" rx="6" fill="#fefce8" stroke="#cbd5e1" strokeWidth="1.5" />
            <path d="M 24 72 A 40 40 0 0 1 100 72" fill="none" stroke="#94a3b8" strokeWidth="1.5" />
            {[0, 0.25, 0.5, 0.75, 1].map((f, i) => {
              const a = (-48 + f * 96) * (Math.PI / 180);
              return (
                <line
                  key={i}
                  x1={62 + Math.sin(a) * 34}
                  y1={76 - Math.cos(a) * 34}
                  x2={62 + Math.sin(a) * 41}
                  y2={76 - Math.cos(a) * 41}
                  stroke="#334155"
                  strokeWidth="1.5"
                />
              );
            })}
            <text x="62" y="62" textAnchor="middle" fill="#b45309" fontSize="14" fontWeight="800">A</text>
            {/* Moving Needle */}
            <g transform={`translate(62, 76) rotate(${ammeterNeedleAngle})`} style={{ transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)' }}>
              <line x1="0" y1="0" x2="0" y2="-40" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" />
            </g>
            <circle cx="62" cy="76" r="4" fill="#1e293b" />
            {/* Digital Readout */}
            <rect x="14" y="96" width="96" height="30" rx="4" fill="#090d16" stroke="#334155" />
            <text x="102" y="116" textAnchor="end" fill="#fbbf24" fontSize="14" fontFamily="monospace" fontWeight="700">
              {current.toFixed(3)} A
            </text>
            {/* Binding Posts */}
            <circle cx="28" cy="146" r="7" fill="#dc2626" stroke="#fecaca" strokeWidth="1.5" />
            <circle cx="96" cy="146" r="7" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.5" />
            {showLabels && (
              <text x="62" y="182" textAnchor="middle" fill="#475569" fontSize="10" fontWeight="600" className="dark:fill-slate-300">
                DC Ammeter (Series)
              </text>
            )}
          </g>

          {/* 4. PARALLEL VOLTMETER (Center above resistor) */}
          <g
            transform="translate(332, 162)"
            filter="url(#dropShadow)"
            className="cursor-pointer"
            onClick={() => { setSelectedPart('voltmeter'); setInspectorTab('data'); }}
          >
            <rect
              x="0"
              y="0"
              width="96"
              height="68"
              rx="8"
              fill="url(#meterHousing)"
              stroke={selectedPart === 'voltmeter' ? '#a855f7' : '#64748b'}
              strokeWidth={selectedPart === 'voltmeter' ? '2.5' : '1.5'}
            />
            <rect x="8" y="8" width="80" height="34" rx="4" fill="#f5f3ff" />
            <path d="M 18 36 A 30 30 0 0 1 78 36" fill="none" stroke="#a78bfa" strokeWidth="1.5" />
            <g transform={`translate(48, 38) rotate(${voltmeterNeedleAngle})`} style={{ transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)' }}>
              <line x1="0" y1="0" x2="0" y2="-24" stroke="#7c3aed" strokeWidth="1.8" strokeLinecap="round" />
            </g>
            <circle cx="48" cy="38" r="3" fill="#4c1d95" />
            <text x="48" y="59" textAnchor="middle" fill="#e9d5ff" fontSize="11" fontFamily="monospace" fontWeight="700">
              V = {(isSwitchClosed ? voltage : 0).toFixed(1)} V
            </text>
          </g>

          {/* 5. MOUNTED CERAMIC AXIAL RESISTOR */}
          <g
            transform="translate(380, 292)"
            filter="url(#dropShadow)"
            className="cursor-pointer"
            onClick={() => { setSelectedPart('resistor'); setInspectorTab('controls'); }}
          >
            {/* Ceramic Mounting Block */}
            <rect
              x="-112"
              y="-10"
              width="224"
              height="34"
              rx="6"
              fill="#e2e8f0"
              stroke={selectedPart === 'resistor' ? '#f59e0b' : '#94a3b8'}
              strokeWidth={selectedPart === 'resistor' ? '2.5' : '1.5'}
            />
            {/* Metal Axial Leads */}
            <line x1="-102" y1="0" x2="102" y2="0" stroke="#94a3b8" strokeWidth="6" />
            {/* Binding Posts */}
            <circle cx="-100" cy="0" r="8" fill="url(#brassMetal)" stroke="#78350f" />
            <circle cx="100" cy="0" r="8" fill="url(#brassMetal)" stroke="#78350f" />
            {/* Cylindrical Resistor Body */}
            <rect x="-58" y="-17" width="116" height="34" rx="11" fill="url(#resistorBody)" stroke="#a16207" strokeWidth="1.5" />
            {/* Specular highlight */}
            <rect x="-50" y="-12" width="100" height="6" rx="3" fill="#ffffff" opacity="0.45" />
            {/* Color Code Bands */}
            <rect x="-34" y="-16" width="9" height="32" fill={bands[0]} />
            <rect x="-14" y="-16" width="9" height="32" fill={bands[1]} />
            <rect x="6" y="-16" width="9" height="32" fill={bands[2]} />
            <rect x="30" y="-16" width="7" height="32" fill="#d97706" /> {/* ±5% gold */}
            {showLabels && (
              <text x="0" y="42" textAnchor="middle" fill="#475569" fontSize="11" fontWeight="700" fontFamily="monospace" className="dark:fill-slate-200">
                Load Resistor: R = {resistance} Ω (±5%)
              </text>
            )}
          </g>
        </svg>
      )}
    </LabWorkbench>
  );
};

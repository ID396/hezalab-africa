/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Flame, ShieldAlert, Sparkles, RefreshCw, Thermometer, TestTube2, Beaker } from 'lucide-react';
import { LabWorkbench, ApparatusItem } from '../../lab/LabWorkbench';

type ReactionKey = 'displacement' | 'acid_metal' | 'precipitation';

interface ReactionConfig {
  key: ReactionKey;
  shortName: string;
  name: string;
  category: string;
  equation: string;
  netIonic: string;
  reactants: string[];
  products: string[];
  initialTemp: number;
  finalTemp: number;
  observableChanges: string[];
  safetyNotes: string;
  gasTest?: string;
}

const REACTIONS: Record<ReactionKey, ReactionConfig> = {
  displacement: {
    key: 'displacement',
    shortName: 'Fe + CuSO₄',
    name: 'Single Displacement: Iron & Copper Sulfate',
    category: 'Redox / Single Replacement',
    equation: 'Fe(s) + CuSO₄(aq) → FeSO₄(aq) + Cu(s)',
    netIonic: 'Fe(s) + Cu²⁺(aq) → Fe²⁺(aq) + Cu(s)',
    reactants: ['Iron (Fe) Nail', '0.5 M Copper(II) Sulfate (CuSO₄, Blue)'],
    products: ['Iron(II) Sulfate (FeSO₄, Pale Green)', 'Solid Copper (Cu, Reddish-brown)'],
    initialTemp: 22,
    finalTemp: 26,
    observableChanges: [
      'Blue solution gradually turns pale green as Fe²⁺ ions form.',
      'Iron nail develops a granular reddish-brown copper coating.',
      'Mild exothermic temperature rise (+4°C).'
    ],
    safetyNotes: 'Copper sulfate is harmful if swallowed and irritates skin. Wear nitrile gloves.'
  },
  acid_metal: {
    key: 'acid_metal',
    shortName: 'Zn + HCl',
    name: 'Gas Evolution: Zinc & Hydrochloric Acid',
    category: 'Acid–Metal Effervescence',
    equation: 'Zn(s) + 2HCl(aq) → ZnCl₂(aq) + H₂(g)↑',
    netIonic: 'Zn(s) + 2H⁺(aq) → Zn²⁺(aq) + H₂(g)↑',
    reactants: ['Zinc (Zn) Granules', '1.0 M Hydrochloric Acid (HCl, Clear)'],
    products: ['Aqueous Zinc Chloride (ZnCl₂)', 'Hydrogen Gas (H₂ bubbles)'],
    initialTemp: 21,
    finalTemp: 44,
    observableChanges: [
      'Vigorous effervescence of colorless, odorless H₂ bubbles.',
      'Zinc granules gradually shrink as they dissolve.',
      'Strong exothermic reaction (+23°C temperature spike).'
    ],
    safetyNotes: 'Acid is corrosive; hydrogen gas is flammable. Keep open flames away until splint testing.',
    gasTest: 'Squeaky Pop Test: A lit wooden splint ignites collected H₂ gas with a sharp pop.'
  },
  precipitation: {
    key: 'precipitation',
    shortName: 'AgNO₃ + NaCl',
    name: 'Double Displacement: Silver Nitrate & Sodium Chloride',
    category: 'Precipitation Reaction',
    equation: 'AgNO₃(aq) + NaCl(aq) → AgCl(s)↓ + NaNO₃(aq)',
    netIonic: 'Ag⁺(aq) + Cl⁻(aq) → AgCl(s)↓',
    reactants: ['0.1 M Silver Nitrate (AgNO₃, Clear)', '0.1 M Sodium Chloride (NaCl, Clear)'],
    products: ['Silver Chloride (AgCl, White curd precipitate)', 'Aqueous Sodium Nitrate (NaNO₃)'],
    initialTemp: 22,
    finalTemp: 22,
    observableChanges: [
      'Two clear solutions instantly turn milky white with insoluble AgCl.',
      'Suspended particles settle into a dense precipitate layer at the bottom.',
      'No measurable temperature change (athermal reaction).'
    ],
    safetyNotes: 'Silver nitrate stains skin dark grey upon light exposure. Rinse spills immediately.'
  }
};

export const ReactionsSim: React.FC = () => {
  const [selectedKey, setSelectedKey] = useState<ReactionKey>('displacement');
  const [mixedMap, setMixedMap] = useState<Record<ReactionKey, boolean>>({
    displacement: false,
    acid_metal: false,
    precipitation: false
  });
  const [testedGas, setTestedGas] = useState<boolean>(false);
  const [inspectorTab, setInspectorTab] = useState<string>('controls');

  const reaction = REACTIONS[selectedKey];
  const hasMixed = mixedMap[selectedKey];
  const activeTemp = hasMixed ? reaction.finalTemp : reaction.initialTemp;

  const handleMix = () => {
    setMixedMap(prev => ({ ...prev, [selectedKey]: true }));
    setTestedGas(false);
  };

  const handleReset = () => {
    setMixedMap(prev => ({ ...prev, [selectedKey]: false }));
    setTestedGas(false);
  };

  const getTubeLiquid = (key: ReactionKey, mixed: boolean) => {
    if (key === 'displacement') return mixed ? 'rgba(74, 222, 128, 0.52)' : 'rgba(14, 165, 233, 0.68)';
    if (key === 'acid_metal') return 'rgba(186, 230, 253, 0.34)';
    return mixed ? 'rgba(248, 250, 252, 0.96)' : 'rgba(224, 242, 254, 0.28)';
  };

  const tubePositions: { key: ReactionKey; x: number }[] = [
    { key: 'displacement', x: 205 },
    { key: 'acid_metal', x: 350 },
    { key: 'precipitation', x: 495 }
  ];

  const shelfContent = (
    <>
      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-0.5">Reaction Tubes</div>
      {(Object.keys(REACTIONS) as ReactionKey[]).map(key => (
        <ApparatusItem
          key={key}
          icon={<TestTube2 className="w-4 h-4" />}
          name={REACTIONS[key].shortName}
          spec={mixedMap[key] ? 'Combined' : 'Unmixed'}
          active={selectedKey === key}
          onClick={() => {
            setSelectedKey(key);
            setTestedGas(false);
          }}
        />
      ))}

      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-2">Bench Tools</div>
      <ApparatusItem
        icon={<Beaker className="w-4 h-4" />}
        name="Reagent Dropper"
        spec={hasMixed ? 'Already added' : 'Click to mix'}
        onClick={handleMix}
      />
      {reaction.gasTest && (
        <ApparatusItem
          icon={<Flame className="w-4 h-4" />}
          name="Lit Wooden Splint"
          spec="Confirm H₂ gas"
          active={testedGas}
          onClick={() => { if (hasMixed) setTestedGas(true); }}
        />
      )}
    </>
  );

  const inspectorContent = inspectorTab === 'controls' ? (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">Temperature</div>
          <div className="mt-0.5 font-mono tabular-nums text-xl font-bold text-amber-400">
            {activeTemp}°C
          </div>
          <div className="text-[10px] text-slate-300">
            ΔT = {hasMixed ? `+${reaction.finalTemp - reaction.initialTemp}°C` : '0°C'}
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">Tube State</div>
          <div className="mt-1 font-mono text-xs font-bold text-teal-400">
            {hasMixed ? 'ACTIVE' : 'UNMIXED'}
          </div>
          <div className="text-[10px] text-slate-300 truncate">{reaction.shortName}</div>
        </div>
      </div>

      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 font-mono text-xs space-y-1.5">
        <div className="text-[10px] font-sans text-slate-500 font-semibold">Balanced equation</div>
        <div className="font-bold text-slate-900 dark:text-teal-300">{reaction.equation}</div>
        <div className="text-[10px] font-sans text-slate-500 pt-1">Net ionic</div>
        <div className="text-slate-700 dark:text-slate-300">{reaction.netIonic}</div>
      </div>

      <div className="space-y-2">
        <button
          type="button"
          onClick={handleMix}
          disabled={hasMixed}
          className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white flex items-center justify-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{hasMixed ? 'Reactants Combined' : 'Combine Reactants'}</span>
        </button>

        {reaction.gasTest && hasMixed && (
          <button
            type="button"
            onClick={() => setTestedGas(true)}
            className="w-full py-2 px-3 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white flex items-center justify-center gap-1.5"
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Test H₂ Gas with Lit Splint</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleReset}
          className="w-full py-2 px-3 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Clean Active Test Tube</span>
        </button>
      </div>

      {testedGas && reaction.gasTest && (
        <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200">
          {reaction.gasTest}
        </div>
      )}
    </div>
  ) : inspectorTab === 'observations' ? (
    <div className="space-y-3">
      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">Observable Changes</div>
      <div className="space-y-2">
        {reaction.observableChanges.map((change, i) => (
          <div
            key={i}
            className={`p-2.5 rounded-lg text-xs leading-relaxed border ${
              hasMixed
                ? 'bg-teal-50 dark:bg-teal-950/30 border-teal-200 dark:border-teal-900 text-teal-900 dark:text-teal-200'
                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-500'
            }`}
          >
            {change}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-2 text-xs pt-2 border-t border-slate-200 dark:border-slate-800">
        <div>
          <span className="font-semibold text-slate-700 dark:text-slate-200">Reactants: </span>
          <span className="text-slate-600 dark:text-slate-400">{reaction.reactants.join(', ')}</span>
        </div>
        <div>
          <span className="font-semibold text-slate-700 dark:text-slate-200">Products: </span>
          <span className="text-slate-600 dark:text-slate-400">{reaction.products.join(', ')}</span>
        </div>
      </div>
    </div>
  ) : (
    <div className="space-y-3">
      <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <strong className="block font-semibold mb-1">Safety Protocol</strong>
          {reaction.safetyNotes}
        </div>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        Click any of the three borosilicate tubes directly in the wooden rack to inspect it, add reactants, and compare thermal changes on the digital thermometer.
      </p>
    </div>
  );

  const mercuryHeight = Math.min(130, Math.max(20, ((activeTemp - 10) / 45) * 125));

  return (
    <LabWorkbench
      stageTitle="Inorganic Test Tube Rack"
      stageSubtitle={reaction.category}
      statusLabel={hasMixed ? `Reacting · ${activeTemp}°C` : `Ready · ${activeTemp}°C`}
      statusTone={hasMixed ? 'nominal' : 'idle'}
      shelfTitle="Reagent Cabinet"
      shelfContent={shelfContent}
      inspectorTabs={[
        { id: 'controls', label: 'Controls' },
        { id: 'observations', label: 'Changes' },
        { id: 'safety', label: 'Safety' }
      ]}
      activeInspectorTab={inspectorTab}
      onInspectorTabChange={setInspectorTab}
      inspectorContent={inspectorContent}
      toolbarActions={
        <>
          <button
            type="button"
            onClick={handleMix}
            disabled={hasMixed}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-500 disabled:opacity-45 text-white flex items-center gap-1 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{hasMixed ? 'Mixed' : 'Combine'}</span>
          </button>
          {reaction.gasTest && hasMixed && (
            <button
              type="button"
              onClick={() => setTestedGas(true)}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white flex items-center gap-1 whitespace-nowrap"
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Splint Test</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Clean active tube"
            aria-label="Clean active tube"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </>
      }
    >
      {({ showLabels }) => (
        <svg viewBox="0 0 740 400" className="w-full h-full max-w-[760px] select-none">
          <defs>
            <linearGradient id="woodRack" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#b45309" />
              <stop offset="45%" stopColor="#92400e" />
              <stop offset="100%" stopColor="#78350f" />
            </linearGradient>
            <linearGradient id="tubeGlass" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
              <stop offset="28%" stopColor="#ffffff" stopOpacity="0.1" />
              <stop offset="85%" stopColor="#94a3b8" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.3" />
            </linearGradient>
            <filter id="rackShadow" x="-10%" y="-10%" width="120%" height="130%">
              <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#0f172a" floodOpacity="0.22" />
            </filter>
          </defs>

          {/* Bench Shadow */}
          <ellipse cx="350" cy="356" rx="260" ry="12" fill="#0f172a" opacity="0.16" />

          {/* HARDWOOD TEST TUBE RACK (Back Frame) */}
          <g filter="url(#rackShadow)">
            <rect x="112" y="138" width="476" height="16" rx="3" fill="#78350f" />
            <rect x="122" y="106" width="16" height="236" rx="3" fill="url(#woodRack)" />
            <rect x="562" y="106" width="16" height="236" rx="3" fill="url(#woodRack)" />
            <rect x="108" y="328" width="484" height="22" rx="4" fill="url(#woodRack)" />
            <rect x="108" y="328" width="484" height="3" fill="#d97706" opacity="0.45" />
          </g>

          {/* THREE INTERACTIVE BOROSILICATE TEST TUBES */}
          {tubePositions.map(({ key, x }) => {
            const active = selectedKey === key;
            const mixed = mixedMap[key];
            return (
              <g
                key={key}
                transform={`translate(${x}, 92)`}
                className="cursor-pointer"
                onClick={() => {
                  setSelectedKey(key);
                  setTestedGas(false);
                }}
              >
                {/* Selection Halo */}
                {active && (
                  <rect
                    x="-46"
                    y="-22"
                    width="92"
                    height="268"
                    rx="14"
                    fill="#0d9488"
                    fillOpacity="0.08"
                    stroke="#0d9488"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                  />
                )}

                {/* Glass Tube Wall */}
                <path
                  d="M -28 0 L -28 192 A 28 28 0 0 0 28 192 L 28 0"
                  fill="url(#tubeGlass)"
                  stroke={active ? '#0d9488' : '#64748b'}
                  strokeWidth={active ? '2.4' : '1.8'}
                />

                {/* Liquid Fill */}
                <path
                  d="M -26 92 L -26 192 A 26 26 0 0 0 26 192 L 26 92 Z"
                  fill={getTubeLiquid(key, mixed)}
                  style={{ transition: 'fill 650ms ease' }}
                />
                {/* Meniscus */}
                <ellipse cx="0" cy="92" rx="26" ry="5" fill="#ffffff" opacity="0.38" />

                {/* Reaction-Specific Visual Details */}
                {key === 'displacement' && (
                  <g transform="translate(0, 118) rotate(-10)">
                    <rect
                      x="-5"
                      y="0"
                      width="10"
                      height="92"
                      rx="2"
                      fill={mixed ? '#9a3412' : '#94a3b8'}
                      stroke={mixed ? '#c2410c' : '#475569'}
                      strokeWidth="1.5"
                      style={{ transition: 'fill 700ms ease' }}
                    />
                    <rect x="-10" y="-4" width="20" height="6" rx="2" fill={mixed ? '#9a3412' : '#64748b'} />
                  </g>
                )}

                {key === 'acid_metal' && (
                  <g transform="translate(0, 198)">
                    <circle cx="-11" cy="6" r="5" fill="#cbd5e1" stroke="#64748b" />
                    <circle cx="0" cy="10" r="6" fill="#cbd5e1" stroke="#64748b" />
                    <circle cx="11" cy="7" r="5" fill="#cbd5e1" stroke="#64748b" />
                    {mixed && (
                      <g>
                        {[-9, -2, 6, 12, -5, 3].map((bx, i) => (
                          <circle
                            key={i}
                            cx={bx}
                            cy={-8}
                            r={2.5 + (i % 3)}
                            fill="#ffffff"
                            opacity="0.82"
                            className="animate-lab-rise"
                            style={{ animationDelay: `${i * 0.28}s`, animationDuration: `${1.3 + (i % 2) * 0.45}s` }}
                          />
                        ))}
                      </g>
                    )}
                  </g>
                )}

                {key === 'precipitation' && mixed && (
                  <g transform="translate(0, 200)">
                    <ellipse cx="0" cy="6" rx="23" ry="12" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
                    <circle cx="-10" cy="-18" r="3" fill="#ffffff" opacity="0.9" />
                    <circle cx="8" cy="-32" r="2.8" fill="#ffffff" opacity="0.85" />
                    <circle cx="-2" cy="-50" r="2.5" fill="#ffffff" opacity="0.85" />
                    <circle cx="11" cy="-62" r="2.2" fill="#ffffff" opacity="0.75" />
                  </g>
                )}

                {/* Glass Specular Streak */}
                <path d="M -18 14 L -18 186" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" opacity="0.45" />

                {/* Rolled Lip */}
                <ellipse cx="0" cy="0" rx="31" ry="6.5" fill="rgba(255,255,255,0.28)" stroke="#64748b" strokeWidth="1.8" />

                {/* Wooden Splint Pop Flame on H2 Tube */}
                {key === 'acid_metal' && testedGas && (
                  <g transform="translate(0, -18)">
                    <line x1="-42" y1="-34" x2="-4" y2="6" stroke="#b45309" strokeWidth="5" strokeLinecap="round" />
                    <circle cx="0" cy="0" r="14" fill="#fde047" opacity="0.85" />
                    <circle cx="0" cy="0" r="8" fill="#f97316" />
                    <text x="18" y="-8" fill="#ea580c" fontSize="13" fontWeight="800">
                      POP!
                    </text>
                  </g>
                )}

                {showLabels && (
                  <text
                    x="0"
                    y="272"
                    textAnchor="middle"
                    fill={active ? '#0f766e' : '#475569'}
                    fontSize="11"
                    fontWeight="700"
                    className={active ? 'dark:fill-teal-300' : 'dark:fill-slate-300'}
                  >
                    {REACTIONS[key].shortName}
                  </text>
                )}
              </g>
            );
          })}

          {/* Front Wood Rail (Overlaps middle of tubes for 3D depth) */}
          <rect x="112" y="156" width="476" height="16" rx="3" fill="url(#woodRack)" stroke="#451a03" strokeOpacity="0.35" />

          {/* 4. BENCHTOP LAB THERMOMETER (Right) */}
          <g transform="translate(642, 74)" filter="url(#rackShadow)">
            <rect x="-14" y="0" width="28" height="236" rx="14" fill="#f8fafc" stroke="#64748b" strokeWidth="1.8" />
            <rect x="-4" y="20" width="8" height="170" rx="4" fill="#e2e8f0" />
            <rect
              x="-3"
              y={190 - mercuryHeight}
              width="6"
              height={mercuryHeight}
              rx="3"
              fill="#dc2626"
              style={{ transition: 'all 500ms ease' }}
            />
            <circle cx="0" cy="204" r="14" fill="#dc2626" stroke="#991b1b" strokeWidth="1.5" />
            {[10, 20, 30, 40, 50].map(t => {
              const ty = 190 - ((t - 10) / 45) * 125;
              return (
                <g key={t} transform={`translate(0, ${ty})`}>
                  <line x1="6" y1="0" x2="12" y2="0" stroke="#334155" strokeWidth="1" />
                  <text x="17" y="3" fill="#475569" fontSize="8" fontFamily="monospace" className="dark:fill-slate-300">
                    {t}°
                  </text>
                </g>
              );
            })}
            <g transform="translate(0, 258)">
              <rect x="-26" y="-12" width="52" height="22" rx="4" fill="#0f172a" />
              <text x="0" y="3" textAnchor="middle" fill="#fbbf24" fontSize="11" fontFamily="monospace" fontWeight="700">
                {activeTemp}°C
              </text>
            </g>
          </g>
        </svg>
      )}
    </LabWorkbench>
  );
};

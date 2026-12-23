/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Focus, Sun, RotateCcw, Microscope, Layers } from 'lucide-react';
import { LabWorkbench, ApparatusItem, InspectorSlider } from '../../lab/LabWorkbench';

type SpecimenId = 'onion' | 'cheek' | 'elodea';

interface SpecimenData {
  id: SpecimenId;
  shortName: string;
  name: string;
  type: 'Plant Cell' | 'Animal Cell';
  stain: string;
  description: string;
  organelles: {
    name: string;
    description: string;
    cx: number;
    cy: number;
    r: number;
  }[];
}

const SPECIMENS: Record<SpecimenId, SpecimenData> = {
  onion: {
    id: 'onion',
    shortName: 'Onion Epidermis',
    name: 'Allium Cepa (Onion Epidermal Peel)',
    type: 'Plant Cell',
    stain: 'Dilute Iodine / Lugol Solution',
    description: 'Monolayer of rectangular plant cells showing rigid cellulose cell walls, peripheral cytoplasm, central vacuole, and stained nuclei.',
    organelles: [
      { name: 'Cellulose Cell Wall', description: 'Rigid outer layer providing structural support and preventing osmotic lysis.', cx: 160, cy: 118, r: 22 },
      { name: 'Cell Nucleus', description: 'Dark spherical organelle housing genomic DNA and coordinating transcription.', cx: 235, cy: 165, r: 16 },
      { name: 'Large Central Vacuole', description: 'Fluid-filled compartment maintaining hydrostatic turgor pressure.', cx: 195, cy: 162, r: 22 },
      { name: 'Cytoplasmic Layer', description: 'Intracellular cytosol containing metabolic enzymes.', cx: 255, cy: 132, r: 16 }
    ]
  },
  cheek: {
    id: 'cheek',
    shortName: 'Cheek Epithelium',
    name: 'Human Squamous Epithelial Cheek Cells',
    type: 'Animal Cell',
    stain: 'Methylene Blue Nuclear Dye',
    description: 'Irregular flat polygonal animal cells without cell walls. Granular cytoplasm surrounds a stained central diploid nucleus.',
    organelles: [
      { name: 'Plasma Membrane', description: 'Flexible phospholipid bilayer regulating molecular transport.', cx: 240, cy: 122, r: 20 },
      { name: 'Central Diploid Nucleus', description: 'Deep blue stained organelle containing the 46-chromosome genome.', cx: 240, cy: 160, r: 16 },
      { name: 'Granular Cytoplasm', description: 'Gel-like matrix with mitochondria, ribosomes, and cytoskeleton.', cx: 135, cy: 122, r: 18 }
    ]
  },
  elodea: {
    id: 'elodea',
    shortName: 'Elodea Leaf',
    name: 'Elodea Aquatic Leaf (Living Mount)',
    type: 'Plant Cell',
    stain: 'Unstained (Natural chlorophyll)',
    description: 'Living aquatic plant cells packed with green chloroplasts circulating by cytoplasmic streaming (cyclosis).',
    organelles: [
      { name: 'Chloroplasts', description: 'Biconvex green plastids containing chlorophyll for photosynthesis.', cx: 165, cy: 54, r: 16 },
      { name: 'Cell Wall Matrix', description: 'Intercellular pectin and cellulose framework bounding leaf cells.', cx: 70, cy: 115, r: 18 },
      { name: 'Cyclosis Pathway', description: 'Active rotational current propelled by actin–myosin motor proteins.', cx: 185, cy: 70, r: 18 }
    ]
  }
};

export const MicroscopeSim: React.FC = () => {
  const [selectedSpecimen, setSelectedSpecimen] = useState<SpecimenId>('onion');
  const [magnification, setMagnification] = useState<number>(100);
  const [coarseFocus, setCoarseFocus] = useState<number>(48);
  const [fineFocus, setFineFocus] = useState<number>(50);
  const [stageX, setStageX] = useState<number>(0);
  const [stageY, setStageY] = useState<number>(0);
  const [illumination, setIllumination] = useState<number>(92);
  const [selectedOrganelle, setSelectedOrganelle] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<string>('controls');

  const specimen = SPECIMENS[selectedSpecimen];

  const focusError = Math.abs(coarseFocus - 50) * 1.5 + Math.abs(fineFocus - 50) * 0.4;
  const blurPixels = Math.max(0, (focusError / 100) * 8);
  const isCrisp = blurPixels < 1.0;

  const visualScale = magnification === 40 ? 0.72 : magnification === 100 ? 1 : magnification === 400 ? 1.85 : 2.8;

  const handleResetFocus = () => {
    setCoarseFocus(50);
    setFineFocus(50);
    setStageX(0);
    setStageY(0);
    setIllumination(92);
  };

  const shelfContent = (
    <>
      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-0.5">Prepared Glass Slides</div>
      {(Object.keys(SPECIMENS) as SpecimenId[]).map(id => {
        const s = SPECIMENS[id];
        return (
          <ApparatusItem
            key={id}
            icon={<Layers className="w-4 h-4" />}
            name={s.shortName}
            spec={s.type}
            active={selectedSpecimen === id}
            onClick={() => {
              setSelectedSpecimen(id);
              setSelectedOrganelle(null);
            }}
          />
        );
      })}

      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-2">Turret Objectives</div>
      <div className="grid grid-cols-2 gap-1.5">
        {[
          { mag: 40, label: '4× Scan' },
          { mag: 100, label: '10× Low' },
          { mag: 400, label: '40× High' },
          { mag: 1000, label: '100× Oil' }
        ].map(opt => (
          <button
            key={opt.mag}
            type="button"
            onClick={() => setMagnification(opt.mag)}
            className={`py-2 px-2 rounded-lg text-[11px] font-mono font-semibold border transition-colors ${
              magnification === opt.mag
                ? 'bg-teal-600 text-white border-transparent'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="p-2.5 rounded-lg bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
        <strong className="block text-slate-800 dark:text-slate-100 mb-0.5">Stain:</strong>
        {specimen.stain}
      </div>
    </>
  );

  const inspectorContent = inspectorTab === 'controls' ? (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">Total Mag</div>
          <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-teal-400">
            {magnification}×
          </div>
          <div className="text-[10px] text-slate-300">10× ocular</div>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-900 text-white">
          <div className="text-[10px] text-slate-400">Focus Blur</div>
          <div className={`mt-0.5 font-mono tabular-nums text-lg font-bold ${isCrisp ? 'text-emerald-400' : 'text-amber-400'}`}>
            {blurPixels.toFixed(1)} px
          </div>
          <div className="text-[10px] text-slate-300">{isCrisp ? 'Sharp image' : 'Adjust knobs'}</div>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-4">
        <InspectorSlider
          label="Coarse Focus Knob"
          value={coarseFocus}
          displayValue={`${coarseFocus}`}
          min={0}
          max={100}
          ticks={['0', '50 ideal', '100']}
          onChange={setCoarseFocus}
        />

        <InspectorSlider
          label="Fine Focus Knob"
          value={fineFocus}
          displayValue={`${fineFocus}`}
          min={0}
          max={100}
          ticks={['0', '50 ideal', '100']}
          onChange={setFineFocus}
        />

        <InspectorSlider
          label="Iris Condenser Lamp"
          value={illumination}
          displayValue={`${illumination}%`}
          min={40}
          max={100}
          accentClass="accent-amber-500"
          onChange={setIllumination}
        />

        <div className="grid grid-cols-2 gap-3 pt-1">
          <InspectorSlider
            label="Stage X"
            value={stageX}
            displayValue={`${stageX}`}
            min={-40}
            max={40}
            accentClass="accent-slate-600"
            onChange={setStageX}
          />
          <InspectorSlider
            label="Stage Y"
            value={stageY}
            displayValue={`${stageY}`}
            min={-40}
            max={40}
            accentClass="accent-slate-600"
            onChange={setStageY}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={handleResetFocus}
        className="w-full py-2 px-3 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Center Stage &amp; Auto-Focus</span>
      </button>
    </div>
  ) : (
    <div className="space-y-3">
      <p className="text-[11px] text-slate-500 leading-relaxed">{specimen.description}</p>
      <div className="space-y-2">
        {specimen.organelles.map((org, i) => {
          const active = selectedOrganelle === org.name;
          return (
            <button
              key={i}
              type="button"
              onClick={() => setSelectedOrganelle(active ? null : org.name)}
              className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors ${
                active
                  ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/40 text-teal-900 dark:text-teal-100'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
              }`}
            >
              <div className="font-semibold flex items-center justify-between gap-2">
                <span>{org.name}</span>
                <span className="text-[10px] font-mono text-teal-600 dark:text-teal-400">
                  {active ? 'Active' : 'Pin'}
                </span>
              </div>
              {active && <p className="mt-1 text-[11px] leading-relaxed opacity-90">{org.description}</p>}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <LabWorkbench
      stageTitle="Compound Optical Microscope"
      stageSubtitle={`${specimen.shortName} · ${magnification}×`}
      stageSurface="dark"
      defaultShowGrid={false}
      disableCanvasZoom
      statusLabel={isCrisp ? 'Sharp optical focus' : 'Out of focus — turn dial'}
      statusTone={isCrisp ? 'nominal' : 'warning'}
      shelfTitle="Slide Tray & Lenses"
      shelfContent={shelfContent}
      inspectorTabs={[
        { id: 'controls', label: 'Knobs' },
        { id: 'organelles', label: 'Structures' }
      ]}
      activeInspectorTab={inspectorTab}
      onInspectorTabChange={setInspectorTab}
      inspectorContent={inspectorContent}
      toolbarActions={
        <div className="flex items-center gap-1">
          {[40, 100, 400, 1000].map(mag => (
            <button
              key={mag}
              type="button"
              onClick={() => setMagnification(mag)}
              className={`px-2 py-1 rounded-lg text-[11px] font-mono font-semibold transition-colors whitespace-nowrap ${
                magnification === mag
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {mag}×
            </button>
          ))}
          <span aria-hidden="true" className="h-4 w-px bg-slate-700 mx-1" />
          <button
            type="button"
            onClick={handleResetFocus}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
            title="Auto-focus & center stage"
            aria-label="Auto-focus and center stage"
          >
            <Focus className="w-3.5 h-3.5" />
          </button>
          <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono text-amber-300 px-1">
            <Sun className="w-3 h-3" /> {illumination}%
          </span>
        </div>
      }
    >
      {({ showLabels }) => (
        <div className="relative flex flex-col items-center justify-center w-full h-full">
          {/* Circular Machined Eyepiece Lens Housing */}
          <div className="relative p-3 sm:p-4 rounded-full bg-gradient-to-b from-slate-700 via-slate-900 to-black border border-slate-600/70 shadow-[0_24px_70px_rgba(0,0,0,0.8)]">
            <div
              className="w-[290px] h-[290px] sm:w-[360px] sm:h-[360px] xl:w-[400px] xl:h-[400px] rounded-full border-4 border-slate-950 relative overflow-hidden flex items-center justify-center"
              style={{
                backgroundColor: `rgba(252, 252, 248, ${illumination / 100})`,
                filter: `brightness(${illumination}%)`,
                boxShadow: 'inset 0 0 42px rgba(15, 23, 42, 0.38)'
              }}
            >
              {/* Biological Tissue Layer */}
              <div
                className="w-full h-full relative transition-all duration-150"
                style={{
                  filter: `blur(${blurPixels.toFixed(1)}px)`,
                  transform: `scale(${visualScale}) translate(${stageX}px, ${stageY}px)`
                }}
              >
                <svg viewBox="0 0 380 320" className="w-full h-full select-none">
                  {selectedSpecimen === 'onion' && (
                    <g>
                      {[0, 1, 2, 3].map(row =>
                        [0, 1, 2, 3].map(col => {
                          const ox = -10 + col * 108 + (row % 2) * 32;
                          const oy = 10 + row * 78;
                          return (
                            <g key={`${row}-${col}`}>
                              <rect x={ox} y={oy} width="104" height="74" rx="5" fill="#fef3c7" stroke="#92400e" strokeWidth="3.2" opacity={0.82} />
                              <rect x={ox + 5} y={oy + 5} width="94" height="64" rx="3" fill="#fde68a" opacity={0.32} />
                              <ellipse cx={ox + 70} cy={oy + 37} rx="10" ry="8.5" fill="#78350f" opacity={0.86} />
                              <circle cx={ox + 72} cy={oy + 35} r="3" fill="#451a03" />
                            </g>
                          );
                        })
                      )}
                    </g>
                  )}

                  {selectedSpecimen === 'cheek' && (
                    <g>
                      {[
                        { cx: 125, cy: 112, rot: 14 },
                        { cx: 235, cy: 158, rot: -18 },
                        { cx: 148, cy: 218, rot: 36 }
                      ].map((c, i) => (
                        <g key={i} transform={`translate(${c.cx}, ${c.cy}) rotate(${c.rot})`}>
                          <path
                            d="M -44 -22 Q -22 -48 22 -42 Q 54 -22 48 22 Q 32 52 -22 48 Q -52 32 -44 -22 Z"
                            fill="#bfdbfe"
                            stroke="#2563eb"
                            strokeWidth="2"
                            opacity={0.78}
                          />
                          <circle cx="-16" cy="14" r="2.2" fill="#3b82f6" opacity={0.5} />
                          <circle cx="18" cy="-12" r="1.8" fill="#3b82f6" opacity={0.5} />
                          <circle cx="10" cy="18" r="2.2" fill="#3b82f6" opacity={0.5} />
                          <circle cx="-4" cy="-18" r="1.6" fill="#2563eb" opacity={0.45} />
                          <ellipse cx="0" cy="0" rx="11" ry="9" fill="#1e3a8a" stroke="#1d4ed8" strokeWidth="1.5" />
                          <circle cx="2" cy="-2" r="3" fill="#172554" />
                        </g>
                      ))}
                    </g>
                  )}

                  {selectedSpecimen === 'elodea' && (
                    <g>
                      <rect x="64" y="34" width="252" height="156" rx="8" fill="#f0fdf4" stroke="#166534" strokeWidth="3.5" />
                      <rect x="84" y="54" width="212" height="116" rx="6" fill="#dcfce7" opacity={0.6} />
                      {[
                        { x: 96, y: 52 }, { x: 128, y: 50 }, { x: 164, y: 52 }, { x: 202, y: 50 }, { x: 242, y: 52 }, { x: 280, y: 62 },
                        { x: 284, y: 100 }, { x: 284, y: 140 }, { x: 260, y: 174 }, { x: 215, y: 176 }, { x: 170, y: 174 }, { x: 125, y: 176 },
                        { x: 92, y: 164 }, { x: 88, y: 120 }, { x: 88, y: 80 }
                      ].map((cp, idx) => (
                        <ellipse
                          key={idx}
                          cx={cp.x}
                          cy={cp.y}
                          rx="10"
                          ry="6.5"
                          fill="#16a34a"
                          stroke="#14532d"
                          strokeWidth="1"
                          transform={`rotate(${idx * 24}, ${cp.x}, ${cp.y})`}
                        />
                      ))}
                      <path d="M 118 68 L 254 68" fill="none" stroke="#15803d" strokeWidth="1.5" strokeDasharray="4 3" />
                    </g>
                  )}

                  {specimen.organelles.map((org, idx) => (
                    <g
                      key={idx}
                      className="cursor-pointer"
                      onClick={() => {
                        setSelectedOrganelle(org.name);
                        setInspectorTab('organelles');
                      }}
                    >
                      <circle
                        cx={org.cx}
                        cy={org.cy}
                        r={org.r}
                        fill={selectedOrganelle === org.name ? 'rgba(13, 148, 136, 0.16)' : 'transparent'}
                        stroke={showLabels ? (selectedOrganelle === org.name ? '#0f766e' : 'rgba(15, 23, 42, 0.35)') : 'transparent'}
                        strokeWidth="1.5"
                        strokeDasharray="4 2"
                      />
                    </g>
                  ))}
                </svg>
              </div>

              {/* Etched Ocular Micrometer Reticle */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="absolute top-1/2 left-6 right-6 h-px bg-slate-900/35" />
                <div className="absolute top-6 bottom-6 left-1/2 w-px bg-slate-900/35" />
                <div className="absolute inset-10 rounded-full border border-slate-900/18" />
                {[-3, -2, -1, 1, 2, 3].map(tick => (
                  <div
                    key={tick}
                    className="absolute top-1/2 h-2.5 w-px bg-slate-900/45"
                    style={{ left: `${50 + tick * 8}%`, transform: 'translateY(-50%)' }}
                  />
                ))}
              </div>
            </div>
          </div>

          {showLabels && selectedOrganelle && (
            <div className="mt-3 px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700 text-xs text-slate-200 flex items-center gap-2">
              <Microscope className="w-3.5 h-3.5 text-teal-400" />
              <span className="font-semibold text-teal-300">{selectedOrganelle}</span>
            </div>
          )}
        </div>
      )}
    </LabWorkbench>
  );
};

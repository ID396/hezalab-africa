/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Beaker,
  Flame,
  FlaskConical,
  Gauge,
  Atom,
  Search,
  Trash2,
  RotateCcw,
  Thermometer,
  Droplets,
  Weight,
  Power,
  ArrowDown,
  Sparkles,
  X,
  Zap,
  Eye,
  Microscope,
  ShieldCheck
} from 'lucide-react';
import { LabWorkbench, ApparatusItem, InspectorSlider } from './LabWorkbench';
import { MoleculeViewer3D, MOLECULES, type MoleculeId } from './MoleculeViewer3D';
import {
  DiyApparatusSvg,
  getLiquidHeight,
  getVesselVolumeMl,
  type ActiveAdditionInfo
} from './DiyApparatusSvg';
import {
  EQUIPMENT_REPOSITORY,
  findCoupledHeatPower,
  findTargetVessel,
  type ApparatusCategory,
  type BenchItem,
  type RepositoryItem
} from '../../engines/assemblyEngine';
import {
  REAGENT_META,
  calculateEquilibriumState,
  evaluateMixture,
  type ReagentId
} from '../../engines/chemistryEngine';
import {
  GRAVITY_PRESETS,
  stepGravityBody,
  type GravityPreset
} from '../../engines/gravityEngine';
import {
  calculateIdealGasMetrics,
  createGasParticles,
  stepChamberParticles,
  type SimParticle
} from '../../engines/particleEngine';
import {
  celsiusToKelvin,
  getPhaseState,
  stepThermodynamics
} from '../../engines/thermodynamicsEngine';

type SandboxMode = 'bench' | 'equilibrium' | 'molecules';
type LabSubject = 'physics' | 'chemistry' | 'biology';

const SVG_W = 820;
const SVG_H = 460;
const BENCH_FLOOR_Y = 408;
const TRASH_ZONE = { x: 696, y: 12, w: 112, h: 66 };

const CATEGORY_FILTERS: { id: 'all' | ApparatusCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'glassware', label: 'Glass' },
  { id: 'heating', label: 'Heat' },
  { id: 'reagents', label: 'Reagents' },
  { id: 'sensors', label: 'Sensors' },
  { id: 'physics', label: 'Physics' },
  { id: 'electricity', label: 'Circuits' },
  { id: 'optics', label: 'Optics' },
  { id: 'biology', label: 'Biology' },
  { id: 'support', label: 'Support' }
];

const QUICK_REACTION_PRESETS: {
  id: string;
  title: string;
  equation: string;
  reagents: ReagentId[];
  summary: string;
}[] = [
  {
    id: 'zn-hcl',
    title: 'Hydrogen Evolution',
    equation: 'Zn + 2HCl → ZnCl₂ + H₂↑',
    reagents: ['hcl', 'zn'],
    summary: 'Vigorous gas bubbles and exothermic warming.'
  },
  {
    id: 'nahco3-hcl',
    title: 'CO₂ Fizz',
    equation: 'NaHCO₃ + HCl → NaCl + H₂O + CO₂↑',
    reagents: ['hcl', 'nahco3'],
    summary: 'Rapid effervescence with mild cooling.'
  },
  {
    id: 'agno3-nacl',
    title: 'White Precipitate',
    equation: 'AgNO₃ + NaCl → AgCl↓ + NaNO₃',
    reagents: ['agno3', 'nacl'],
    summary: 'Instant milky-white AgCl solid settles.'
  },
  {
    id: 'fe-cuso4',
    title: 'Single Displacement',
    equation: 'Fe + CuSO₄ → FeSO₄ + Cu↓',
    reagents: ['cuso4', 'fe'],
    summary: 'Blue shifts pale green with copper deposit.'
  },
  {
    id: 'hcl-naoh',
    title: 'Neutralization',
    equation: 'HCl + NaOH → NaCl + H₂O',
    reagents: ['hcl', 'naoh'],
    summary: 'pH converges directly to 7.0.'
  },
  {
    id: 'cuso4-naoh',
    title: 'Blue Precipitate',
    equation: 'CuSO₄ + 2NaOH → Cu(OH)₂↓ + Na₂SO₄',
    reagents: ['cuso4', 'naoh'],
    summary: 'Gelatinous sky-blue hydroxide precipitates.'
  },
  {
    id: 'pb-ki',
    title: 'Golden Rain (PbI₂)',
    equation: 'Pb(NO₃)₂ + 2KI → PbI₂↓ + 2KNO₃',
    reagents: ['pbno32', 'ki'],
    summary: 'Brilliant golden-yellow crystals shimmer down.'
  },
  {
    id: 'starch-iodine',
    title: 'Starch Food Test',
    equation: 'Starch + I₃⁻ → Blue–Black Complex',
    reagents: ['starch', 'iodine'],
    summary: 'Amber iodine turns deep blue-black with starch.'
  }
];

interface MultiItemPreset {
  id: string;
  title: string;
  formula: string;
  summary: string;
  catalogItems?: { id: string; xOffset: number; yOverride?: number }[];
  vesselReagents?: ReagentId[];
  vesselTempC?: number;
}

const BIOLOGY_PRESETS: MultiItemPreset[] = [
  {
    id: 'bio-starch',
    title: 'Starch Food Test',
    formula: 'Starch + I₂/KI → Blue–Black',
    summary: 'Detects starch polysaccharides in plant samples.',
    vesselReagents: ['starch', 'iodine'],
    vesselTempC: 22
  },
  {
    id: 'bio-catalase',
    title: 'Catalase Enzyme Test',
    formula: '2H₂O₂ → 2H₂O + O₂↑',
    summary: 'Observe oxygen bubbling from peroxide breakdown.',
    vesselReagents: ['h2o2'],
    vesselTempC: 37
  },
  {
    id: 'bio-microscopy',
    title: 'Microscopy Bench',
    formula: '40× – 1000× Optics',
    summary: 'Places compound microscope, slide, and agar plate.',
    catalogItems: [
      { id: 'microscope-compound', xOffset: -80 },
      { id: 'glass-slide', xOffset: 10 },
      { id: 'agar-plate', xOffset: 98 }
    ]
  },
  {
    id: 'bio-dna-gel',
    title: 'DNA Gel Electrophoresis',
    formula: 'PCR + Agarose Separation',
    summary: 'Sets up DNA helix, PCR cycler, and gel tank.',
    catalogItems: [
      { id: 'dna-model', xOffset: -102 },
      { id: 'gel-tank', xOffset: 0 },
      { id: 'pcr-cycler', xOffset: 112 }
    ]
  },
  {
    id: 'bio-incubator',
    title: 'Cell & CO₂ Incubation',
    formula: '37 °C Culture · ppm O₂/CO₂',
    summary: 'Incubator with gas respiration sensor & flask.',
    catalogItems: [
      { id: 'incubator', xOffset: -64 },
      { id: 'co2-sensor', xOffset: 34 },
      { id: 'flask-erlenmeyer', xOffset: 108 }
    ]
  },
  {
    id: 'bio-transpiration',
    title: 'Transpiration Potometer',
    formula: 'H₂O Uptake vs. Lux',
    summary: 'Measures plant water loss with lux light meter.',
    catalogItems: [
      { id: 'potometer', xOffset: -48 },
      { id: 'lux-meter', xOffset: 54 }
    ]
  }
];

const PHYSICS_PRESETS: MultiItemPreset[] = [
  {
    id: 'phys-gravity',
    title: 'Gravity Free-Fall Test',
    formula: 'y = ½ g t²',
    summary: 'Drops brass & slotted masses under active gravity.',
    catalogItems: [
      { id: 'lab-weight', xOffset: -42, yOverride: 135 },
      { id: 'slotted-masses', xOffset: 42, yOverride: 135 }
    ]
  },
  {
    id: 'phys-pendulum',
    title: 'Simple Pendulum & Timer',
    formula: 'T = 2π √(L / g)',
    summary: 'Pairs a simple pendulum bob with a stopwatch.',
    catalogItems: [
      { id: 'pendulum', xOffset: -46 },
      { id: 'stopwatch', xOffset: 48 }
    ]
  },
  {
    id: 'phys-ohms',
    title: "Ohm's Law Circuit Rig",
    formula: 'V = I × R',
    summary: 'DC supply, ammeter, sliding rheostat & bulb load.',
    catalogItems: [
      { id: 'dc-supply', xOffset: -120 },
      { id: 'ammeter', xOffset: -22 },
      { id: 'rheostat', xOffset: 76 },
      { id: 'bulb-load', xOffset: 162 }
    ]
  },
  {
    id: 'phys-optics',
    title: 'Optics Dispersion Bench',
    formula: 'n₁ sin θ₁ = n₂ sin θ₂',
    summary: 'Red laser source, glass prism, and convex lens.',
    catalogItems: [
      { id: 'laser-pointer', xOffset: -96 },
      { id: 'glass-prism', xOffset: 6 },
      { id: 'lens-convex', xOffset: 94 }
    ]
  },
  {
    id: 'phys-magnetism',
    title: 'Magnetic Field Explorer',
    formula: 'B-Field Dipole N → S',
    summary: 'Bar magnet, horseshoe magnet, and field compass.',
    catalogItems: [
      { id: 'bar-magnet', xOffset: -86 },
      { id: 'compass', xOffset: 0 },
      { id: 'horseshoe-magnet', xOffset: 86 }
    ]
  },
  {
    id: 'phys-boyles',
    title: "Boyle's Law Pressure Rig",
    formula: 'P₁V₁ = P₂V₂',
    summary: 'Syringe, aneroid barometer, and U-tube manometer.',
    catalogItems: [
      { id: 'boyle-syringe', xOffset: -74 },
      { id: 'barometer', xOffset: 0 },
      { id: 'manometer', xOffset: 78 }
    ]
  }
];

function createInitialBench(): BenchItem[] {
  return [
    {
      instanceId: 'init-zn',
      catalogId: 'reagent-zn',
      name: 'Zinc Granules',
      category: 'reagents',
      x: 112,
      y: BENCH_FLOOR_Y,
      vy: 0,
      width: 52,
      height: 64,
      contents: [],
      temperatureC: 22,
      reagentId: 'zn'
    },
    {
      instanceId: 'init-fe',
      catalogId: 'reagent-fe',
      name: 'Iron Nail',
      category: 'reagents',
      x: 180,
      y: BENCH_FLOOR_Y,
      vy: 0,
      width: 52,
      height: 64,
      contents: [],
      temperatureC: 22,
      reagentId: 'fe'
    },
    {
      instanceId: 'init-beaker',
      catalogId: 'beaker-250',
      name: '250 mL Beaker',
      category: 'glassware',
      x: 310,
      y: BENCH_FLOOR_Y,
      vy: 0,
      width: 92,
      height: 108,
      contents: ['cuso4'],
      temperatureC: 22
    },
    {
      instanceId: 'init-burner',
      catalogId: 'bunsen-burner',
      name: 'Bunsen Burner',
      category: 'heating',
      x: 520,
      y: BENCH_FLOOR_Y,
      vy: 0,
      width: 78,
      height: 74,
      contents: [],
      temperatureC: 22,
      isOn: true,
      powerWatts: 420
    },
    {
      instanceId: 'init-flask',
      catalogId: 'flask-erlenmeyer',
      name: 'Conical Flask',
      category: 'glassware',
      x: 520,
      y: BENCH_FLOOR_Y - 74,
      vy: 0,
      width: 96,
      height: 112,
      contents: ['hcl'],
      temperatureC: 34
    },
    {
      instanceId: 'init-thermo',
      catalogId: 'thermometer',
      name: 'Digital Thermometer',
      category: 'sensors',
      x: 635,
      y: BENCH_FLOOR_Y,
      vy: 0,
      width: 40,
      height: 92,
      contents: [],
      temperatureC: 22
    },
    {
      instanceId: 'init-ph',
      catalogId: 'ph-meter',
      name: 'Digital pH Probe',
      category: 'sensors',
      x: 702,
      y: BENCH_FLOOR_Y,
      vy: 0,
      width: 44,
      height: 92,
      contents: [],
      temperatureC: 22
    }
  ];
}

function getCatalogIcon(item: RepositoryItem) {
  switch (item.category) {
    case 'glassware':
      return item.id === 'flask-erlenmeyer' ? (
        <FlaskConical className="w-4 h-4" />
      ) : (
        <Beaker className="w-4 h-4" />
      );
    case 'heating':
      return item.powerWatts && item.powerWatts < 0 ? (
        <Droplets className="w-4 h-4 text-sky-500" />
      ) : (
        <Flame className="w-4 h-4 text-amber-500" />
      );
    case 'reagents':
      return <Droplets className="w-4 h-4" />;
    case 'sensors':
      return item.id === 'thermometer' ? (
        <Thermometer className="w-4 h-4" />
      ) : (
        <Gauge className="w-4 h-4" />
      );
    case 'physics':
      return <Weight className="w-4 h-4 text-amber-600" />;
    case 'electricity':
      return <Zap className="w-4 h-4 text-yellow-500" />;
    case 'optics':
      return <Eye className="w-4 h-4 text-indigo-500" />;
    case 'biology':
      return <Microscope className="w-4 h-4 text-emerald-600" />;
    case 'support':
      return <ShieldCheck className="w-4 h-4 text-teal-600" />;
  }
}

function findSupportFloorY(item: BenchItem, allItems: BenchItem[]): number {
  let floor = BENCH_FLOOR_Y;
  if (item.category === 'glassware') {
    for (const other of allItems) {
      if (other.instanceId === item.instanceId || other.category !== 'heating') continue;
      if (Math.abs(other.x - item.x) < 62 && item.y <= other.y - other.height + 16) {
        floor = Math.min(floor, other.y - other.height);
      }
    }
  }
  return floor;
}

function findNearestVessel(sensor: BenchItem, allItems: BenchItem[]): BenchItem | null {
  let best: BenchItem | null = null;
  let bestDist = 175;
  for (const item of allItems) {
    if (item.category !== 'glassware') continue;
    const d = Math.hypot(item.x - sensor.x, item.y - sensor.y);
    if (d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best;
}

export const DiyLabSandbox: React.FC = () => {
  const [mode, setMode] = useState<SandboxMode>('bench');

  // --- DIY Bench State ---
  const [items, setItems] = useState<BenchItem[]>(() => createInitialBench());
  const [selectedId, setSelectedId] = useState<string | null>('init-flask');
  const [subject, setSubject] = useState<LabSubject>('chemistry');
  const [inspectorTab, setInspectorTab] = useState<string>('selected');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ApparatusCategory>('all');
  const [gravityEnabled, setGravityEnabled] = useState<boolean>(true);
  const [gravityPresetId, setGravityPresetId] = useState<GravityPreset['id']>('earth');
  const [activityLog, setActivityLog] = useState<string[]>([
    'Starter setup ready: CuSO₄ beaker, heating HCl flask, Zn & Fe reagents.'
  ]);
  const [activeAddition, setActiveAddition] = useState<ActiveAdditionInfo | null>(null);
  const [isShelfDragOver, setIsShelfDragOver] = useState<boolean>(false);
  const [isDraggingItem, setIsDraggingItem] = useState<boolean>(false);
  const [isOverTrash, setIsOverTrash] = useState<boolean>(false);
  const [lastRemovedSnapshot, setLastRemovedSnapshot] = useState<{ items: BenchItem[]; label: string } | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);
  const isOverTrashRef = useRef<boolean>(false);
  const dragHoverTargetIdRef = useRef<string | null>(null);
  const [dragHoverTargetId, setDragHoverTargetId] = useState<string | null>(null);
  const nextInstanceRef = useRef<number>(1);
  const additionIdRef = useRef<number>(1);
  const pourTimerRef = useRef<number | null>(null);
  const applyTimerRef = useRef<number | null>(null);
  const itemsRef = useRef<BenchItem[]>(items);
  itemsRef.current = items;

  const activeGravity = useMemo(
    () => GRAVITY_PRESETS.find(p => p.id === gravityPresetId) ?? GRAVITY_PRESETS[0],
    [gravityPresetId]
  );

  const pushLog = useCallback((entry: string) => {
    setActivityLog(prev => [entry, ...prev].slice(0, 8));
  }, []);

  // --- Equilibrium & Particle Chamber State ---
  const [eqTempC, setEqTempC] = useState<number>(25);
  const [eqVolumeL, setEqVolumeL] = useState<number>(1.2);
  const [eqMoles, setEqMoles] = useState<number>(1.0);
  const [collisionRate, setCollisionRate] = useState<number>(14);
  const chamberCanvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<SimParticle[]>([]);
  const eqParamsRef = useRef({ tempC: eqTempC, volumeL: eqVolumeL, moles: eqMoles });
  eqParamsRef.current = { tempC: eqTempC, volumeL: eqVolumeL, moles: eqMoles };

  // --- 3D Molecule Viewer State ---
  const [moleculeId, setMoleculeId] = useState<MoleculeId>('h2o');
  const [moleculeTempC, setMoleculeTempC] = useState<number>(25);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return EQUIPMENT_REPOSITORY.filter(item => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.spec.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, searchQuery]);

  const selectedItem = useMemo(
    () => items.find(i => i.instanceId === selectedId) ?? null,
    [items, selectedId]
  );

  useEffect(() => {
    return () => {
      if (pourTimerRef.current) window.clearTimeout(pourTimerRef.current);
      if (applyTimerRef.current) window.clearTimeout(applyTimerRef.current);
    };
  }, []);

  const pourReagentIntoVessel = useCallback(
    (
      vesselId: string,
      reagentId: ReagentId,
      sourcePos?: { x: number; y: number },
      sourceBottleId?: string
    ) => {
      const targetVessel = itemsRef.current.find(
        i => i.instanceId === vesselId && i.category === 'glassware'
      );
      if (!targetVessel) return;

      const meta = REAGENT_META[reagentId];
      const alreadyHas = targetVessel.contents.includes(reagentId);
      const previewContents = alreadyHas ? targetVessel.contents : [...targetVessel.contents, reagentId];
      const prevRxn = evaluateMixture(targetVessel.contents);
      const nextRxn = evaluateMixture(previewContents);
      const deltaTemp = nextRxn.id !== prevRxn.id ? nextRxn.deltaTempC : 0;

      // Determine which side above the vessel mouth gives the cleanest tilted-bottle / spatula arc
      let side: 'left' | 'right' = 'right';
      if (sourcePos) {
        side = sourcePos.x < targetVessel.x ? 'left' : 'right';
      } else if (targetVessel.x > SVG_W - 140) {
        side = 'left';
      } else if (targetVessel.x < 140) {
        side = 'right';
      }

      const rimY = targetVessel.y - targetVessel.height;
      const liquidH = getLiquidHeight(targetVessel);
      const liquidTopY =
        liquidH > 0 ? targetVessel.y - liquidH - 1 : targetVessel.y - 6;

      const isClearLiquid =
        meta.state === 'liquid' &&
        (meta.color.includes('rgba(226') ||
          meta.color.includes('rgba(241') ||
          meta.color.includes('rgba(248') ||
          meta.color === '#ffffff' ||
          meta.color === 'rgba(255,255,255,0.2)');

      const additionColor =
        meta.state === 'solid'
          ? reagentId === 'cu'
            ? '#c2410c'
            : reagentId === 'sulfur'
              ? '#facc15'
              : reagentId === 'caco3'
                ? '#f8fafc'
                : reagentId === 'carbon'
                  ? '#1e293b'
                  : reagentId === 'mg' || reagentId === 'na'
                    ? '#e2e8f0'
                    : '#94a3b8'
          : isClearLiquid
            ? 'rgba(186,230,253,0.92)'
            : meta.color;

      const addId = additionIdRef.current++;
      setActiveAddition({
        id: addId,
        vesselId: targetVessel.instanceId,
        reagentId,
        formula: meta.formula,
        name: meta.name,
        state: meta.state,
        color: additionColor,
        side,
        targetX: targetVessel.x,
        targetY: targetVessel.y,
        rimY,
        liquidTopY,
        deltaTempC: deltaTemp,
        sourceBottleId
      });

      if (pourTimerRef.current) window.clearTimeout(pourTimerRef.current);
      if (applyTimerRef.current) window.clearTimeout(applyTimerRef.current);

      // Delay committing the chemical reaction slightly so students see the substance enter, hit the meniscus, and THEN react
      applyTimerRef.current = window.setTimeout(() => {
        let logText = '';
        setItems(prev =>
          prev.map(item => {
            if (item.instanceId !== vesselId || item.category !== 'glassware') return item;
            const hasNow = item.contents.includes(reagentId);
            const nextContents = hasNow ? item.contents : [...item.contents, reagentId];
            const before = evaluateMixture(item.contents);
            const after = evaluateMixture(nextContents);
            const dT = after.id !== before.id ? after.deltaTempC : 0;
            const nextTemp = Math.max(-15, Math.min(100, Number((item.temperatureC + dT).toFixed(1))));
            logText =
              after.id !== before.id && after.id !== 'mixture'
                ? `${after.equation} (${after.deltaTempC >= 0 ? '+' : ''}${after.deltaTempC} °C)`
                : `${meta.state === 'solid' ? 'Dropped' : 'Poured'} ${meta.formula} into ${item.name}.`;
            return {
              ...item,
              contents: nextContents,
              temperatureC: nextTemp
            };
          })
        );
        if (logText) pushLog(logText);
      }, 400);

      pourTimerRef.current = window.setTimeout(() => {
        setActiveAddition(curr => (curr?.id === addId ? null : curr));
      }, 1580);

      setSelectedId(vesselId);
    },
    [pushLog]
  );

  const addCatalogItem = useCallback(
    (catalog: RepositoryItem, dropX?: number, dropY?: number) => {
      const idx = nextInstanceRef.current++;
      const defaultX = 140 + ((idx * 68) % 540);
      const clampedX = Math.max(48, Math.min(SVG_W - 48, dropX ?? defaultX));
      const clampedY = Math.max(96, Math.min(BENCH_FLOOR_Y, dropY ?? (gravityEnabled ? 175 : BENCH_FLOOR_Y)));

      const newItem: BenchItem = {
        instanceId: `item-${idx}-${catalog.id}`,
        catalogId: catalog.id,
        name: catalog.name,
        category: catalog.category,
        shape: catalog.shape,
        x: clampedX,
        y: clampedY,
        vy: 0,
        width: catalog.width,
        height: catalog.height,
        contents: catalog.category === 'glassware' ? ['water'] : [],
        temperatureC: 22,
        isOn: catalog.category === 'heating' ? true : undefined,
        powerWatts: catalog.powerWatts,
        reagentId: catalog.reagentId
      };

      setItems(prev => [...prev, newItem]);
      setSelectedId(newItem.instanceId);
      setInspectorTab('selected');
      pushLog(`Placed ${catalog.name} on bench.`);
    },
    [gravityEnabled, pushLog]
  );

  // Physics (gravity) + Thermodynamics live loop for DIY bench
  useEffect(() => {
    if (mode !== 'bench') return;
    let frameId = 0;
    let lastTime = performance.now();
    let thermoAccum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;
      thermoAccum += dt;
      const shouldStepThermo = thermoAccum >= 0.25;
      const thermoDt = thermoAccum;
      if (shouldStepThermo) thermoAccum = 0;

      const draggedId = draggingRef.current?.id;

      setItems(prev => {
        let changed = false;
        const next = prev.map(item => {
          let updated = item;

          // Gravity step for un-dragged items when enabled
          if (gravityEnabled && item.instanceId !== draggedId) {
            const floorY = findSupportFloorY(item, prev);
            if (item.y < floorY - 0.5 || Math.abs(item.vy) > 0.5) {
              const body = stepGravityBody(
                { x: item.x, y: item.y, vx: 0, vy: item.vy, restitution: item.category === 'physics' ? 0.42 : 0.18 },
                activeGravity.g,
                floorY,
                dt
              );
              if (body.y !== item.y || body.vy !== item.vy) {
                changed = true;
                updated = { ...updated, y: body.y, vy: body.vy };
              }
            }
          }

          // Thermodynamics step for glassware vessels
          if (shouldStepThermo && item.category === 'glassware') {
            const power = findCoupledHeatPower(updated, prev);
            const hasContents = updated.contents.length > 0;
            const massGrams = hasContents ? 100 + updated.contents.length * 25 : 40;
            const out = stepThermodynamics(
              {
                temperatureC: updated.temperatureC,
                massGrams,
                specificHeat: 4.184,
                boilingPointC: 100,
                freezingPointC: 0
              },
              power * 4.2,
              thermoDt
            );
            if (Math.abs(out.temperatureC - updated.temperatureC) >= 0.05) {
              changed = true;
              updated = { ...updated, temperatureC: out.temperatureC };
            }
          }

          return updated;
        });

        return changed ? next : prev;
      });

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [activeGravity.g, gravityEnabled, mode]);

  // Canvas particle & piston engine loop for Equilibrium mode
  useEffect(() => {
    if (mode !== 'equilibrium') return;
    const canvas = chamberCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    particlesRef.current = createGasParticles(42, w, h * 0.65, 68);

    let frameId = 0;
    let lastTime = performance.now();
    let collisionAccum = 0;
    let timerAccum = 0;

    const render = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;

      const { tempC, volumeL, moles } = eqParamsRef.current;
      const metrics = calculateIdealGasMetrics({ moles, volumeLiters: volumeL, temperatureC: tempC });
      const eq = calculateEquilibriumState(tempC, volumeL, moles);

      // Desired active particle count proportional to moles
      const targetCount = Math.max(12, Math.min(72, Math.round(moles * 38)));
      if (particlesRef.current.length < targetCount) {
        const extra = createGasParticles(targetCount - particlesRef.current.length, w, h * 0.6, 68);
        particlesRef.current.push(...extra);
      } else if (particlesRef.current.length > targetCount) {
        particlesRef.current.length = targetCount;
      }

      // Piston height maps volume [0.5 .. 2.5 L] to cylinder headspace
      const minTopY = 26;
      const maxTopY = h - 98;
      const normV = Math.max(0, Math.min(1, (volumeL - 0.5) / 2.0));
      const pistonY = maxTopY - normV * (maxTopY - minTopY);

      const hits = stepChamberParticles(
        particlesRef.current,
        w,
        pistonY + 12,
        h - 4,
        metrics.temperatureK,
        dt
      );
      collisionAccum += hits;
      timerAccum += dt;
      if (timerAccum >= 0.5) {
        setCollisionRate(Math.round(collisionAccum / timerAccum));
        collisionAccum = 0;
        timerAccum = 0;
      }

      ctx.clearRect(0, 0, w, h);

      // Inside chamber tint matching NO2 brown vs N2O4 colorless equilibrium
      ctx.fillStyle = eq.gasColorRgba;
      ctx.fillRect(2, pistonY + 12, w - 4, h - (pistonY + 12) - 2);

      // Draw gas molecules: reddish-brown NO2 vs pale blue-gray N2O4 dimers
      const no2Cutoff = Math.round(particlesRef.current.length * eq.no2Fraction);
      particlesRef.current.forEach((p, idx) => {
        const isNo2 = idx < no2Cutoff;
        ctx.beginPath();
        ctx.arc(p.x, p.y, isNo2 ? p.radius : p.radius + 1.4, 0, Math.PI * 2);
        ctx.fillStyle = isNo2 ? '#9a3412' : '#cbd5e1';
        ctx.fill();
        ctx.strokeStyle = isNo2 ? '#fef3c7' : '#64748b';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // Piston rod & seal head
      ctx.fillStyle = '#475569';
      ctx.fillRect(w / 2 - 12, 0, 24, pistonY);
      const headGrad = ctx.createLinearGradient(0, pistonY, 0, pistonY + 12);
      headGrad.addColorStop(0, '#94a3b8');
      headGrad.addColorStop(0.5, '#e2e8f0');
      headGrad.addColorStop(1, '#334155');
      ctx.fillStyle = headGrad;
      ctx.fillRect(2, pistonY, w - 4, 12);

      // Cylinder glass walls
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frameId);
  }, [mode]);

  const toSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 400, y: 240 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 400, y: 240 };
    const transformed = pt.matrixTransform(ctm.inverse());
    return { x: transformed.x, y: transformed.y };
  };

  const handleBenchPointerDown = (e: React.PointerEvent, item: BenchItem) => {
    e.stopPropagation();
    const coords = toSvgCoords(e.clientX, e.clientY);
    draggingRef.current = {
      id: item.instanceId,
      offsetX: coords.x - item.x,
      offsetY: coords.y - item.y
    };
    setSelectedId(item.instanceId);
    setInspectorTab('selected');
    setIsDraggingItem(true);
    isOverTrashRef.current = false;
    setIsOverTrash(false);
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  };

  const handleBenchPointerMove = (e: React.PointerEvent) => {
    const drag = draggingRef.current;
    if (!drag) return;
    const coords = toSvgCoords(e.clientX, e.clientY);
    const nextX = Math.max(38, Math.min(SVG_W - 38, coords.x - drag.offsetX));
    const nextY = Math.max(60, Math.min(BENCH_FLOOR_Y, coords.y - drag.offsetY));

    const overTrash =
      coords.x >= TRASH_ZONE.x - 10 &&
      coords.x <= TRASH_ZONE.x + TRASH_ZONE.w + 10 &&
      coords.y >= TRASH_ZONE.y - 10 &&
      coords.y <= TRASH_ZONE.y + TRASH_ZONE.h + 18;
    if (overTrash !== isOverTrashRef.current) {
      isOverTrashRef.current = overTrash;
      setIsOverTrash(overTrash);
    }

    setItems(prev => {
      const updated = prev.map(item =>
        item.instanceId === drag.id ? { ...item, x: nextX, y: nextY, vy: 0 } : item
      );
      const source = updated.find(i => i.instanceId === drag.id);
      if (!overTrash && source && source.category === 'reagents') {
        const target = findTargetVessel(source, updated, 96);
        const targetId = target?.instanceId ?? null;
        if (targetId !== dragHoverTargetIdRef.current) {
          dragHoverTargetIdRef.current = targetId;
          setDragHoverTargetId(targetId);
        }
      } else if (dragHoverTargetIdRef.current !== null) {
        dragHoverTargetIdRef.current = null;
        setDragHoverTargetId(null);
      }
      return updated;
    });
  };

  const handleRemoveItem = useCallback((id: string) => {
    const current = itemsRef.current;
    const removed = current.find(i => i.instanceId === id);
    if (!removed) return;
    setLastRemovedSnapshot({ items: current, label: removed.name });
    setItems(prev => prev.filter(i => i.instanceId !== id));
    setSelectedId(curr => (curr === id ? null : curr));
    pushLog(`Removed ${removed.name}.`);
  }, [pushLog]);

  const handleClearBench = useCallback(() => {
    const current = itemsRef.current;
    if (current.length === 0) return;
    setLastRemovedSnapshot({ items: current, label: `${current.length} items` });
    setItems([]);
    setSelectedId(null);
    pushLog(`Cleared ${current.length} apparatus from bench.`);
  }, [pushLog]);

  const handleUndoRemove = useCallback(() => {
    if (!lastRemovedSnapshot) return;
    setItems(lastRemovedSnapshot.items);
    pushLog(`Restored ${lastRemovedSnapshot.label}.`);
    setLastRemovedSnapshot(null);
  }, [lastRemovedSnapshot, pushLog]);

  // Delete / Backspace shortcut to remove selected apparatus cleanly
  useEffect(() => {
    if (mode !== 'bench') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!selectedId) return;
      e.preventDefault();
      handleRemoveItem(selectedId);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, selectedId, handleRemoveItem]);

  const handleBenchPointerUp = () => {
    const drag = draggingRef.current;
    if (!drag) return;
    draggingRef.current = null;
    const droppedInTrash = isOverTrashRef.current;
    isOverTrashRef.current = false;
    setIsDraggingItem(false);
    setIsOverTrash(false);

    if (droppedInTrash) {
      handleRemoveItem(drag.id);
      dragHoverTargetIdRef.current = null;
      setDragHoverTargetId(null);
      return;
    }

    const currentItems = itemsRef.current;
    const source = currentItems.find(i => i.instanceId === drag.id);
    if (source && source.category === 'reagents' && source.reagentId) {
      const target = findTargetVessel(source, currentItems, 96);
      if (target) {
        pourReagentIntoVessel(
          target.instanceId,
          source.reagentId,
          {
            x: source.x,
            y: source.y - source.height * 0.65
          },
          source.instanceId
        );
      }
    }
    dragHoverTargetIdRef.current = null;
    setDragHoverTargetId(null);
  };

  const handleBenchDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsShelfDragOver(false);
    const catalogId = e.dataTransfer.getData('text/plain');
    const catalog = EQUIPMENT_REPOSITORY.find(c => c.id === catalogId);
    if (!catalog) return;
    const coords = toSvgCoords(e.clientX, e.clientY);
    addCatalogItem(catalog, coords.x, coords.y);
  };

  const handleResetBench = () => {
    setItems(createInitialBench());
    setSelectedId('init-flask');
    setLastRemovedSnapshot(null);
    setActivityLog(['Bench reset to starter setup.']);
  };

  const handleTogglePower = (id: string) => {
    setItems(prev =>
      prev.map(i => (i.instanceId === id ? { ...i, isOn: !i.isOn } : i))
    );
  };

  const handleEmptyVessel = (id: string) => {
    setItems(prev =>
      prev.map(i => (i.instanceId === id ? { ...i, contents: [], temperatureC: 22 } : i))
    );
    pushLog('Emptied vessel and cooled to 22 °C.');
  };

  const handleLoadReactionPreset = (preset: (typeof QUICK_REACTION_PRESETS)[number]) => {
    const idx = nextInstanceRef.current++;
    const rxn = evaluateMixture(preset.reagents);
    const newVessel: BenchItem = {
      instanceId: `preset-${idx}`,
      catalogId: 'beaker-250',
      name: '250 mL Beaker',
      category: 'glassware',
      x: 340 + ((idx * 35) % 140),
      y: BENCH_FLOOR_Y,
      vy: 0,
      width: 92,
      height: 108,
      contents: [...preset.reagents],
      temperatureC: Math.max(-15, Math.min(100, 22 + rxn.deltaTempC))
    };
    setItems(prev => [...prev, newVessel]);
    setSelectedId(newVessel.instanceId);
    setInspectorTab('selected');
    pushLog(`Loaded ${preset.title}: ${preset.equation}`);
  };

  const handleLoadMultiPreset = (preset: MultiItemPreset, domainLabel: 'Biology' | 'Physics') => {
    const centerX = 410;
    const spawned: BenchItem[] = [];

    if (preset.vesselReagents && preset.vesselReagents.length > 0) {
      const idx = nextInstanceRef.current++;
      const rxn = evaluateMixture(preset.vesselReagents);
      spawned.push({
        instanceId: `preset-${idx}`,
        catalogId: 'beaker-250',
        name: preset.title,
        category: 'glassware',
        x: Math.max(64, Math.min(SVG_W - 64, 340 + ((idx * 35) % 140))),
        y: BENCH_FLOOR_Y,
        vy: 0,
        width: 92,
        height: 108,
        contents: [...preset.vesselReagents],
        temperatureC: Math.max(-15, Math.min(100, (preset.vesselTempC ?? 22) + rxn.deltaTempC))
      });
    }

    if (preset.catalogItems) {
      for (const spec of preset.catalogItems) {
        const catalog = EQUIPMENT_REPOSITORY.find(c => c.id === spec.id);
        if (!catalog) continue;
        const idx = nextInstanceRef.current++;
        spawned.push({
          instanceId: `preset-${idx}-${catalog.id}`,
          catalogId: catalog.id,
          name: catalog.name,
          category: catalog.category,
          shape: catalog.shape,
          x: Math.max(54, Math.min(SVG_W - 54, centerX + spec.xOffset)),
          y: spec.yOverride ?? BENCH_FLOOR_Y,
          vy: 0,
          width: catalog.width,
          height: catalog.height,
          contents: catalog.category === 'glassware' ? ['water'] : [],
          temperatureC: catalog.id === 'incubator' ? 37 : 22,
          isOn: catalog.category === 'heating' ? true : undefined,
          powerWatts: catalog.powerWatts,
          reagentId: catalog.reagentId
        });
      }
    }

    if (spawned.length === 0) return;
    setItems(prev => [...prev, ...spawned]);
    setSelectedId(spawned[0].instanceId);
    setInspectorTab('selected');
    pushLog(`${domainLabel} setup ready: ${preset.title} (${preset.formula}).`);
  };

  const handleDropAllWeights = () => {
    let count = 0;
    setItems(prev =>
      prev.map(i => {
        if (i.category === 'physics') {
          count += 1;
          return { ...i, y: 130, vy: 0 };
        }
        return i;
      })
    );
    if (count > 0) {
      setGravityEnabled(true);
      pushLog(`Dropped ${count} physics item${count > 1 ? 's' : ''} under ${activeGravity.name} (${activeGravity.g} m/s²).`);
    } else {
      handleLoadMultiPreset(PHYSICS_PRESETS[0], 'Physics');
    }
  };

  const handleBioQuickReagent = (reagentId: ReagentId) => {
    const vessel =
      selectedItem?.category === 'glassware'
        ? selectedItem
        : itemsRef.current.find(i => i.category === 'glassware');
    if (vessel) {
      pourReagentIntoVessel(vessel.instanceId, reagentId);
    } else {
      const idx = nextInstanceRef.current++;
      const newVessel: BenchItem = {
        instanceId: `bio-beaker-${idx}`,
        catalogId: 'beaker-250',
        name: '250 mL Beaker',
        category: 'glassware',
        x: 380,
        y: BENCH_FLOOR_Y,
        vy: 0,
        width: 92,
        height: 108,
        contents: ['water'],
        temperatureC: 22
      };
      setItems(prev => [...prev, newVessel]);
      window.setTimeout(() => pourReagentIntoVessel(newVessel.instanceId, reagentId), 60);
    }
  };

  const eqMetrics = useMemo(
    () => calculateIdealGasMetrics({ moles: eqMoles, volumeLiters: eqVolumeL, temperatureC: eqTempC }),
    [eqMoles, eqTempC, eqVolumeL]
  );
  const eqState = useMemo(
    () => calculateEquilibriumState(eqTempC, eqVolumeL, eqMoles),
    [eqMoles, eqTempC, eqVolumeL]
  );
  const activeMolecule = MOLECULES[moleculeId];

  // Toolbar mode switcher shared across all 3 sandbox modes
  const toolbarActions = (
    <div className="flex items-center gap-1 flex-wrap justify-center">
      <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100/90 dark:bg-slate-800/90">
        {(
          [
            { id: 'bench', label: 'DIY Bench', Icon: Beaker },
            { id: 'equilibrium', label: 'Gas & Equilibrium', Icon: Gauge },
            { id: 'molecules', label: '3D Molecules', Icon: Atom }
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id)}
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
              mode === id
                ? 'bg-teal-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {mode === 'bench' && (
        <>
          <button
            type="button"
            onClick={() => setGravityEnabled(g => !g)}
            aria-pressed={gravityEnabled}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
              gravityEnabled
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ArrowDown className="w-3.5 h-3.5" />
            <span>Gravity {gravityEnabled ? 'ON' : 'OFF'}</span>
          </button>

          {gravityEnabled && (
            <select
              aria-label="Gravity environment"
              value={gravityPresetId}
              onChange={e => setGravityPresetId(e.target.value as GravityPreset['id'])}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200"
            >
              {GRAVITY_PRESETS.map(preset => (
                <option key={preset.id} value={preset.id}>
                  {preset.name} ({preset.g} m/s²)
                </option>
              ))}
            </select>
          )}

          {selectedId && (
            <button
              type="button"
              onClick={() => handleRemoveItem(selectedId)}
              title="Remove selected apparatus (Delete / Backspace)"
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          )}

          {lastRemovedSnapshot && (
            <button
              type="button"
              onClick={handleUndoRemove}
              title={`Undo removing ${lastRemovedSnapshot.label}`}
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-teal-700 dark:text-teal-300 bg-teal-50/70 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-900/50 whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
          )}

          {items.length > 0 && (
            <button
              type="button"
              onClick={handleClearBench}
              title="Clear all apparatus from the bench"
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/30 whitespace-nowrap transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleResetBench}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </>
      )}
    </div>
  );

  // --- Mode: 3D Molecules ---
  if (mode === 'molecules') {
    return (
      <LabWorkbench
        stageTitle={activeMolecule.name}
        stageSubtitle={`${activeMolecule.formula} · ${activeMolecule.geometry}`}
        statusLabel={`${moleculeTempC} °C (${celsiusToKelvin(moleculeTempC).toFixed(0)} K)`}
        statusTone="active"
        shelfTitle="Molecular Library"
        stageSurface="dark"
        defaultShowGrid={false}
        disableCanvasZoom
        toolbarActions={toolbarActions}
        shelfContent={
          <div className="space-y-1.5">
            {(Object.keys(MOLECULES) as MoleculeId[]).map(id => {
              const mol = MOLECULES[id];
              return (
                <ApparatusItem
                  key={id}
                  active={moleculeId === id}
                  onClick={() => setMoleculeId(id)}
                  icon={<span className="font-mono text-[11px] font-bold">{mol.formula}</span>}
                  name={mol.name}
                  spec={`${mol.geometry} · ${mol.bondAngle}`}
                />
              );
            })}
          </div>
        }
        inspectorContent={
          <div className="space-y-4">
            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{activeMolecule.name}</h3>
                <span className="font-mono text-sm font-semibold text-teal-600 dark:text-teal-400">
                  {activeMolecule.formula}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Drag anywhere in the dark viewport to orbit the 3D ball-and-stick structure.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 border-y border-slate-200 dark:border-slate-800 py-3 text-xs">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Geometry</div>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5">{activeMolecule.geometry}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Bond Angle</div>
                <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white mt-0.5">
                  {activeMolecule.bondAngle}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Atoms</div>
                <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white mt-0.5">
                  {activeMolecule.atoms.length}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Bonds</div>
                <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white mt-0.5">
                  {activeMolecule.bonds.length}
                </div>
              </div>
            </div>

            <InspectorSlider
              label="Thermal Vibration Temp"
              value={moleculeTempC}
              displayValue={`${moleculeTempC} °C`}
              min={-20}
              max={120}
              step={1}
              ticks={['−20°', '25°', '70°', '120°']}
              onChange={setMoleculeTempC}
            />

            <div className="space-y-2 pt-1">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Atom Key</div>
              <div className="flex flex-wrap gap-3 text-xs">
                {Array.from(new Map(activeMolecule.atoms.map(a => [a.element, a.color])).entries()).map(
                  ([el, color]) => (
                    <span key={el} className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                      <span
                        className="w-3 h-3 rounded-full border border-slate-400/50"
                        style={{ backgroundColor: color }}
                      />
                      <span className="font-mono font-semibold">{el}</span>
                    </span>
                  )
                )}
              </div>
            </div>
          </div>
        }
      >
        {() => <MoleculeViewer3D moleculeId={moleculeId} temperatureC={moleculeTempC} />}
      </LabWorkbench>
    );
  }

  // --- Mode: Gas Kinetics & Chemical Equilibrium Chamber ---
  if (mode === 'equilibrium') {
    return (
      <LabWorkbench
        stageTitle="Pressure & Equilibrium Chamber"
        stageSubtitle="2NO₂(g) ⇌ N₂O₄(g) · ΔH = −57.2 kJ/mol"
        statusLabel={eqState.shiftLabel}
        statusTone={eqState.shiftDirection === 'reverse' ? 'warning' : eqState.shiftDirection === 'forward' ? 'active' : 'nominal'}
        shelfTitle="Condition Presets"
        disableCanvasZoom
        toolbarActions={toolbarActions}
        shelfContent={
          <div className="space-y-2">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Test Le Chatelier&apos;s principle by altering temperature, cylinder volume, and total gas moles.
            </p>
            <ApparatusItem
              icon={<Gauge className="w-4 h-4 text-teal-600" />}
              name="Standard Room"
              spec="25 °C · 1.2 L · 1.0 mol"
              onClick={() => {
                setEqTempC(25);
                setEqVolumeL(1.2);
                setEqMoles(1.0);
              }}
            />
            <ApparatusItem
              icon={<Droplets className="w-4 h-4 text-sky-500" />}
              name="Ice Water Bath"
              spec="0 °C · favors N₂O₄"
              onClick={() => {
                setEqTempC(0);
                setEqVolumeL(1.2);
                setEqMoles(1.0);
              }}
            />
            <ApparatusItem
              icon={<Flame className="w-4 h-4 text-amber-500" />}
              name="Hot Water Bath"
              spec="85 °C · favors NO₂"
              onClick={() => {
                setEqTempC(85);
                setEqVolumeL(1.2);
                setEqMoles(1.0);
              }}
            />
            <ApparatusItem
              icon={<ArrowDown className="w-4 h-4 text-indigo-500" />}
              name="High Compression"
              spec="0.5 L · high pressure"
              onClick={() => {
                setEqTempC(25);
                setEqVolumeL(0.5);
                setEqMoles(1.2);
              }}
            />
          </div>
        }
        inspectorContent={
          <div className="space-y-4">
            <InspectorSlider
              label="Temperature"
              value={eqTempC}
              displayValue={`${eqTempC} °C`}
              min={-10}
              max={95}
              step={1}
              ticks={['−10°', '25°', '60°', '95°']}
              onChange={setEqTempC}
            />
            <InspectorSlider
              label="Cylinder Volume"
              value={eqVolumeL}
              displayValue={`${eqVolumeL.toFixed(2)} L`}
              min={0.5}
              max={2.5}
              step={0.05}
              ticks={['0.5 L', '1.5 L', '2.5 L']}
              onChange={setEqVolumeL}
            />
            <InspectorSlider
              label="Gas Amount (n)"
              value={eqMoles}
              displayValue={`${eqMoles.toFixed(2)} mol`}
              min={0.4}
              max={2.0}
              step={0.05}
              ticks={['0.4', '1.2', '2.0']}
              onChange={setEqMoles}
            />

            <div className="grid grid-cols-2 gap-3 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Pressure</div>
                <div className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white">
                  {eqMetrics.pressureAtm.toFixed(1)} atm
                </div>
                <div className="font-mono tabular-nums text-[10px] text-slate-500">
                  {eqMetrics.pressureKpa.toFixed(0)} kPa
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">RMS Speed</div>
                <div className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white">
                  {eqMetrics.rmsSpeedMs.toFixed(0)} m/s
                </div>
                <div className="font-mono tabular-nums text-[10px] text-slate-500">
                  {collisionRate} wall hits/s
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Equilibrium Kₑq</div>
                <div className="font-mono tabular-nums text-sm font-bold text-teal-700 dark:text-teal-300">
                  {eqState.keq.toFixed(3)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Rate k / k₂₅°C</div>
                <div className="font-mono tabular-nums text-sm font-bold text-amber-700 dark:text-amber-300">
                  {eqState.reactionRateK.toFixed(2)}×
                </div>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-[11px] font-mono tabular-nums">
                <span className="text-amber-800 dark:text-amber-300">
                  NO₂ {(eqState.no2Fraction * 100).toFixed(0)}%
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  N₂O₄ {(eqState.n2o4Fraction * 100).toFixed(0)}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-700">
                <div
                  className="bg-amber-700 transition-all duration-150"
                  style={{ width: `${eqState.no2Fraction * 100}%` }}
                />
                <div
                  className="bg-slate-400 dark:bg-slate-500 transition-all duration-150"
                  style={{ width: `${eqState.n2o4Fraction * 100}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                {eqState.shiftLabel}. Brown particles represent paramagnetic NO₂; larger pale dimers represent N₂O₄.
              </p>
            </div>
          </div>
        }
      >
        {() => (
          <div className="w-full max-w-2xl flex flex-col sm:flex-row items-center justify-center gap-6 px-2">
            <div className="relative flex flex-col items-center">
              <canvas
                ref={chamberCanvasRef}
                width={320}
                height={330}
                className="w-[290px] sm:w-[320px] h-[300px] sm:h-[330px] rounded-md bg-white/85 dark:bg-slate-950/75 shadow-inner"
              />
              <div className="mt-2 flex items-center gap-4 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-800 border border-amber-200" />
                  NO₂ (brown)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-slate-300 border border-slate-500" />
                  N₂O₄ (colorless)
                </span>
              </div>
            </div>

            <div className="w-full sm:w-44 space-y-3 text-xs">
              <div className="border-b border-slate-300/70 dark:border-slate-700 pb-2">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Ideal Gas Law</div>
                <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">PV = nRT</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Internal Pressure</div>
                <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                  {eqMetrics.pressureAtm.toFixed(1)}
                  <span className="text-xs font-medium text-slate-500 ml-1">atm</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Gas Temp</div>
                <div className="font-mono tabular-nums text-lg font-semibold text-teal-700 dark:text-teal-300">
                  {eqMetrics.temperatureK.toFixed(0)} K
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Wall Hits</div>
                <div className="font-mono tabular-nums text-lg font-semibold text-amber-700 dark:text-amber-300">
                  {collisionRate} /s
                </div>
              </div>
            </div>
          </div>
        )}
      </LabWorkbench>
    );
  }

  // --- Mode: Open DIY Virtual Lab Bench ---
  const selectedReaction =
    selectedItem?.category === 'glassware' ? evaluateMixture(selectedItem.contents) : null;
  const selectedHeatPower =
    selectedItem?.category === 'glassware' ? findCoupledHeatPower(selectedItem, items) : 0;

  return (
    <LabWorkbench
      stageTitle="Open DIY Virtual Lab Bench"
      stageSubtitle={`${subject[0].toUpperCase()}${subject.slice(1)} · ${items.length} apparatus placed`}
      statusLabel={gravityEnabled ? `Gravity · ${activeGravity.name} (${activeGravity.g} m/s²)` : 'Free float'}
      statusTone={gravityEnabled ? 'active' : 'idle'}
      shelfTitle={`Apparatus (${EQUIPMENT_REPOSITORY.length})`}
      inspectorHeaderSlot={
        <div className="space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Lab Subject
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'physics', label: 'Physics', activeClass: 'bg-amber-600 text-white border-amber-600', Icon: Weight },
                { id: 'chemistry', label: 'Chemistry', activeClass: 'bg-teal-600 text-white border-teal-600', Icon: FlaskConical },
                { id: 'biology', label: 'Biology', activeClass: 'bg-emerald-600 text-white border-emerald-600', Icon: Microscope }
              ] as const
            ).map(({ id, label, activeClass, Icon }) => {
              const isActive = subject === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setSubject(id);
                    setCategoryFilter(id === 'biology' ? 'biology' : id === 'physics' ? 'physics' : 'all');
                  }}
                  className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border text-[11px] font-semibold transition-colors ${
                    isActive
                      ? activeClass
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      }
      inspectorTabs={[
        { id: 'selected', label: 'Selected' },
        { id: 'reactions', label: 'Reactions' }
      ]}
      activeInspectorTab={inspectorTab}
      onInspectorTabChange={setInspectorTab}
      toolbarActions={toolbarActions}
      shelfContent={
        <div className="space-y-2.5">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search apparatus..."
              aria-label="Search apparatus library"
              className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Category Filter Strip */}
          <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800 pb-2">
            {CATEGORY_FILTERS.map(cat => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                  categoryFilter === cat.id
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Draggable / Clickable Apparatus List */}
          <div className="space-y-1.5">
            {filteredCatalog.map(item => (
              <div
                key={item.id}
                draggable
                onDragStart={e => e.dataTransfer.setData('text/plain', item.id)}
                className="cursor-grab active:cursor-grabbing"
              >
                <ApparatusItem
                  icon={getCatalogIcon(item)}
                  name={item.name}
                  spec={item.spec}
                  onClick={() => addCatalogItem(item)}
                />
              </div>
            ))}
            {filteredCatalog.length === 0 && (
              <p className="text-[11px] text-slate-500 text-center py-4">
                No apparatus matches &ldquo;{searchQuery}&rdquo;.
              </p>
            )}
          </div>
        </div>
      }
      inspectorContent={
        inspectorTab === 'reactions' && subject === 'chemistry' ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Load Chemistry Reaction
              </div>
              <div className="space-y-2">
                {QUICK_REACTION_PRESETS.map(preset => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleLoadReactionPreset(preset)}
                    className="w-full text-left p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-teal-500/70 hover:bg-teal-50/40 dark:hover:bg-teal-950/30 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {preset.title}
                      </span>
                      <Sparkles className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    </div>
                    <div className="font-mono text-[10px] text-teal-700 dark:text-teal-300 mt-0.5">
                      {preset.equation}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {preset.summary}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 border-t border-slate-200 dark:border-slate-800 pt-3">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Recent Bench Activity
              </div>
              <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                {activityLog.map((line, i) => (
                  <li key={i} className="leading-snug border-b border-slate-100 dark:border-slate-800 pb-1 last:border-b-0">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : inspectorTab === 'reactions' && subject === 'biology' ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Load Biology Setup
                </div>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('biology')}
                  className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline"
                >
                  Filter shelf
                </button>
              </div>
              <div className="space-y-2">
                {BIOLOGY_PRESETS.map(preset => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleLoadMultiPreset(preset, 'Biology')}
                    className="w-full text-left p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-emerald-500/70 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/30 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {preset.title}
                      </span>
                      <Microscope className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    </div>
                    <div className="font-mono text-[10px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                      {preset.formula}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {preset.summary}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 border-t border-slate-200 dark:border-slate-800 pt-3">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Quick Bio Reagents &amp; Stains
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['starch', 'iodine', 'h2o2', 'cuso4', 'naoh', 'phenolphthalein'] as ReagentId[]).map(rId => (
                  <button
                    key={rId}
                    type="button"
                    onClick={() => handleBioQuickReagent(rId)}
                    className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[10px] font-mono font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30"
                  >
                    +{REAGENT_META[rId].formula}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 border-t border-slate-200 dark:border-slate-800 pt-3">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Recent Bench Activity
              </div>
              <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                {activityLog.map((line, i) => (
                  <li key={i} className="leading-snug border-b border-slate-100 dark:border-slate-800 pb-1 last:border-b-0">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : inspectorTab === 'reactions' && subject === 'physics' ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Load Physics Setup
                </div>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('physics')}
                  className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 hover:underline"
                >
                  Filter shelf
                </button>
              </div>
              <div className="space-y-2">
                {PHYSICS_PRESETS.map(preset => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleLoadMultiPreset(preset, 'Physics')}
                    className="w-full text-left p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-amber-500/70 hover:bg-amber-50/40 dark:hover:bg-amber-950/30 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {preset.title}
                      </span>
                      <Weight className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    </div>
                    <div className="font-mono text-[10px] text-amber-700 dark:text-amber-300 mt-0.5">
                      {preset.formula}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {preset.summary}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>Gravity Environment</span>
                <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
                  {gravityEnabled ? `${activeGravity.g} m/s²` : '0 m/s²'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {GRAVITY_PRESETS.map(preset => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setGravityPresetId(preset.id);
                      setGravityEnabled(true);
                      pushLog(`Gravity set to ${preset.name} (${preset.g} m/s²).`);
                    }}
                    className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                      gravityEnabled && gravityPresetId === preset.id
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-400'
                    }`}
                  >
                    {preset.name} · {preset.g}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleDropAllWeights}
                className="w-full py-1.5 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span>Drop Physics Weights</span>
              </button>
            </div>

            <div className="space-y-1.5 border-t border-slate-200 dark:border-slate-800 pt-3">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Recent Bench Activity
              </div>
              <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                {activityLog.map((line, i) => (
                  <li key={i} className="leading-snug border-b border-slate-100 dark:border-slate-800 pb-1 last:border-b-0">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : !selectedItem ? (
          <div className="space-y-3 text-xs text-slate-500 dark:text-slate-400">
            <p className="leading-relaxed">
              Click or drag apparatus from the left repository onto the bench. Drag any reagent bottle over a beaker or flask to pour and trigger a live reaction.
            </p>
            <p className="leading-relaxed">
              Place glassware directly above a Bunsen burner, hotplate, or ice bath to observe real-time heat transfer, boiling steam, or cooling.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{selectedItem.name}</h3>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                  {selectedItem.category}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleRemoveItem(selectedItem.instanceId)}
                aria-label="Remove item from bench"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/70 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>

            {selectedItem.category === 'heating' && (
              <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Output Power</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {selectedItem.powerWatts} W
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleTogglePower(selectedItem.instanceId)}
                  className={`w-full py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    selectedItem.isOn
                      ? 'bg-amber-600 hover:bg-amber-500 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white hover:bg-slate-300'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{selectedItem.isOn ? 'Turn Off' : 'Turn On'}</span>
                </button>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Drag a beaker or flask directly above this unit to couple heat transfer.
                </p>
              </div>
            )}

            {selectedItem.category === 'glassware' && selectedReaction && (
              <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3">
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Temp</div>
                    <div className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                      {selectedItem.temperatureC.toFixed(1)} °C
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">pH</div>
                    <div className="font-mono tabular-nums font-bold text-teal-700 dark:text-teal-300">
                      {selectedReaction.pH.toFixed(1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Volume / Phase</div>
                    <div className="font-mono tabular-nums font-semibold capitalize text-slate-900 dark:text-white">
                      {getVesselVolumeMl(selectedItem)} mL · {getPhaseState(selectedItem.temperatureC)}
                    </div>
                  </div>
                </div>

                {selectedHeatPower !== 0 && (
                  <div className="text-[11px] font-mono text-amber-700 dark:text-amber-300">
                    Coupled thermal input: {selectedHeatPower > 0 ? '+' : ''}
                    {selectedHeatPower} W
                  </div>
                )}

                <div className="space-y-1">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    {selectedReaction.name}
                  </div>
                  <div className="font-mono text-[11px] text-teal-700 dark:text-teal-300 break-words">
                    {selectedReaction.equation}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {selectedReaction.observation}
                  </p>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Quick Pour Reagent
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(['hcl', 'h2so4', 'naoh', 'nh4oh', 'cuso4', 'zn', 'mg', 'fe', 'agno3', 'nacl', 'nahco3', 'pbno32', 'ki', 'phenolphthalein', 'starch', 'iodine', 'kmno4', 'h2o2'] as ReagentId[]).map(
                      rId => (
                        <button
                          key={rId}
                          type="button"
                          onClick={() => pourReagentIntoVessel(selectedItem.instanceId, rId)}
                          className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[10px] font-mono font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-500 hover:bg-teal-50/50 dark:hover:bg-teal-950/30"
                        >
                          +{REAGENT_META[rId].formula}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleEmptyVessel(selectedItem.instanceId)}
                  className="w-full py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Empty &amp; Rinse Vessel
                </button>
              </div>
            )}

            {selectedItem.category === 'reagents' && selectedItem.reagentId && (
              <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs">
                <div className="font-mono font-semibold text-teal-700 dark:text-teal-300">
                  {REAGENT_META[selectedItem.reagentId].formula}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Drag this bottle over any beaker, flask, or test tube on the bench to pour its reagent and trigger chemical reactions.
                </p>
              </div>
            )}

            {selectedItem.category === 'sensors' && (() => {
              const nearest = findNearestVessel(selectedItem, items);
              const rxn = nearest ? evaluateMixture(nearest.contents) : null;
              return (
                <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs">
                  {nearest && rxn ? (
                    <>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Reading from {nearest.name}
                      </div>
                      <div className="font-mono tabular-nums text-2xl font-bold text-teal-700 dark:text-teal-300">
                        {selectedItem.catalogId === 'thermometer'
                          ? `${nearest.temperatureC.toFixed(1)} °C`
                          : `pH ${rxn.pH.toFixed(1)}`}
                      </div>
                    </>
                  ) : (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Drag this probe closer to any vessel on the bench to read live values.
                    </p>
                  )}
                </div>
              );
            })()}

            {selectedItem.category === 'physics' && (
              <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Gravity g</div>
                    <div className="font-mono tabular-nums font-bold text-amber-700 dark:text-amber-300">
                      {gravityEnabled ? `${activeGravity.g} m/s²` : '0 m/s²'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Weight (1 kg)</div>
                    <div className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                      {gravityEnabled ? `${activeGravity.g.toFixed(2)} N` : '0.00 N'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGravityEnabled(true);
                    setItems(prev =>
                      prev.map(i => (i.instanceId === selectedItem.instanceId ? { ...i, y: 130, vy: 0 } : i))
                    );
                    pushLog(`Dropped ${selectedItem.name} under ${activeGravity.name}.`);
                  }}
                  className="w-full py-1.5 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                  <span>Drop from Top</span>
                </button>
              </div>
            )}

            {selectedItem.category === 'biology' && (
              <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs">
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {EQUIPMENT_REPOSITORY.find(c => c.id === selectedItem.catalogId)?.spec ?? 'Biology apparatus ready on the bench.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubject('biology');
                    setInspectorTab('reactions');
                  }}
                  className="w-full py-1.5 px-3 rounded-lg border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 transition-colors"
                >
                  Open Biology Setups &amp; Stains
                </button>
              </div>
            )}

            {(selectedItem.category === 'electricity' || selectedItem.category === 'optics' || selectedItem.category === 'support') && (
              <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs">
                <div className="font-mono text-[11px] text-teal-700 dark:text-teal-300">
                  {EQUIPMENT_REPOSITORY.find(c => c.id === selectedItem.catalogId)?.spec ?? selectedItem.category}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSubject('physics');
                    setInspectorTab('reactions');
                  }}
                  className="w-full py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Open Physics Setups
                </button>
              </div>
            )}
          </div>
        )
      }
    >
      {({ showLabels }) => (
        <div
          className={`w-full h-full flex items-center justify-center rounded-lg transition-colors ${
            isShelfDragOver ? 'ring-2 ring-teal-500/70 bg-teal-500/5' : ''
          }`}
          onDragOver={e => {
            e.preventDefault();
            setIsShelfDragOver(true);
          }}
          onDragLeave={() => setIsShelfDragOver(false)}
          onDrop={handleBenchDrop}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className="w-full h-full max-h-[540px] select-none touch-none"
            onPointerMove={handleBenchPointerMove}
            onPointerUp={handleBenchPointerUp}
            onPointerLeave={handleBenchPointerUp}
            onClick={() => setSelectedId(null)}
          >
            <defs>
              <linearGradient id="diyGlassGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="rgba(255,255,255,0.58)" />
                <stop offset="28%" stopColor="rgba(226,232,240,0.18)" />
                <stop offset="82%" stopColor="rgba(226,232,240,0.14)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0.44)" />
              </linearGradient>
              <linearGradient id="diyBrassGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#92400e" />
                <stop offset="40%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#78350f" />
              </linearGradient>
            </defs>

            {/* Bench Horizon Surface */}
            <rect x="0" y={BENCH_FLOOR_Y} width={SVG_W} height={SVG_H - BENCH_FLOOR_Y} fill="rgba(100,116,139,0.14)" />
            <line x1="0" y1={BENCH_FLOOR_Y} x2={SVG_W} y2={BENCH_FLOOR_Y} stroke="rgba(100,116,139,0.45)" strokeWidth="2" />

            {/* Render Placed Apparatus */}
            {items.map(item => (
              <DiyApparatusSvg
                key={item.instanceId}
                item={item}
                allItems={items}
                isSelected={item.instanceId === selectedId}
                isDropTarget={item.instanceId === dragHoverTargetId}
                receivingAddition={activeAddition?.vesselId === item.instanceId ? activeAddition : null}
                isPouringBottle={activeAddition?.sourceBottleId === item.instanceId}
                showLabels={showLabels}
                onPointerDown={handleBenchPointerDown}
                onDoubleClick={target => {
                  if (target.category === 'heating') handleTogglePower(target.instanceId);
                }}
              />
            ))}

            {/* Floating Red × Delete Badge directly on top of the selected apparatus */}
            {selectedId && !isDraggingItem && (() => {
              const sel = items.find(i => i.instanceId === selectedId);
              if (!sel) return null;
              const bx = Math.min(SVG_W - 16, sel.x + sel.width / 2 + 5);
              const by = Math.max(16, sel.y - sel.height - 6);
              return (
                <g
                  transform={`translate(${bx}, ${by})`}
                  role="button"
                  aria-label={`Remove ${sel.name}`}
                  className="cursor-pointer"
                  onPointerDown={e => e.stopPropagation()}
                  onClick={e => {
                    e.stopPropagation();
                    handleRemoveItem(sel.instanceId);
                  }}
                >
                  <circle r="11" fill="#e11d48" stroke="#ffffff" strokeWidth="2" />
                  <path
                    d="M -4 -4 L 4 4 M 4 -4 L -4 4"
                    stroke="#ffffff"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <title>Remove {sel.name} (Del)</title>
                </g>
              );
            })()}

            {/* Drag-to-Trash Drop Zone (appears cleanly whenever dragging an item) */}
            {isDraggingItem && (
              <g pointerEvents="none" transform={`translate(${TRASH_ZONE.x}, ${TRASH_ZONE.y})`}>
                <rect
                  width={TRASH_ZONE.w}
                  height={TRASH_ZONE.h}
                  rx="10"
                  fill={isOverTrash ? 'rgba(225,29,72,0.22)' : 'rgba(225,29,72,0.08)'}
                  stroke={isOverTrash ? '#e11d48' : 'rgba(225,29,72,0.55)'}
                  strokeWidth={isOverTrash ? '2.5' : '1.5'}
                  strokeDasharray={isOverTrash ? 'none' : '5 3'}
                />
                <g transform={`translate(${TRASH_ZONE.w / 2}, ${TRASH_ZONE.h / 2 - 8})`}>
                  <path
                    d="M -8 -6 L 8 -6 M -5 -6 L -4 -9 L 4 -9 L 5 -6 M -6 -6 L -5 7 L 5 7 L 6 -6 M -2 -2 L -2 4 M 2 -2 L 2 4"
                    fill="none"
                    stroke={isOverTrash ? '#be123c' : '#e11d48'}
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
                <text
                  x={TRASH_ZONE.w / 2}
                  y={TRASH_ZONE.h / 2 + 16}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill={isOverTrash ? '#be123c' : '#e11d48'}
                >
                  {isOverTrash ? 'Release to delete' : 'Drop to remove'}
                </text>
              </g>
            )}

            {/* Hover Prompt When Dragging a Reagent Near a Vessel */}
            {dragHoverTargetId && (() => {
              const target = items.find(i => i.instanceId === dragHoverTargetId);
              const dragged = draggingRef.current
                ? items.find(i => i.instanceId === draggingRef.current?.id)
                : null;
              if (!target || !dragged?.reagentId) return null;
              const meta = REAGENT_META[dragged.reagentId];
              return (
                <g transform={`translate(${target.x}, ${target.y - target.height - 16})`} pointerEvents="none">
                  <rect x="-64" y="-13" width="128" height="20" rx="10" fill="rgba(15,23,42,0.88)" stroke="#14b8a6" strokeWidth="1" />
                  <text y="0.5" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#f8fafc" className="font-mono">
                    {meta.state === 'solid' ? `Drop ${meta.formula}(s)` : `Pour ${meta.formula}`}
                  </text>
                </g>
              );
            })()}

            {/* Realistic Substance Addition Sequence (Tilted Bottle / Spatula, Curved Stream, Solid Drop, Splash, Floating Callout) */}
            {activeAddition && (() => {
              const add = activeAddition;
              const isLeft = add.side === 'left';
              const dir = isLeft ? -1 : 1;
              const lipX = add.targetX + dir * 18;
              const lipY = Math.max(46, add.rimY - 34);
              const hitX = add.targetX;
              const hitY = add.liquidTopY;
              const fallDist = Math.max(26, hitY - lipY);

              // Liquid pour curve control point (smooth parabolic trajectory)
              const ctrlX = lipX - dir * 16;
              const ctrlY = lipY + fallDist * 0.16;
              const streamPath = `M ${lipX} ${lipY} Q ${ctrlX} ${ctrlY} ${hitX} ${hitY}`;

              return (
                <g key={add.id} pointerEvents="none">
                  {add.state === 'liquid' ? (
                    <>
                      {/* Curved laminar liquid stream + white specular highlight + trailing glow */}
                      <path
                        d={streamPath}
                        fill="none"
                        stroke={add.color}
                        strokeWidth="6.5"
                        strokeLinecap="round"
                        strokeDasharray="180"
                        className="animate-lab-stream-arc"
                        opacity="0.92"
                      />
                      <path
                        d={streamPath}
                        fill="none"
                        stroke="rgba(255,255,255,0.62)"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeDasharray="180"
                        className="animate-lab-stream-arc"
                      />

                      {/* Falling droplets along neck/impact */}
                      {[0, 0.16, 0.34, 0.56].map((delay, idx) => (
                        <circle
                          key={idx}
                          cx={lipX - dir * (6 + idx * 3)}
                          cy={lipY + 6}
                          r={2.2 - (idx % 2) * 0.4}
                          fill={add.color}
                          className="animate-lab-pellet"
                          style={{
                            animationDelay: `${0.15 + delay}s`,
                            '--dx': `${hitX - (lipX - dir * (6 + idx * 3))}px`,
                            '--dy': `${Math.max(18, hitY - (lipY + 6))}px`
                          } as React.CSSProperties}
                        />
                      ))}

                      {/* Tilted Ghost Reagent Bottle */}
                      <g transform={`translate(${lipX + dir * 24}, ${lipY + 4})`}>
                        <g className={isLeft ? 'animate-lab-pour-left' : 'animate-lab-pour-right'}>
                          {/* Open bottle neck */}
                          <rect x="-7" y="-56" width="14" height="12" rx="1.5" fill="rgba(226,232,240,0.9)" stroke="#475569" strokeWidth="1.4" />
                          {/* Bottle body */}
                          <rect x="-18" y="-44" width="36" height="44" rx="5" fill={add.color} stroke="#334155" strokeWidth="1.6" />
                          {/* Inner glass reflection */}
                          <rect x="-14" y="-40" width="6" height="36" rx="2" fill="rgba(255,255,255,0.34)" />
                          {/* Label */}
                          <rect x="-15" y="-32" width="30" height="18" rx="2" fill="#f8fafc" opacity="0.95" />
                          <text x="0" y="-20" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#0f172a" className="font-mono">
                            {add.formula.slice(0, 6)}
                          </text>
                        </g>
                      </g>
                    </>
                  ) : (
                    <>
                      {/* Angled steel lab spatula delivering solid sample */}
                      <g transform={`translate(${add.targetX + dir * 48}, ${lipY - 12})`}>
                        <g className={isLeft ? 'animate-lab-spatula-left' : 'animate-lab-spatula-right'}>
                          {/* Handle */}
                          <rect
                            x={isLeft ? -36 : 0}
                            y="-3.5"
                            width="36"
                            height="7"
                            rx="3"
                            fill="#0d9488"
                            stroke="#115e59"
                            strokeWidth="1"
                          />
                          {/* Stainless blade */}
                          <rect
                            x={isLeft ? -4 : -34}
                            y="-2"
                            width="38"
                            height="4"
                            rx="1.5"
                            fill="#cbd5e1"
                            stroke="#475569"
                            strokeWidth="1"
                          />
                          {/* Scooped tip */}
                          <ellipse
                            cx={isLeft ? 34 : -34}
                            cy="-1"
                            rx="7"
                            ry="3.2"
                            fill="#94a3b8"
                            stroke="#475569"
                            strokeWidth="0.9"
                          />
                        </g>
                      </g>

                      {/* Falling solid pieces (iron nail, zinc granules, ribbon, marble chips, powder) */}
                      {[0, 0.14, 0.28, 0.42].map((delay, idx) => {
                        const startX = add.targetX + (idx - 1.5) * 4;
                        const dx = (idx - 1.5) * 3;
                        if (add.reagentId === 'fe' && idx > 0) return null;
                        return (
                          <g
                            key={idx}
                            transform={`translate(${startX}, ${lipY - 4})`}
                          >
                            <g
                              className="animate-lab-pellet"
                              style={{
                                animationDelay: `${0.18 + delay}s`,
                                '--dx': `${dx}px`,
                                '--dy': `${fallDist}px`
                              } as React.CSSProperties}
                            >
                              {add.reagentId === 'fe' ? (
                                <g>
                                  <rect x="-10" y="-1.8" width="20" height="3.2" rx="1" fill="#64748b" stroke="#334155" strokeWidth="0.6" />
                                  <rect x="-11" y="-3.5" width="2.8" height="6.8" rx="0.7" fill="#475569" />
                                </g>
                              ) : add.reagentId === 'mg' ? (
                                <path d="M -5 0 C -2 -4, 2 4, 5 0" fill="none" stroke="#f1f5f9" strokeWidth="2.4" strokeLinecap="round" />
                              ) : (
                                <polygon
                                  points="-3.5,-2 0,-4 4,-1 2.5,3 -2.5,2.5"
                                  fill={add.color}
                                  stroke="#334155"
                                  strokeWidth="0.7"
                                />
                              )}
                            </g>
                          </g>
                        );
                      })}
                    </>
                  )}

                  {/* Meniscus splash droplets kicking upward on impact */}
                  {[
                    { sx: -12, sy: -14, delay: 0.26 },
                    { sx: 11, sy: -16, delay: 0.3 },
                    { sx: -6, sy: -20, delay: 0.38 },
                    { sx: 8, sy: -12, delay: 0.44 }
                  ].map((drop, i) => (
                    <circle
                      key={`sp-${i}`}
                      cx={hitX}
                      cy={hitY}
                      r="1.9"
                      fill={add.state === 'solid' ? 'rgba(226,232,240,0.92)' : add.color}
                      className="animate-lab-splash"
                      style={{
                        animationDelay: `${drop.delay}s`,
                        '--sx': `${drop.sx}px`,
                        '--sy': `${drop.sy}px`
                      } as React.CSSProperties}
                    />
                  ))}

                  {/* Floating live addition callout (+25 mL HCl / +2 g Zn + reaction ΔT) */}
                  <g transform={`translate(${add.targetX}, ${Math.max(26, add.rimY - 58)})`} className="animate-lab-callout">
                    <rect
                      x={add.deltaTempC !== 0 ? -74 : -56}
                      y="-13"
                      width={add.deltaTempC !== 0 ? 148 : 112}
                      height="22"
                      rx="6"
                      fill="rgba(15,23,42,0.9)"
                      stroke="#14b8a6"
                      strokeWidth="1"
                    />
                    <text y="1.5" textAnchor="middle" fontSize="10" fontWeight="600" fill="#f8fafc" className="font-mono tabular-nums">
                      {add.state === 'solid' ? `+2 g ${add.formula}(s)` : `+25 mL ${add.formula}`}
                      {add.deltaTempC !== 0 ? ` · ${add.deltaTempC > 0 ? '+' : ''}${add.deltaTempC}°C` : ''}
                    </text>
                  </g>
                </g>
              );
            })()}
          </svg>
        </div>
      )}
    </LabWorkbench>
  );
};

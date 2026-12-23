/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ReagentId } from './chemistryEngine';

export type ApparatusCategory =
  | 'glassware'
  | 'heating'
  | 'reagents'
  | 'sensors'
  | 'physics'
  | 'electricity'
  | 'optics'
  | 'biology'
  | 'support';

export type ApparatusShape =
  | 'beaker'
  | 'flask-conical'
  | 'flask-round'
  | 'flask-volumetric'
  | 'test-tube'
  | 'cylinder'
  | 'burette'
  | 'pipette'
  | 'funnel'
  | 'condenser'
  | 'dish'
  | 'crucible'
  | 'mortar'
  | 'burner'
  | 'hotplate'
  | 'ice-bath'
  | 'oven'
  | 'reagent'
  | 'probe'
  | 'meter'
  | 'balance'
  | 'weight'
  | 'magnet'
  | 'pendulum'
  | 'spring'
  | 'pulley'
  | 'prism'
  | 'lens'
  | 'mirror'
  | 'laser'
  | 'supply'
  | 'resistor'
  | 'bulb'
  | 'switch'
  | 'coil'
  | 'oscilloscope'
  | 'microscope'
  | 'centrifuge'
  | 'gel'
  | 'model-dna'
  | 'stand'
  | 'safety'
  | 'generic-box';

export interface RepositoryItem {
  id: string;
  name: string;
  category: ApparatusCategory;
  spec: string;
  shape?: ApparatusShape;
  reagentId?: ReagentId;
  powerWatts?: number;
  width: number;
  height: number;
}

export interface BenchItem {
  instanceId: string;
  catalogId: string;
  name: string;
  category: ApparatusCategory;
  shape?: ApparatusShape;
  x: number;
  y: number;
  vy: number;
  width: number;
  height: number;
  contents: ReagentId[];
  temperatureC: number;
  isOn?: boolean;
  powerWatts?: number;
  reagentId?: ReagentId;
}

export const EQUIPMENT_REPOSITORY: RepositoryItem[] = [
  // === GLASSWARE & VESSELS (26 items) ===
  { id: 'beaker-50', name: '50 mL Beaker', category: 'glassware', shape: 'beaker', spec: 'Borosilicate small', width: 70, height: 84 },
  { id: 'beaker-250', name: '250 mL Beaker', category: 'glassware', shape: 'beaker', spec: 'Borosilicate standard', width: 92, height: 108 },
  { id: 'beaker-500', name: '500 mL Beaker', category: 'glassware', shape: 'beaker', spec: 'Heavy-duty lab', width: 106, height: 122 },
  { id: 'beaker-1000', name: '1000 mL Beaker', category: 'glassware', shape: 'beaker', spec: 'Bulk solution', width: 118, height: 132 },
  { id: 'flask-erlenmeyer', name: 'Conical Flask', category: 'glassware', shape: 'flask-conical', spec: '250 mL Erlenmeyer', width: 96, height: 112 },
  { id: 'flask-round', name: 'Round-Bottom Flask', category: 'glassware', shape: 'flask-round', spec: '250 mL Distillation', width: 94, height: 116 },
  { id: 'flask-flat', name: 'Florence Flask', category: 'glassware', shape: 'flask-round', spec: 'Flat-bottom boiling', width: 94, height: 116 },
  { id: 'flask-volumetric', name: 'Volumetric Flask', category: 'glassware', shape: 'flask-volumetric', spec: '250 mL Class A', width: 88, height: 126 },
  { id: 'flask-buchner', name: 'Buchner Filter Flask', category: 'glassware', shape: 'flask-conical', spec: 'Side-arm vacuum', width: 96, height: 114 },
  { id: 'test-tube', name: 'Test Tube', category: 'glassware', shape: 'test-tube', spec: '50 mL Reaction tube', width: 46, height: 110 },
  { id: 'boiling-tube', name: 'Boiling Tube', category: 'glassware', shape: 'test-tube', spec: 'Heavy Pyrex 150 mm', width: 52, height: 118 },
  { id: 'cylinder-10', name: '10 mL Cylinder', category: 'glassware', shape: 'cylinder', spec: '±0.1 mL graduated', width: 48, height: 118 },
  { id: 'cylinder-100', name: '100 mL Cylinder', category: 'glassware', shape: 'cylinder', spec: '±1 mL graduated', width: 56, height: 132 },
  { id: 'burette-50', name: '50 mL Burette', category: 'glassware', shape: 'burette', spec: 'PTFE stopcock', width: 44, height: 146 },
  { id: 'pipette-vol', name: 'Volumetric Pipette', category: 'glassware', shape: 'pipette', spec: '25.0 mL transfer', width: 36, height: 124 },
  { id: 'pipette-dropper', name: 'Pasteur Dropper', category: 'glassware', shape: 'pipette', spec: 'Micro-dispensing', width: 34, height: 94 },
  { id: 'funnel-filter', name: 'Glass Filter Funnel', category: 'glassware', shape: 'funnel', spec: '60° stem funnel', width: 76, height: 96 },
  { id: 'funnel-sep', name: 'Separatory Funnel', category: 'glassware', shape: 'funnel', spec: 'Liquid extraction', width: 72, height: 122 },
  { id: 'funnel-buchner', name: 'Buchner Funnel', category: 'glassware', shape: 'funnel', spec: 'Porcelain vacuum', width: 82, height: 84 },
  { id: 'condenser-liebig', name: 'Liebig Condenser', category: 'glassware', shape: 'condenser', spec: 'Water-cooled vapor', width: 128, height: 52 },
  { id: 'watch-glass', name: 'Watch Glass', category: 'glassware', shape: 'dish', spec: 'Evaporation cover', width: 86, height: 28 },
  { id: 'petri-dish', name: 'Petri Dish', category: 'glassware', shape: 'dish', spec: '90 mm culture dish', width: 84, height: 30 },
  { id: 'evap-dish', name: 'Evaporating Dish', category: 'glassware', shape: 'dish', spec: 'Glazed porcelain', width: 86, height: 38 },
  { id: 'crucible', name: 'Porcelain Crucible', category: 'glassware', shape: 'crucible', spec: 'High-heat ignition', width: 58, height: 54 },
  { id: 'mortar-pestle', name: 'Mortar & Pestle', category: 'glassware', shape: 'mortar', spec: 'Solid grinding', width: 84, height: 68 },
  { id: 'gas-jar', name: 'Gas Collection Jar', category: 'glassware', shape: 'beaker', spec: 'Ground-glass lip', width: 68, height: 118 },
  { id: 'bell-jar', name: 'Vacuum Bell Jar', category: 'glassware', shape: 'beaker', spec: 'Sealed enclosure', width: 108, height: 118 },

  // === HEATING & COOLING (13 items) ===
  { id: 'bunsen-burner', name: 'Bunsen Burner', category: 'heating', shape: 'burner', spec: '420 W Blue flame', powerWatts: 420, width: 78, height: 74 },
  { id: 'spirit-lamp', name: 'Spirit Alcohol Lamp', category: 'heating', shape: 'burner', spec: '180 W Ethanol wick', powerWatts: 180, width: 68, height: 64 },
  { id: 'hotplate', name: 'Hotplate Stirrer', category: 'heating', shape: 'hotplate', spec: '300 W Electric', powerWatts: 300, width: 112, height: 42 },
  { id: 'heating-mantle', name: 'Heating Mantle', category: 'heating', shape: 'hotplate', spec: '350 W Round-bottom', powerWatts: 350, width: 102, height: 48 },
  { id: 'water-bath', name: 'Thermostatic Water Bath', category: 'heating', shape: 'oven', spec: '260 W 30–100 °C', powerWatts: 260, width: 118, height: 58 },
  { id: 'oil-bath', name: 'Silicone Oil Bath', category: 'heating', shape: 'oven', spec: '380 W up to 250 °C', powerWatts: 380, width: 110, height: 54 },
  { id: 'sand-bath', name: 'Lab Sand Bath', category: 'heating', shape: 'hotplate', spec: '290 W Even heat', powerWatts: 290, width: 108, height: 42 },
  { id: 'muffle-furnace', name: 'Muffle Furnace', category: 'heating', shape: 'oven', spec: '1200 W Ashing oven', powerWatts: 800, width: 118, height: 92 },
  { id: 'drying-oven', name: 'Convection Drying Oven', category: 'heating', shape: 'oven', spec: '450 W Lab oven', powerWatts: 450, width: 114, height: 92 },
  { id: 'autoclave', name: 'Steam Autoclave', category: 'heating', shape: 'oven', spec: '121 °C Sterilizer', powerWatts: 500, width: 106, height: 96 },
  { id: 'ice-bath', name: 'Ice Water Bath', category: 'heating', shape: 'ice-bath', spec: '−280 W Chiller', powerWatts: -280, width: 110, height: 44 },
  { id: 'dewar-ln2', name: 'Cryogenic Dewar (LN₂)', category: 'heating', shape: 'ice-bath', spec: '−520 W −196 °C', powerWatts: -520, width: 88, height: 92 },
  { id: 'wire-gauze', name: 'Ceramic Wire Gauze', category: 'heating', shape: 'dish', spec: 'Heat diffuser mat', width: 96, height: 18 },

  // === REAGENTS & CHEMICALS (34 items) ===
  { id: 'reagent-water', name: 'Distilled Water', category: 'reagents', shape: 'reagent', spec: 'H₂O Deionized', reagentId: 'water', width: 52, height: 78 },
  { id: 'reagent-hcl', name: 'HCl (1.0 M)', category: 'reagents', shape: 'reagent', spec: 'Strong acid', reagentId: 'hcl', width: 52, height: 78 },
  { id: 'reagent-h2so4', name: 'H₂SO₄ (1.0 M)', category: 'reagents', shape: 'reagent', spec: 'Sulfuric acid', reagentId: 'h2so4', width: 52, height: 78 },
  { id: 'reagent-hno3', name: 'HNO₃ (1.0 M)', category: 'reagents', shape: 'reagent', spec: 'Nitric acid', reagentId: 'hno3', width: 52, height: 78 },
  { id: 'reagent-ch3cooh', name: 'Acetic Acid', category: 'reagents', shape: 'reagent', spec: 'CH₃COOH Weak acid', reagentId: 'ch3cooh', width: 52, height: 78 },
  { id: 'reagent-naoh', name: 'NaOH (1.0 M)', category: 'reagents', shape: 'reagent', spec: 'Strong base', reagentId: 'naoh', width: 52, height: 78 },
  { id: 'reagent-nh4oh', name: 'Ammonia (NH₄OH)', category: 'reagents', shape: 'reagent', spec: 'Weak base', reagentId: 'nh4oh', width: 52, height: 78 },
  { id: 'reagent-cuso4', name: 'CuSO₄ (0.5 M)', category: 'reagents', shape: 'reagent', spec: 'Blue solution', reagentId: 'cuso4', width: 52, height: 78 },
  { id: 'reagent-feso4', name: 'FeSO₄ (0.5 M)', category: 'reagents', shape: 'reagent', spec: 'Green solution', reagentId: 'feso4', width: 52, height: 78 },
  { id: 'reagent-agno3', name: 'AgNO₃ (0.1 M)', category: 'reagents', shape: 'reagent', spec: 'Silver nitrate', reagentId: 'agno3', width: 52, height: 78 },
  { id: 'reagent-nacl', name: 'NaCl (0.1 M)', category: 'reagents', shape: 'reagent', spec: 'Salt solution', reagentId: 'nacl', width: 52, height: 78 },
  { id: 'reagent-nahco3', name: 'NaHCO₃', category: 'reagents', shape: 'reagent', spec: 'Bicarbonate', reagentId: 'nahco3', width: 52, height: 78 },
  { id: 'reagent-na2co3', name: 'Na₂CO₃', category: 'reagents', shape: 'reagent', spec: 'Sodium carbonate', reagentId: 'na2co3', width: 52, height: 78 },
  { id: 'reagent-caco3', name: 'Marble Chips (CaCO₃)', category: 'reagents', shape: 'reagent', spec: 'Solid carbonate', reagentId: 'caco3', width: 52, height: 64 },
  { id: 'reagent-kmno4', name: 'KMnO₄', category: 'reagents', shape: 'reagent', spec: 'Purple oxidizer', reagentId: 'kmno4', width: 52, height: 78 },
  { id: 'reagent-ki', name: 'Potassium Iodide (KI)', category: 'reagents', shape: 'reagent', spec: 'Halide salt', reagentId: 'ki', width: 52, height: 78 },
  { id: 'reagent-pbno32', name: 'Lead(II) Nitrate', category: 'reagents', shape: 'reagent', spec: 'Pb(NO₃)₂ Golden rain', reagentId: 'pbno32', width: 52, height: 78 },
  { id: 'reagent-bacl2', name: 'Barium Chloride', category: 'reagents', shape: 'reagent', spec: 'BaCl₂ Sulfate test', reagentId: 'bacl2', width: 52, height: 78 },
  { id: 'reagent-h2o2', name: 'Hydrogen Peroxide', category: 'reagents', shape: 'reagent', spec: 'H₂O₂ 3% Oxidizer', reagentId: 'h2o2', width: 52, height: 78 },
  { id: 'reagent-ethanol', name: 'Ethanol (95%)', category: 'reagents', shape: 'reagent', spec: 'C₂H₅OH Solvent', reagentId: 'ethanol', width: 52, height: 78 },
  { id: 'reagent-phth', name: 'Phenolphthalein', category: 'reagents', shape: 'reagent', spec: 'Base pink indicator', reagentId: 'phenolphthalein', width: 48, height: 74 },
  { id: 'reagent-meo', name: 'Methyl Orange', category: 'reagents', shape: 'reagent', spec: 'pH 3.1–4.4 indicator', reagentId: 'methylorange', width: 48, height: 74 },
  { id: 'reagent-btb', name: 'Bromothymol Blue', category: 'reagents', shape: 'reagent', spec: 'pH 6.0–7.6 indicator', reagentId: 'bromothymol', width: 48, height: 74 },
  { id: 'reagent-univ', name: 'Universal Indicator', category: 'reagents', shape: 'reagent', spec: 'Full spectrum pH', reagentId: 'universal', width: 48, height: 74 },
  { id: 'reagent-starch', name: 'Starch Solution', category: 'reagents', shape: 'reagent', spec: 'Bio food test', reagentId: 'starch', width: 52, height: 78 },
  { id: 'reagent-iodine', name: 'Iodine (I₂/KI)', category: 'reagents', shape: 'reagent', spec: 'Starch test amber', reagentId: 'iodine', width: 48, height: 74 },
  { id: 'reagent-benedict', name: "Benedict's Reagent", category: 'reagents', shape: 'reagent', spec: 'Reducing sugar test', reagentId: 'benedict', width: 52, height: 78 },
  { id: 'reagent-biuret', name: 'Biuret Reagent', category: 'reagents', shape: 'reagent', spec: 'Protein test', reagentId: 'biuret', width: 52, height: 78 },
  { id: 'reagent-zn', name: 'Zinc Granules', category: 'reagents', shape: 'reagent', spec: 'Zn(s) metal', reagentId: 'zn', width: 52, height: 64 },
  { id: 'reagent-fe', name: 'Iron Nail', category: 'reagents', shape: 'reagent', spec: 'Fe(s) metal', reagentId: 'fe', width: 52, height: 64 },
  { id: 'reagent-mg', name: 'Magnesium Ribbon', category: 'reagents', shape: 'reagent', spec: 'Mg(s) reactive metal', reagentId: 'mg', width: 52, height: 64 },
  { id: 'reagent-cu', name: 'Copper Turnings', category: 'reagents', shape: 'reagent', spec: 'Cu(s) metal', reagentId: 'cu', width: 52, height: 64 },
  { id: 'reagent-na', name: 'Sodium Metal', category: 'reagents', shape: 'reagent', spec: 'Na(s) alkali metal', reagentId: 'na', width: 52, height: 64 },
  { id: 'reagent-sulfur', name: 'Sulfur Powder', category: 'reagents', shape: 'reagent', spec: 'S(s) non-metal', reagentId: 'sulfur', width: 52, height: 64 },

  // === SENSORS & ANALYTICAL METERS (16 items) ===
  { id: 'thermometer', name: 'Digital Thermometer', category: 'sensors', shape: 'probe', spec: '−20 to 120 °C', width: 40, height: 92 },
  { id: 'thermometer-mercury', name: 'Glass Thermometer', category: 'sensors', shape: 'pipette', spec: '−10 to 110 °C', width: 28, height: 112 },
  { id: 'ph-meter', name: 'Digital pH Probe', category: 'sensors', shape: 'probe', spec: 'pH 0.0 – 14.0', width: 44, height: 92 },
  { id: 'conductivity-meter', name: 'Conductivity Meter', category: 'sensors', shape: 'meter', spec: 'µS/cm EC probe', width: 62, height: 74 },
  { id: 'spectrophotometer', name: 'UV-Vis Spectrophotometer', category: 'sensors', shape: 'oscilloscope', spec: '190–1100 nm', width: 114, height: 76 },
  { id: 'colorimeter', name: 'Digital Colorimeter', category: 'sensors', shape: 'meter', spec: 'Absorbance OD', width: 72, height: 68 },
  { id: 'barometer', name: 'Aneroid Barometer', category: 'sensors', shape: 'meter', spec: 'Atmospheric kPa', width: 68, height: 68 },
  { id: 'manometer', name: 'U-Tube Manometer', category: 'sensors', shape: 'condenser', spec: 'Gas pressure ΔP', width: 76, height: 96 },
  { id: 'lux-meter', name: 'Lux Light Meter', category: 'sensors', shape: 'meter', spec: '0–100,000 lux', width: 58, height: 76 },
  { id: 'geiger-counter', name: 'Geiger-Müller Counter', category: 'sensors', shape: 'meter', spec: 'Ionizing radiation', width: 84, height: 68 },
  { id: 'do-meter', name: 'Dissolved O₂ Sensor', category: 'sensors', shape: 'probe', spec: 'mg/L water quality', width: 44, height: 92 },
  { id: 'co2-sensor', name: 'Gas CO₂/O₂ Sensor', category: 'sensors', shape: 'meter', spec: 'ppm respiration', width: 64, height: 74 },
  { id: 'refractometer', name: 'Abbe Refractometer', category: 'sensors', shape: 'microscope', spec: 'Refractive index n', width: 78, height: 84 },
  { id: 'caliper', name: 'Vernier Caliper', category: 'sensors', shape: 'generic-box', spec: '0.02 mm precision', width: 108, height: 34 },
  { id: 'micrometer', name: 'Micrometer Gauge', category: 'sensors', shape: 'generic-box', spec: '0.001 mm screw', width: 92, height: 48 },
  { id: 'stopwatch', name: 'Digital Stopwatch', category: 'sensors', shape: 'meter', spec: '0.01 s lap timer', width: 58, height: 64 },

  // === PHYSICS & MECHANICS (16 items) ===
  { id: 'lab-weight', name: 'Brass Weight (1 kg)', category: 'physics', shape: 'weight', spec: 'Gravity mass', width: 48, height: 56 },
  { id: 'slotted-masses', name: 'Slotted Mass Set', category: 'physics', shape: 'weight', spec: '50–500 g hanger', width: 52, height: 68 },
  { id: 'spring-balance', name: 'Spring Dynamometer', category: 'physics', shape: 'spring', spec: '0–10 N Force meter', width: 42, height: 112 },
  { id: 'pulley-system', name: 'Pulley Block', category: 'physics', shape: 'pulley', spec: 'Low-friction sheave', width: 64, height: 88 },
  { id: 'pendulum', name: 'Simple Pendulum', category: 'physics', shape: 'pendulum', spec: 'SHM bob & rod', width: 78, height: 122 },
  { id: 'inclined-plane', name: 'Inclined Plane Ramp', category: 'physics', shape: 'generic-box', spec: 'Friction & θ ramp', width: 128, height: 64 },
  { id: 'bar-magnet', name: 'Bar Magnet (N–S)', category: 'physics', shape: 'magnet', spec: 'Alnico dipole', width: 88, height: 32 },
  { id: 'horseshoe-magnet', name: 'Horseshoe Magnet', category: 'physics', shape: 'magnet', spec: 'Strong U-field', width: 68, height: 74 },
  { id: 'compass', name: 'Magnetic Compass', category: 'physics', shape: 'meter', spec: '360° field dial', width: 56, height: 56 },
  { id: 'tuning-fork', name: 'Tuning Fork (440 Hz)', category: 'physics', shape: 'stand', spec: 'Acoustic resonance', width: 38, height: 92 },
  { id: 'overflow-can', name: 'Eureka Overflow Can', category: 'physics', shape: 'beaker', spec: 'Archimedes density', width: 78, height: 94 },
  { id: 'boyle-syringe', name: "Boyle's Law Syringe", category: 'physics', shape: 'pipette', spec: 'P–V compression', width: 42, height: 108 },
  { id: 'vacuum-pump', name: 'Vacuum Pump', category: 'physics', shape: 'supply', spec: 'Rotary low-pressure', width: 104, height: 74 },
  { id: 'gyroscope', name: 'Precision Gyroscope', category: 'physics', shape: 'pulley', spec: 'Angular momentum', width: 72, height: 84 },
  { id: 'van-de-graaff', name: 'Van de Graaff Gen.', category: 'physics', shape: 'pendulum', spec: 'Electrostatic dome', width: 80, height: 126 },
  { id: 'meter-rule', name: 'Wooden Meter Rule', category: 'physics', shape: 'generic-box', spec: '100 cm mm scale', width: 146, height: 22 },

  // === ELECTRICITY & ELECTRONICS (16 items) ===
  { id: 'dc-supply', name: 'DC Power Supply', category: 'electricity', shape: 'supply', spec: '0–30 V / 5 A', width: 108, height: 74 },
  { id: 'battery-cell', name: '1.5 V Dry Cell', category: 'electricity', shape: 'supply', spec: 'Standard cell', width: 54, height: 68 },
  { id: 'ammeter', name: 'Analog Ammeter', category: 'electricity', shape: 'meter', spec: '0–5 A current', width: 74, height: 74 },
  { id: 'voltmeter', name: 'Analog Voltmeter', category: 'electricity', shape: 'meter', spec: '0–25 V potential', width: 74, height: 74 },
  { id: 'galvanometer', name: 'Galvanometer', category: 'electricity', shape: 'meter', spec: 'Center-zero µA', width: 74, height: 74 },
  { id: 'multimeter', name: 'Digital Multimeter', category: 'electricity', shape: 'meter', spec: 'V / A / Ω true RMS', width: 62, height: 88 },
  { id: 'oscilloscope', name: 'Dual-Trace Oscilloscope', category: 'electricity', shape: 'oscilloscope', spec: '100 MHz waveform', width: 122, height: 84 },
  { id: 'func-gen', name: 'Signal Generator', category: 'electricity', shape: 'oscilloscope', spec: 'Sine/Square/Tri Hz', width: 108, height: 68 },
  { id: 'resistor-box', name: 'Decade Resistor Box', category: 'electricity', shape: 'resistor', spec: '1 Ω – 10 kΩ', width: 92, height: 48 },
  { id: 'rheostat', name: 'Sliding Rheostat', category: 'electricity', shape: 'resistor', spec: 'Variable 50 Ω', width: 112, height: 46 },
  { id: 'bulb-load', name: 'Filament Bulb Load', category: 'electricity', shape: 'bulb', spec: '12 V tungsten lamp', width: 54, height: 76 },
  { id: 'knife-switch', name: 'Knife Switch (SPST)', category: 'electricity', shape: 'switch', spec: 'Circuit toggle', width: 82, height: 42 },
  { id: 'electromagnet', name: 'Solenoid Electromagnet', category: 'electricity', shape: 'coil', spec: 'Copper wire coil', width: 86, height: 52 },
  { id: 'transformer', name: 'Step-Down Transformer', category: 'electricity', shape: 'coil', spec: 'Iron-core AC', width: 88, height: 68 },
  { id: 'capacitor', name: 'Capacitor Bank', category: 'electricity', shape: 'resistor', spec: '1000 µF electrolytic', width: 62, height: 58 },
  { id: 'breadboard', name: 'Solderless Breadboard', category: 'electricity', shape: 'generic-box', spec: '830 tie points', width: 118, height: 44 },

  // === OPTICS & WAVES (11 items) ===
  { id: 'lens-convex', name: 'Biconvex Lens', category: 'optics', shape: 'lens', spec: 'Converging f=+15 cm', width: 42, height: 96 },
  { id: 'lens-concave', name: 'Biconcave Lens', category: 'optics', shape: 'lens', spec: 'Diverging f=−15 cm', width: 42, height: 96 },
  { id: 'mirror-plane', name: 'Plane Mirror', category: 'optics', shape: 'mirror', spec: 'Silvered optical', width: 32, height: 96 },
  { id: 'mirror-concave', name: 'Concave Mirror', category: 'optics', shape: 'mirror', spec: 'Spherical focal', width: 36, height: 96 },
  { id: 'glass-prism', name: 'Triangular Glass Prism', category: 'optics', shape: 'prism', spec: '60° dispersion', width: 78, height: 72 },
  { id: 'laser-pointer', name: 'Optical Laser Source', category: 'optics', shape: 'laser', spec: '650 nm red beam', width: 92, height: 42 },
  { id: 'ray-box', name: 'Slit Ray Box', category: 'optics', shape: 'laser', spec: 'Parallel white beams', width: 96, height: 52 },
  { id: 'diff-grating', name: 'Diffraction Grating', category: 'optics', shape: 'mirror', spec: '600 lines/mm', width: 36, height: 84 },
  { id: 'polarizer', name: 'Polarizing Filter', category: 'optics', shape: 'lens', spec: 'Linear analyzer', width: 48, height: 78 },
  { id: 'mag-glass', name: 'Magnifying Hand Lens', category: 'optics', shape: 'lens', spec: '5× optical glass', width: 58, height: 86 },
  { id: 'ripple-tank', name: 'Wave Ripple Tank', category: 'optics', shape: 'oven', spec: 'Interference tray', width: 122, height: 46 },

  // === BIOLOGY & MICROSCOPY (14 items) ===
  { id: 'microscope-compound', name: 'Compound Microscope', category: 'biology', shape: 'microscope', spec: '40× – 1000× optical', width: 84, height: 122 },
  { id: 'microscope-stereo', name: 'Stereo Microscope', category: 'biology', shape: 'microscope', spec: 'Dissecting binocular', width: 88, height: 118 },
  { id: 'centrifuge', name: 'Benchtop Centrifuge', category: 'biology', shape: 'centrifuge', spec: '15,000 RPM rotor', width: 98, height: 78 },
  { id: 'vortex-mixer', name: 'Vortex Tube Mixer', category: 'biology', shape: 'centrifuge', spec: 'Orbital agitator', width: 68, height: 64 },
  { id: 'gel-tank', name: 'Gel Electrophoresis', category: 'biology', shape: 'gel', spec: 'DNA separation tank', width: 112, height: 62 },
  { id: 'pcr-cycler', name: 'PCR Thermal Cycler', category: 'biology', shape: 'oscilloscope', spec: 'DNA amplification', width: 102, height: 74 },
  { id: 'incubator', name: 'CO₂ Cell Incubator', category: 'biology', shape: 'oven', spec: '37 °C culture', width: 108, height: 96 },
  { id: 'agar-plate', name: 'Prepared Agar Plate', category: 'biology', shape: 'dish', spec: 'Nutrient petri dish', width: 82, height: 32 },
  { id: 'glass-slide', name: 'Microscope Slide', category: 'biology', shape: 'generic-box', spec: '75×25 mm specimen', width: 88, height: 22 },
  { id: 'dissect-kit', name: 'Dissection Kit Tray', category: 'biology', shape: 'dish', spec: 'Scalpel, forceps, pins', width: 104, height: 38 },
  { id: 'inoculating-loop', name: 'Inoculating Loop', category: 'biology', shape: 'pipette', spec: 'Nichrome sterile', width: 32, height: 104 },
  { id: 'dna-model', name: 'DNA Double Helix', category: 'biology', shape: 'model-dna', spec: 'Molecular model', width: 64, height: 118 },
  { id: 'spirometer', name: 'Digital Spirometer', category: 'biology', shape: 'meter', spec: 'Lung volume flow', width: 78, height: 66 },
  { id: 'potometer', name: 'Transpiration Potometer', category: 'biology', shape: 'condenser', spec: 'Plant water uptake', width: 118, height: 64 },

  // === SUPPORTS, BALANCES & SAFETY (13 items) ===
  { id: 'retort-stand', name: 'Retort Stand & Clamp', category: 'support', shape: 'stand', spec: 'Heavy iron base', width: 82, height: 138 },
  { id: 'tube-rack', name: 'Test Tube Rack', category: 'support', shape: 'generic-box', spec: '6-slot wooden', width: 112, height: 54 },
  { id: 'balance-analytical', name: 'Analytical Balance', category: 'support', shape: 'balance', spec: '0.0001 g draft shield', width: 104, height: 84 },
  { id: 'balance-triple', name: 'Triple Beam Balance', category: 'support', shape: 'balance', spec: '610 g mechanical', width: 120, height: 68 },
  { id: 'crucible-tongs', name: 'Crucible Tongs', category: 'support', shape: 'stand', spec: 'Stainless gripping', width: 42, height: 92 },
  { id: 'stir-rod', name: 'Glass Stirring Rod', category: 'support', shape: 'pipette', spec: 'Borosilicate 25 cm', width: 22, height: 108 },
  { id: 'wash-bottle', name: 'Distilled Wash Bottle', category: 'support', shape: 'reagent', spec: 'LDPE squeeze nozzle', width: 52, height: 84 },
  { id: 'spatula', name: 'Lab Spatula / Scoopula', category: 'support', shape: 'pipette', spec: 'Steel powder scoop', width: 24, height: 96 },
  { id: 'safety-goggles', name: 'Safety Goggles', category: 'support', shape: 'safety', spec: 'Splash-proof ANSI', width: 74, height: 42 },
  { id: 'lab-gloves', name: 'Nitrile Lab Gloves', category: 'support', shape: 'safety', spec: 'Chemical resistant', width: 64, height: 54 },
  { id: 'fire-extinguisher', name: 'CO₂ Fire Extinguisher', category: 'support', shape: 'safety', spec: 'Class B/C lab safety', width: 54, height: 102 },
  { id: 'fume-hood', name: 'Fume Hood Station', category: 'support', shape: 'oven', spec: 'Exhaust ventilation', width: 126, height: 106 },
  { id: 'eyewash', name: 'Eyewash Station', category: 'support', shape: 'safety', spec: 'Emergency flush', width: 72, height: 76 }
];

/**
 * Checks whether a vessel sits directly above a heating or cooling apparatus.
 */
export function findCoupledHeatPower(vessel: BenchItem, allItems: BenchItem[]): number {
  if (vessel.category !== 'glassware') return 0;
  let totalWatts = 0;
  const vesselCenterX = vessel.x;
  const vesselBottomY = vessel.y;

  for (const other of allItems) {
    if (other.category !== 'heating' || !other.isOn) continue;
    const dx = Math.abs(other.x - vesselCenterX);
    const dy = Math.abs(other.y - other.height - vesselBottomY);
    if (dx < 68 && dy < 72) {
      totalWatts += other.powerWatts ?? 0;
    }
  }
  return totalWatts;
}

/**
 * Finds the nearest vessel within pouring distance of a dragged reagent bottle.
 */
export function findTargetVessel(
  source: BenchItem,
  allItems: BenchItem[],
  maxDistance = 82
): BenchItem | null {
  let closest: BenchItem | null = null;
  let bestDist = maxDistance;
  for (const candidate of allItems) {
    if (candidate.instanceId === source.instanceId || candidate.category !== 'glassware') continue;
    const dist = Math.hypot(candidate.x - source.x, candidate.y - source.y);
    if (dist < bestDist) {
      bestDist = dist;
      closest = candidate;
    }
  }
  return closest;
}

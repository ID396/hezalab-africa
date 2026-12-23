/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ReagentId =
  | 'water'
  | 'hcl'
  | 'h2so4'
  | 'hno3'
  | 'ch3cooh'
  | 'naoh'
  | 'nh4oh'
  | 'cuso4'
  | 'feso4'
  | 'agno3'
  | 'nacl'
  | 'nahco3'
  | 'na2co3'
  | 'caco3'
  | 'kmno4'
  | 'ki'
  | 'pbno32'
  | 'bacl2'
  | 'h2o2'
  | 'ethanol'
  | 'phenolphthalein'
  | 'methylorange'
  | 'bromothymol'
  | 'universal'
  | 'starch'
  | 'iodine'
  | 'benedict'
  | 'biuret'
  | 'fe'
  | 'zn'
  | 'mg'
  | 'cu'
  | 'na'
  | 'sulfur'
  | 'carbon';

export interface ReactionResult {
  id: string;
  name: string;
  equation: string;
  liquidColor: string;
  hasBubbles: boolean;
  bubbleColor?: string;
  hasPrecipitate: boolean;
  precipitateColor?: string;
  deltaTempC: number;
  pH: number;
  observation: string;
}

export interface EquilibriumMetrics {
  keq: number;
  no2Fraction: number;
  n2o4Fraction: number;
  shiftDirection: 'forward' | 'reverse' | 'equilibrium';
  shiftLabel: string;
  gasColorRgba: string;
  reactionRateK: number;
}

export const REAGENT_META: Record<
  ReagentId,
  { name: string; formula: string; color: string; pH: number; state: 'liquid' | 'solid' }
> = {
  water: { name: 'Distilled Water', formula: 'H₂O', color: 'rgba(186, 230, 253, 0.36)', pH: 7.0, state: 'liquid' },
  hcl: { name: 'Hydrochloric Acid', formula: '1M HCl', color: 'rgba(224, 242, 254, 0.38)', pH: 1.0, state: 'liquid' },
  h2so4: { name: 'Sulfuric Acid', formula: 'H₂SO₄', color: 'rgba(241, 245, 249, 0.42)', pH: 0.6, state: 'liquid' },
  hno3: { name: 'Nitric Acid', formula: 'HNO₃', color: 'rgba(254, 249, 195, 0.35)', pH: 0.8, state: 'liquid' },
  ch3cooh: { name: 'Acetic Acid', formula: 'CH₃COOH', color: 'rgba(240, 249, 255, 0.42)', pH: 2.9, state: 'liquid' },
  naoh: { name: 'Sodium Hydroxide', formula: '1M NaOH', color: 'rgba(219, 234, 254, 0.42)', pH: 13.0, state: 'liquid' },
  nh4oh: { name: 'Ammonia Solution', formula: 'NH₄OH', color: 'rgba(224, 242, 254, 0.40)', pH: 11.2, state: 'liquid' },
  cuso4: { name: 'Copper(II) Sulfate', formula: 'CuSO₄', color: 'rgba(14, 165, 233, 0.72)', pH: 4.8, state: 'liquid' },
  feso4: { name: 'Iron(II) Sulfate', formula: 'FeSO₄', color: 'rgba(74, 222, 128, 0.56)', pH: 4.2, state: 'liquid' },
  agno3: { name: 'Silver Nitrate', formula: 'AgNO₃', color: 'rgba(241, 245, 249, 0.44)', pH: 5.5, state: 'liquid' },
  nacl: { name: 'Sodium Chloride', formula: 'NaCl', color: 'rgba(224, 242, 254, 0.42)', pH: 7.0, state: 'liquid' },
  nahco3: { name: 'Sodium Bicarbonate', formula: 'NaHCO₃', color: 'rgba(240, 249, 255, 0.5)', pH: 8.4, state: 'liquid' },
  na2co3: { name: 'Sodium Carbonate', formula: 'Na₂CO₃', color: 'rgba(241, 245, 249, 0.48)', pH: 11.0, state: 'liquid' },
  caco3: { name: 'Calcium Carbonate', formula: 'CaCO₃', color: '#f8fafc', pH: 9.0, state: 'solid' },
  kmno4: { name: 'Potassium Permanganate', formula: 'KMnO₄', color: 'rgba(126, 34, 206, 0.80)', pH: 7.0, state: 'liquid' },
  ki: { name: 'Potassium Iodide', formula: 'KI', color: 'rgba(254, 249, 195, 0.40)', pH: 7.0, state: 'liquid' },
  pbno32: { name: 'Lead(II) Nitrate', formula: 'Pb(NO₃)₂', color: 'rgba(241, 245, 249, 0.45)', pH: 4.5, state: 'liquid' },
  bacl2: { name: 'Barium Chloride', formula: 'BaCl₂', color: 'rgba(226, 232, 240, 0.44)', pH: 6.5, state: 'liquid' },
  h2o2: { name: 'Hydrogen Peroxide', formula: 'H₂O₂', color: 'rgba(224, 242, 254, 0.36)', pH: 5.2, state: 'liquid' },
  ethanol: { name: 'Ethanol', formula: 'C₂H₅OH', color: 'rgba(240, 249, 255, 0.30)', pH: 7.0, state: 'liquid' },
  phenolphthalein: { name: 'Phenolphthalein', formula: 'C₂₀H₁₄O₄', color: 'rgba(248, 250, 252, 0.30)', pH: 7.0, state: 'liquid' },
  methylorange: { name: 'Methyl Orange', formula: 'MeO', color: 'rgba(249, 115, 22, 0.72)', pH: 7.0, state: 'liquid' },
  bromothymol: { name: 'Bromothymol Blue', formula: 'BTB', color: 'rgba(16, 185, 129, 0.65)', pH: 7.0, state: 'liquid' },
  universal: { name: 'Universal Indicator', formula: 'pH Ind.', color: 'rgba(34, 197, 94, 0.68)', pH: 7.0, state: 'liquid' },
  starch: { name: 'Starch Solution', formula: 'Starch', color: 'rgba(248, 250, 252, 0.65)', pH: 7.0, state: 'liquid' },
  iodine: { name: 'Iodine Solution', formula: 'I₂/KI', color: 'rgba(180, 83, 9, 0.75)', pH: 6.2, state: 'liquid' },
  benedict: { name: "Benedict's Reagent", formula: 'Ben.', color: 'rgba(2, 132, 199, 0.76)', pH: 10.2, state: 'liquid' },
  biuret: { name: 'Biuret Reagent', formula: 'Biuret', color: 'rgba(56, 189, 248, 0.68)', pH: 12.5, state: 'liquid' },
  fe: { name: 'Iron Nail', formula: 'Fe(s)', color: '#64748b', pH: 7.0, state: 'solid' },
  zn: { name: 'Zinc Granules', formula: 'Zn(s)', color: '#94a3b8', pH: 7.0, state: 'solid' },
  mg: { name: 'Magnesium Ribbon', formula: 'Mg(s)', color: '#cbd5e1', pH: 7.0, state: 'solid' },
  cu: { name: 'Copper Turnings', formula: 'Cu(s)', color: '#c2410c', pH: 7.0, state: 'solid' },
  na: { name: 'Sodium Metal', formula: 'Na(s)', color: '#e2e8f0', pH: 13.5, state: 'solid' },
  sulfur: { name: 'Sulfur Powder', formula: 'S(s)', color: '#facc15', pH: 7.0, state: 'solid' },
  carbon: { name: 'Carbon Rod', formula: 'C(s)', color: '#1e293b', pH: 7.0, state: 'solid' }
};

/**
 * Evaluates chemical reactions when a set of reagents are combined in a vessel.
 */
export function evaluateMixture(contents: ReagentId[]): ReactionResult {
  const set = new Set(contents);
  const hasAcid = set.has('hcl') || set.has('h2so4') || set.has('hno3') || set.has('ch3cooh');
  const hasBase = set.has('naoh') || set.has('nh4oh') || set.has('na2co3');

  if (set.has('na') && (set.has('water') || hasAcid)) {
    return {
      id: 'na-water',
      name: 'Alkali Metal Exothermic Reaction',
      equation: '2Na(s) + 2H₂O(l) → 2NaOH(aq) + H₂(g)↑',
      liquidColor: 'rgba(224, 242, 254, 0.56)',
      hasBubbles: true,
      bubbleColor: '#fef9c3',
      hasPrecipitate: false,
      deltaTempC: 36,
      pH: 13.4,
      observation: 'Rapid darting reaction with intense H₂ gas release and strong alkaline warming.'
    };
  }

  if (set.has('pbno32') && set.has('ki')) {
    return {
      id: 'pb-ki',
      name: 'Golden Rain Precipitation',
      equation: 'Pb(NO₃)₂(aq) + 2KI(aq) → PbI₂(s)↓ + 2KNO₃(aq)',
      liquidColor: 'rgba(254, 240, 138, 0.85)',
      hasBubbles: false,
      hasPrecipitate: true,
      precipitateColor: '#eab308',
      deltaTempC: 1,
      pH: 6.0,
      observation: 'Brilliant golden-yellow PbI₂ crystals precipitate and shimmer downward.'
    };
  }

  if (set.has('bacl2') && set.has('h2so4')) {
    return {
      id: 'ba-so4',
      name: 'Barium Sulfate Precipitation',
      equation: 'BaCl₂(aq) + H₂SO₄(aq) → BaSO₄(s)↓ + 2HCl(aq)',
      liquidColor: 'rgba(248, 250, 252, 0.94)',
      hasBubbles: false,
      hasPrecipitate: true,
      precipitateColor: '#f8fafc',
      deltaTempC: 2,
      pH: 1.4,
      observation: 'Dense milky-white insoluble BaSO₄ precipitate forms instantly.'
    };
  }

  if (set.has('starch') && set.has('iodine')) {
    return {
      id: 'starch-iodine',
      name: 'Starch–Iodine Complex Test',
      equation: 'Starch + I₃⁻ → Blue–Black Amylose Complex',
      liquidColor: 'rgba(30, 27, 75, 0.92)',
      hasBubbles: false,
      hasPrecipitate: false,
      deltaTempC: 0,
      pH: 6.6,
      observation: 'Positive starch test: amber iodine turns deep blue-black immediately.'
    };
  }

  if (set.has('mg') && hasAcid) {
    return {
      id: 'mg-acid',
      name: 'Magnesium Rapid H₂ Evolution',
      equation: 'Mg(s) + 2HCl(aq) → MgCl₂(aq) + H₂(g)↑',
      liquidColor: 'rgba(240, 249, 255, 0.5)',
      hasBubbles: true,
      bubbleColor: '#ffffff',
      hasPrecipitate: false,
      deltaTempC: 24,
      pH: 4.1,
      observation: 'Very vigorous fizzing as magnesium ribbon dissolves releasing H₂ gas.'
    };
  }

  if (set.has('zn') && hasAcid) {
    return {
      id: 'zn-hcl',
      name: 'Acid–Metal Hydrogen Evolution',
      equation: 'Zn(s) + 2HCl(aq) → ZnCl₂(aq) + H₂(g)↑',
      liquidColor: 'rgba(224, 242, 254, 0.45)',
      hasBubbles: true,
      bubbleColor: '#f8fafc',
      hasPrecipitate: false,
      deltaTempC: 18,
      pH: 3.2,
      observation: 'Vigorous H₂ gas effervescence and strong exothermic warming.'
    };
  }

  if ((set.has('nahco3') || set.has('na2co3') || set.has('caco3')) && hasAcid) {
    return {
      id: 'nahco3-hcl',
      name: 'Acid–Carbonate CO₂ Fizz',
      equation: 'NaHCO₃(aq) + HCl(aq) → NaCl(aq) + H₂O(l) + CO₂(g)↑',
      liquidColor: 'rgba(240, 249, 255, 0.52)',
      hasBubbles: true,
      bubbleColor: '#e2e8f0',
      hasPrecipitate: false,
      deltaTempC: -4,
      pH: 6.1,
      observation: 'Rapid CO₂ bubbling accompanied by mild endothermic cooling.'
    };
  }

  if (set.has('agno3') && set.has('nacl')) {
    return {
      id: 'agno3-nacl',
      name: 'Silver Chloride Precipitation',
      equation: 'AgNO₃(aq) + NaCl(aq) → AgCl(s)↓ + NaNO₃(aq)',
      liquidColor: 'rgba(248, 250, 252, 0.92)',
      hasBubbles: false,
      hasPrecipitate: true,
      precipitateColor: '#ffffff',
      deltaTempC: 0,
      pH: 6.4,
      observation: 'Instant milky-white insoluble AgCl curd precipitate forms and settles.'
    };
  }

  if (set.has('fe') && set.has('cuso4')) {
    return {
      id: 'fe-cuso4',
      name: 'Iron–Copper Single Displacement',
      equation: 'Fe(s) + CuSO₄(aq) → FeSO₄(aq) + Cu(s)↓',
      liquidColor: 'rgba(74, 222, 128, 0.55)',
      hasBubbles: false,
      hasPrecipitate: true,
      precipitateColor: '#b45309',
      deltaTempC: 5,
      pH: 5.2,
      observation: 'Blue CuSO₄ fades to pale green FeSO₄ as copper deposits settle.'
    };
  }

  if (set.has('cuso4') && set.has('nh4oh')) {
    return {
      id: 'cu-ammonia',
      name: 'Deep Blue Ammine Complex',
      equation: 'CuSO₄(aq) + 4NH₃(aq) → [Cu(NH₃)₄]SO₄(aq)',
      liquidColor: 'rgba(30, 58, 138, 0.88)',
      hasBubbles: false,
      hasPrecipitate: false,
      deltaTempC: 2,
      pH: 10.6,
      observation: 'Sky-blue solution deepens into an intense royal-blue copper complex.'
    };
  }

  if (set.has('cuso4') && set.has('naoh')) {
    return {
      id: 'cuso4-naoh',
      name: 'Copper(II) Hydroxide Precipitation',
      equation: 'CuSO₄(aq) + 2NaOH(aq) → Cu(OH)₂(s)↓ + Na₂SO₄(aq)',
      liquidColor: 'rgba(56, 189, 248, 0.55)',
      hasBubbles: false,
      hasPrecipitate: true,
      precipitateColor: '#0284c7',
      deltaTempC: 2,
      pH: 10.5,
      observation: 'Gelatinous sky-blue Cu(OH)₂ precipitate forms immediately.'
    };
  }

  if (set.has('phenolphthalein') && hasBase && !hasAcid) {
    return {
      id: 'phth-base',
      name: 'Alkaline Indicator Endpoint',
      equation: 'HIn(colorless) + OH⁻ → In⁻(pink-magenta) + H₂O',
      liquidColor: 'rgba(236, 72, 153, 0.72)',
      hasBubbles: false,
      hasPrecipitate: false,
      deltaTempC: 0,
      pH: 11.4,
      observation: 'Phenolphthalein turns vibrant pink-magenta in basic solution.'
    };
  }

  if (set.has('h2o2') && set.has('kmno4')) {
    return {
      id: 'h2o2-kmno4',
      name: 'Permanganate Redox O₂ Release',
      equation: '2KMnO₄ + 5H₂O₂ + 3H₂SO₄ → 2MnSO₄ + 5O₂↑ + 8H₂O',
      liquidColor: 'rgba(241, 245, 249, 0.5)',
      hasBubbles: true,
      bubbleColor: '#ffffff',
      hasPrecipitate: false,
      deltaTempC: 14,
      pH: 5.0,
      observation: 'Purple KMnO₄ decolorizes rapidly with vigorous O₂ gas bubbling.'
    };
  }

  if (hasAcid && hasBase) {
    return {
      id: 'hcl-naoh',
      name: 'Strong Acid–Base Neutralization',
      equation: 'HCl(aq) + NaOH(aq) → NaCl(aq) + H₂O(l)',
      liquidColor: set.has('phenolphthalein')
        ? 'rgba(244, 114, 182, 0.45)'
        : set.has('bromothymol')
          ? 'rgba(34, 197, 94, 0.6)'
          : 'rgba(224, 242, 254, 0.46)',
      hasBubbles: false,
      hasPrecipitate: false,
      deltaTempC: 7,
      pH: 7.0,
      observation: 'Exothermic neutralization shifts solution pH directly toward 7.0 (neutral).'
    };
  }

  const last = contents[contents.length - 1] ?? 'water';
  const meta = REAGENT_META[last];
  return {
    id: 'mixture',
    name: contents.length <= 1 ? meta.name : 'Physical Mixture (No Reaction)',
    equation:
      contents.length <= 1
        ? `${meta.formula}(aq)`
        : contents.map(c => REAGENT_META[c].formula).join(' + ') + ' → No reaction',
    liquidColor: meta.state === 'liquid' ? meta.color : 'rgba(186, 230, 253, 0.36)',
    hasBubbles: false,
    hasPrecipitate: meta.state === 'solid',
    precipitateColor: meta.state === 'solid' ? meta.color : undefined,
    deltaTempC: 0,
    pH: meta.pH,
    observation:
      contents.length <= 1
        ? 'Vessel holds a single reagent. Pour another reagent or heat it on a burner.'
        : 'No spontaneous reaction between these species at ambient conditions.'
  };
}

export function calculateArrheniusRate(temperatureC: number, activationEnergyKj = 42): number {
  const T = Math.max(200, temperatureC + 273.15);
  const Tref = 298.15;
  const R = 0.008314;
  return Math.exp((-activationEnergyKj / R) * (1 / T - 1 / Tref));
}

export function calculateEquilibriumState(
  temperatureC: number,
  volumeLiters: number,
  totalMoles = 1.0
): EquilibriumMetrics {
  const T = Math.max(240, temperatureC + 273.15);
  const deltaH = -57.2;
  const R = 0.008314;
  const kRef = 0.35;
  const keq = kRef * Math.exp((-deltaH / R) * (1 / T - 1 / 298.15));

  const pressureFactor = Math.max(0.25, 1.0 / Math.max(0.2, volumeLiters)) * Math.max(0.5, totalMoles);
  const n2o4Fraction = (keq * pressureFactor) / (1 + keq * pressureFactor);
  const no2Fraction = 1 - n2o4Fraction;

  const baselineNo2 = 1 / (1 + kRef);
  const diff = no2Fraction - baselineNo2;
  const shiftDirection: EquilibriumMetrics['shiftDirection'] =
    Math.abs(diff) < 0.04 ? 'equilibrium' : diff < 0 ? 'forward' : 'reverse';

  const shiftLabel =
    shiftDirection === 'forward'
      ? 'Shifts → N₂O₄ (colorless)'
      : shiftDirection === 'reverse'
        ? 'Shifts ← 2NO₂ (brown)'
        : 'Dynamic equilibrium';

  const alpha = Math.min(0.86, Math.max(0.08, no2Fraction * (0.45 + 0.45 / Math.max(0.35, volumeLiters))));
  const gasColorRgba = `rgba(180, 83, 9, ${alpha.toFixed(2)})`;

  return {
    keq,
    no2Fraction,
    n2o4Fraction,
    shiftDirection,
    shiftLabel,
    gasColorRgba,
    reactionRateK: calculateArrheniusRate(temperatureC)
  };
}

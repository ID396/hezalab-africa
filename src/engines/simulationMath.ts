/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface InstrumentSpec {
  name: string;
  unit: string;
  uncertainty: number;
  decimals: number;
}

export const INSTRUMENT_SPECS = {
  voltmeter: { name: 'DC Voltmeter', unit: 'V', uncertainty: 0.02, decimals: 2 },
  ammeter: { name: 'DC Ammeter', unit: 'A', uncertainty: 0.005, decimals: 3 },
  protractor: { name: 'Goniometer / Protractor', unit: '°', uncertainty: 0.5, decimals: 1 },
  rulerMeters: { name: 'Range Scale', unit: 'm', uncertainty: 0.1, decimals: 1 },
  burette: { name: '50 mL Class-A Burette', unit: 'mL', uncertainty: 0.05, decimals: 2 },
  phMeter: { name: 'Digital pH Probe', unit: 'pH', uncertainty: 0.02, decimals: 2 },
  gasTube: { name: 'Hofmann Graduated Tube', unit: 'mL', uncertainty: 0.5, decimals: 1 },
  bubbleCounter: { name: 'O₂ Bubble Counter', unit: 'bubbles/min', uncertainty: 1, decimals: 0 }
} as const satisfies Record<string, InstrumentSpec>;

/**
 * Deterministic [-1, 1] pseudo-random offset for reproducible measurement uncertainty.
 */
export function deterministicUnitOffset(seed: number, salt: number): number {
  const x = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453;
  const frac = x - Math.floor(x);
  return frac * 2 - 1;
}

/**
 * Applies reproducible instrument reading uncertainty (±tolerance) when enabled.
 */
export function applyInstrumentUncertainty(
  trueValue: number,
  uncertainty: number,
  enabled: boolean,
  seed: number,
  salt = 1
): number {
  if (!enabled || !Number.isFinite(trueValue) || uncertainty <= 0) return trueValue;
  return trueValue + deterministicUnitOffset(seed, salt) * uncertainty;
}

export interface OhmsLawInput {
  voltageV: number;
  resistanceOhm: number;
  isSwitchClosed: boolean;
  ratedPowerW?: number;
  ammeterMaxA?: number;
}

export interface OhmsLawMetrics {
  isValid: boolean;
  currentA: number;
  powerW: number;
  isOverloaded: boolean;
  isAmmeterOverRange: boolean;
  safetyWarning: string | null;
}

/**
 * Computes closed-circuit DC Ohm's Law metrics with physical validity and bench safety guards.
 */
export function calculateOhmsLawMetrics(input: OhmsLawInput): OhmsLawMetrics {
  const {
    voltageV,
    resistanceOhm,
    isSwitchClosed,
    ratedPowerW = 5.0,
    ammeterMaxA = 1.5
  } = input;

  if (!Number.isFinite(voltageV) || !Number.isFinite(resistanceOhm)) {
    return {
      isValid: false,
      currentA: 0,
      powerW: 0,
      isOverloaded: false,
      isAmmeterOverRange: false,
      safetyWarning: 'Invalid electrical input: voltage and resistance must be finite numbers.'
    };
  }
  if (resistanceOhm <= 0) {
    return {
      isValid: false,
      currentA: 0,
      powerW: 0,
      isOverloaded: true,
      isAmmeterOverRange: true,
      safetyWarning: 'Short-circuit fault: resistance must be greater than 0 Ω.'
    };
  }
  if (voltageV < 0) {
    return {
      isValid: false,
      currentA: 0,
      powerW: 0,
      isOverloaded: false,
      isAmmeterOverRange: false,
      safetyWarning: 'Reverse polarity fault: DC supply voltage cannot be negative in this circuit.'
    };
  }

  const currentA = isSwitchClosed ? voltageV / resistanceOhm : 0;
  const powerW = isSwitchClosed ? voltageV * currentA : 0;
  const isOverloaded = powerW > ratedPowerW;
  const isAmmeterOverRange = currentA > ammeterMaxA;

  let safetyWarning: string | null = null;
  if (isOverloaded && isAmmeterOverRange) {
    safetyWarning = `Overload & meter over-range: ${powerW.toFixed(1)} W exceeds ${ratedPowerW} W resistor rating and ${currentA.toFixed(2)} A exceeds ${ammeterMaxA} A ammeter scale.`;
  } else if (isOverloaded) {
    safetyWarning = `Thermal overload: ${powerW.toFixed(1)} W exceeds the ${ratedPowerW} W ceramic resistor rating.`;
  } else if (isAmmeterOverRange) {
    safetyWarning = `Ammeter over-range: ${currentA.toFixed(2)} A exceeds the ${ammeterMaxA} A full-scale deflection.`;
  }

  return {
    isValid: true,
    currentA,
    powerW,
    isOverloaded,
    isAmmeterOverRange,
    safetyWarning
  };
}

export interface ProjectileInput {
  angleDeg: number;
  velocityMs: number;
  gravityMps2: number;
}

export interface ProjectileMetrics {
  isValid: boolean;
  vxMs: number;
  vy0Ms: number;
  flightTimeS: number;
  maxHeightM: number;
  rangeM: number;
  totalEnergyPerKg: number;
  warning: string | null;
}

/**
 * Computes ideal 2D ballistic kinematics on level ground with physical parameter validation.
 */
export function calculateProjectileMetrics(input: ProjectileInput): ProjectileMetrics {
  const { angleDeg, velocityMs, gravityMps2 } = input;
  if (
    !Number.isFinite(angleDeg) ||
    !Number.isFinite(velocityMs) ||
    !Number.isFinite(gravityMps2) ||
    gravityMps2 <= 0 ||
    velocityMs < 0 ||
    angleDeg < 0 ||
    angleDeg > 90
  ) {
    return {
      isValid: false,
      vxMs: 0,
      vy0Ms: 0,
      flightTimeS: 0,
      maxHeightM: 0,
      rangeM: 0,
      totalEnergyPerKg: 0,
      warning: 'Invalid kinematics input: require g > 0 m/s², v₀ ≥ 0 m/s, and 0° ≤ θ ≤ 90°.'
    };
  }

  const rad = (angleDeg * Math.PI) / 180;
  const vxMs = angleDeg === 90 ? 0 : velocityMs * Math.cos(rad);
  const vy0Ms = angleDeg === 0 ? 0 : velocityMs * Math.sin(rad);
  const flightTimeS = (2 * vy0Ms) / gravityMps2;
  const maxHeightM = (vy0Ms * vy0Ms) / (2 * gravityMps2);
  const rangeM = vxMs * flightTimeS;
  const totalEnergyPerKg = 0.5 * velocityMs * velocityMs;

  return {
    isValid: true,
    vxMs,
    vy0Ms,
    flightTimeS,
    maxHeightM,
    rangeM,
    totalEnergyPerKg,
    warning: null
  };
}

export function sampleProjectileEnergyProfile(
  input: ProjectileInput,
  steps = 24
): { t: number; kePerKg: number; pePerKg: number; yM: number }[] {
  const metrics = calculateProjectileMetrics(input);
  if (!metrics.isValid || metrics.flightTimeS <= 0) return [];
  const rows: { t: number; kePerKg: number; pePerKg: number; yM: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * metrics.flightTimeS;
    const vy = metrics.vy0Ms - input.gravityMps2 * t;
    const yM = Math.max(0, metrics.vy0Ms * t - 0.5 * input.gravityMps2 * t * t);
    const kePerKg = 0.5 * (metrics.vxMs * metrics.vxMs + vy * vy);
    const pePerKg = input.gravityMps2 * yM;
    rows.push({ t, kePerKg, pePerKg, yM });
  }
  return rows;
}

/**
 * Exact strong-acid / strong-base titration pH at 25 °C using water auto-ionization
 * charge balance: [H+]^2 - Delta*[H+] - Kw = 0, where Kw = 1.0e-14.
 */
export function calculateStrongAcidBasePH(
  baseAddedMl: number,
  acidConcentrationM = 0.1,
  acidVolumeMl = 25.0,
  baseConcentrationM = 0.1
): number {
  if (
    !Number.isFinite(baseAddedMl) ||
    !Number.isFinite(acidConcentrationM) ||
    !Number.isFinite(acidVolumeMl) ||
    !Number.isFinite(baseConcentrationM) ||
    baseAddedMl < 0 ||
    acidVolumeMl <= 0 ||
    acidConcentrationM < 0 ||
    baseConcentrationM < 0
  ) {
    return 7.0;
  }

  const vAcidL = acidVolumeMl / 1000;
  const vBaseL = baseAddedMl / 1000;
  const totalVolL = vAcidL + vBaseL;
  const molesH = vAcidL * acidConcentrationM;
  const molesOH = vBaseL * baseConcentrationM;
  const delta = (molesH - molesOH) / totalVolL;
  const kw = 1e-14;

  // Numerically stable positive root of [H+]^2 - delta*[H+] - Kw = 0
  const concH =
    delta >= 0
      ? 0.5 * (delta + Math.sqrt(delta * delta + 4 * kw))
      : (2 * kw) / (-delta + Math.sqrt(delta * delta + 4 * kw));

  const ph = -Math.log10(Math.max(1e-15, concH));
  return Math.max(0, Math.min(14, ph));
}

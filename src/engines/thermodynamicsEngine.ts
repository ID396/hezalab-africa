/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type PhaseState = 'solid' | 'liquid' | 'gas';

export interface ThermalSample {
  temperatureC: number;
  massGrams: number;
  specificHeat: number; // J/(g·°C), water = 4.184
  boilingPointC: number;
  freezingPointC: number;
}

export interface ThermalStepOutput {
  temperatureC: number;
  heatTransferredJ: number;
  phase: PhaseState;
  isBoiling: boolean;
  isFreezing: boolean;
}

const AMBIENT_TEMP_C = 22.0;
const COOLING_COEFFICIENT = 0.018; // s^-1 effective radiative/convective loss

/**
 * Determines matter phase state based on temperature thresholds.
 */
export function getPhaseState(
  temperatureC: number,
  freezingPointC = 0,
  boilingPointC = 100
): PhaseState {
  if (temperatureC <= freezingPointC) return 'solid';
  if (temperatureC >= boilingPointC) return 'gas';
  return 'liquid';
}

/**
 * Computes thermal equilibrium temperature when two liquids/substances mix.
 * T_eq = (m1·c1·T1 + m2·c2·T2) / (m1·c1 + m2·c2)
 */
export function computeThermalEquilibrium(a: ThermalSample, b: ThermalSample): number {
  if (
    !Number.isFinite(a.massGrams) ||
    !Number.isFinite(a.specificHeat) ||
    !Number.isFinite(b.massGrams) ||
    !Number.isFinite(b.specificHeat) ||
    a.massGrams <= 0 ||
    a.specificHeat <= 0 ||
    b.massGrams <= 0 ||
    b.specificHeat <= 0
  ) {
    return NaN;
  }
  const capA = a.massGrams * a.specificHeat;
  const capB = b.massGrams * b.specificHeat;
  return (capA * a.temperatureC + capB * b.temperatureC) / (capA + capB);
}

/**
 * Steps vessel temperature forward by dt seconds combining:
 * - External heat source / chiller power (Watts; negative = ice bath cooling)
 * - Newton's Law of Cooling toward ambient room temperature
 */
export function stepThermodynamics(
  sample: ThermalSample,
  powerWatts: number,
  dtSeconds: number,
  ambientC = AMBIENT_TEMP_C
): ThermalStepOutput {
  const dt = Math.max(0, Math.min(dtSeconds, 2.0));
  const heatCapacity = Math.max(1, sample.massGrams * sample.specificHeat);

  // Active heater/chiller energy input
  const activeHeatJ = powerWatts * dt;
  const dTempSource = activeHeatJ / heatCapacity;

  // Newton's law of cooling toward ambient temperature
  const dTempAmbient = -COOLING_COEFFICIENT * (sample.temperatureC - ambientC) * dt;

  // Clamp within lab operating range (-20°C to 105°C for aqueous solutions)
  const rawNext = sample.temperatureC + dTempSource + dTempAmbient;
  const clamped =
    powerWatts > 0
      ? Math.min(sample.boilingPointC, rawNext)
      : Math.max(-15, rawNext);

  const actualHeatJ = (clamped - sample.temperatureC) * heatCapacity;
  const phase = getPhaseState(clamped, sample.freezingPointC, sample.boilingPointC);

  return {
    temperatureC: Number(clamped.toFixed(2)),
    heatTransferredJ: Number(actualHeatJ.toFixed(1)),
    phase,
    isBoiling: clamped >= sample.boilingPointC - 0.5 && powerWatts > 0,
    isFreezing: clamped <= sample.freezingPointC + 0.5 && powerWatts < 0
  };
}

/**
 * Converts Celsius to Kelvin.
 */
export function celsiusToKelvin(tempC: number): number {
  return tempC + 273.15;
}

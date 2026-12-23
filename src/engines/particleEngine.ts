/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const GAS_CONSTANT_L_ATM = 0.082057; // L·atm / (mol·K)
export const ATM_TO_KPA = 101.325;

export interface GasState {
  moles: number;
  volumeLiters: number;
  temperatureC: number;
}

export interface GasMetrics {
  isValid: boolean;
  pressureAtm: number;
  pressureKpa: number;
  rmsSpeedMs: number;
  temperatureK: number;
  warning?: string;
}

export interface SimParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  kind: 'gas' | 'bubble' | 'precipitate' | 'steam';
  alpha: number;
}

/**
 * Computes Ideal Gas pressure (P = nRT/V) and relative RMS molecular speed (~ sqrt(T)).
 */
export function calculateIdealGasMetrics(state: GasState): GasMetrics {
  if (
    !Number.isFinite(state.moles) ||
    !Number.isFinite(state.volumeLiters) ||
    !Number.isFinite(state.temperatureC) ||
    state.moles <= 0 ||
    state.volumeLiters <= 0 ||
    state.temperatureC <= -273.15
  ) {
    return {
      isValid: false,
      pressureAtm: 0,
      pressureKpa: 0,
      rmsSpeedMs: 0,
      temperatureK: 0,
      warning: 'Physically impossible gas state: require n > 0 mol, V > 0 L, and T > −273.15 °C.'
    };
  }
  const temperatureK = Math.max(10, state.temperatureC + 273.15);
  const safeVolume = Math.max(0.15, state.volumeLiters);
  const pressureAtm = (state.moles * GAS_CONSTANT_L_ATM * temperatureK) / safeVolume;
  const pressureKpa = pressureAtm * ATM_TO_KPA;
  // Relative RMS speed using molar mass ~ 0.046 kg/mol (NO2 baseline)
  const rmsSpeedMs = Math.sqrt((3 * 8.314 * temperatureK) / 0.046);

  return {
    isValid: true,
    pressureAtm,
    pressureKpa,
    rmsSpeedMs,
    temperatureK
  };
}

/**
 * Generates an initial cloud of gas particles inside a chamber rectangle.
 */
export function createGasParticles(
  count: number,
  width: number,
  height: number,
  baseSpeed = 55
): SimParticle[] {
  const particles: SimParticle[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i * 2.39996) % (Math.PI * 2);
    const speed = baseSpeed * (0.65 + (i % 5) * 0.16);
    particles.push({
      x: 12 + ((i * 37) % Math.max(20, width - 24)),
      y: 12 + ((i * 53) % Math.max(20, height - 24)),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 3.2 + (i % 2) * 1.1,
      color: '#d97706',
      kind: 'gas',
      alpha: 0.9
    });
  }
  return particles;
}

/**
 * Steps gas/liquid/precipitate particles inside a dynamic bounding box [0..width] x [topY..height].
 * Speed scales continuously with sqrt(temperatureK).
 */
export function stepChamberParticles(
  particles: SimParticle[],
  width: number,
  topY: number,
  height: number,
  temperatureK: number,
  dtSeconds: number
): number {
  const dt = Math.max(0, Math.min(dtSeconds, 0.05));
  const speedScale = Math.sqrt(Math.max(100, temperatureK) / 298.15);
  let wallCollisions = 0;

  for (const p of particles) {
    p.x += p.vx * speedScale * dt;
    p.y += p.vy * speedScale * dt;

    if (p.x - p.radius < 2) {
      p.x = 2 + p.radius;
      p.vx = Math.abs(p.vx);
      wallCollisions++;
    } else if (p.x + p.radius > width - 2) {
      p.x = width - 2 - p.radius;
      p.vx = -Math.abs(p.vx);
      wallCollisions++;
    }

    if (p.y - p.radius < topY + 2) {
      p.y = topY + 2 + p.radius;
      p.vy = Math.abs(p.vy);
      wallCollisions++;
    } else if (p.y + p.radius > height - 2) {
      p.y = height - 2 - p.radius;
      p.vy = -Math.abs(p.vy);
      wallCollisions++;
    }
  }

  return wallCollisions;
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface GravityPreset {
  id: 'earth' | 'moon' | 'mars' | 'jupiter';
  name: string;
  g: number; // m/s^2
}

export const GRAVITY_PRESETS: GravityPreset[] = [
  { id: 'earth', name: 'Earth', g: 9.81 },
  { id: 'moon', name: 'Moon', g: 1.62 },
  { id: 'mars', name: 'Mars', g: 3.71 },
  { id: 'jupiter', name: 'Jupiter', g: 24.79 }
];

export const GRAVITATIONAL_CONSTANT = 6.6743e-11; // N·m^2/kg^2

export interface RigidBody2D {
  x: number;
  y: number;
  vx: number;
  vy: number;
  restitution: number; // 0 (no bounce) to 1 (elastic)
  isPinned?: boolean;
}

/**
 * Newton's Law of Universal Gravitation.
 */
export function calculateGravitationalForce(mass1Kg: number, mass2Kg: number, distanceM: number): number {
  if (
    !Number.isFinite(mass1Kg) ||
    !Number.isFinite(mass2Kg) ||
    !Number.isFinite(distanceM) ||
    mass1Kg <= 0 ||
    mass2Kg <= 0 ||
    distanceM <= 0
  ) {
    return 0;
  }
  const safeR = Math.max(0.001, distanceM);
  return (GRAVITATIONAL_CONSTANT * mass1Kg * mass2Kg) / (safeR * safeR);
}

/**
 * Semi-implicit Euler step for a benchtop object settling under gravity.
 * Canvas coordinates use +Y downward, so gravity accelerates +vy.
 */
export function stepGravityBody(
  body: RigidBody2D,
  gravityMps2: number,
  floorY: number,
  dtSeconds: number,
  pixelsPerMeter = 42,
  drag = 0.08
): RigidBody2D {
  if (body.isPinned) return body;
  const dt = Math.max(0, Math.min(dtSeconds, 0.05));
  const ay = gravityMps2 * pixelsPerMeter;

  let nextVy = (body.vy + ay * dt) * (1 - drag * dt);
  let nextVx = body.vx * (1 - drag * dt);
  let nextY = body.y + nextVy * dt;
  let nextX = body.x + nextVx * dt;

  if (nextY >= floorY) {
    nextY = floorY;
    if (Math.abs(nextVy) > 18) {
      nextVy = -nextVy * body.restitution;
    } else {
      nextVy = 0;
    }
    nextVx *= 0.85; // bench surface friction
  }

  return {
    ...body,
    x: nextX,
    y: nextY,
    vx: nextVx,
    vy: nextVy
  };
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  celsiusToKelvin,
  computeThermalEquilibrium,
  getPhaseState,
  stepThermodynamics
} from './thermodynamicsEngine';
import {
  GRAVITY_PRESETS,
  calculateGravitationalForce,
  stepGravityBody
} from './gravityEngine';
import {
  calculateIdealGasMetrics,
  createGasParticles,
  stepChamberParticles
} from './particleEngine';
import {
  calculateArrheniusRate,
  calculateEquilibriumState,
  evaluateMixture
} from './chemistryEngine';
import {
  EQUIPMENT_REPOSITORY,
  findCoupledHeatPower,
  findTargetVessel,
  type BenchItem
} from './assemblyEngine';
import {
  INSTRUMENT_SPECS,
  applyInstrumentUncertainty,
  calculateOhmsLawMetrics,
  calculateProjectileMetrics,
  sampleProjectileEnergyProfile,
  calculateStrongAcidBasePH
} from './simulationMath';

describe('thermodynamicsEngine', () => {
  it('classifies phase states accurately', () => {
    expect(getPhaseState(-5)).toBe('solid');
    expect(getPhaseState(25)).toBe('liquid');
    expect(getPhaseState(100)).toBe('gas');
  });

  it('computes thermal equilibrium of two mixed samples', () => {
    const eq = computeThermalEquilibrium(
      { temperatureC: 20, massGrams: 100, specificHeat: 4.184, boilingPointC: 100, freezingPointC: 0 },
      { temperatureC: 80, massGrams: 100, specificHeat: 4.184, boilingPointC: 100, freezingPointC: 0 }
    );
    expect(eq).toBeCloseTo(50, 3);
  });

  it('heats and clamps aqueous solution at boiling point', () => {
    const out = stepThermodynamics(
      { temperatureC: 99, massGrams: 50, specificHeat: 4.184, boilingPointC: 100, freezingPointC: 0 },
      2000,
      1.0
    );
    expect(out.temperatureC).toBe(100);
    expect(out.isBoiling).toBe(true);
    expect(celsiusToKelvin(0)).toBeCloseTo(273.15, 2);
  });

  it('cools warm liquid toward ambient when heater is off', () => {
    const out = stepThermodynamics(
      { temperatureC: 80, massGrams: 100, specificHeat: 4.184, boilingPointC: 100, freezingPointC: 0 },
      0,
      1.0,
      22
    );
    expect(out.temperatureC).toBeLessThan(80);
  });
});

describe('gravityEngine', () => {
  it('includes Earth, Moon, Mars, and Jupiter presets', () => {
    expect(GRAVITY_PRESETS.map(p => p.id)).toEqual(['earth', 'moon', 'mars', 'jupiter']);
  });

  it('computes inverse-square gravitational force', () => {
    const f1 = calculateGravitationalForce(100, 100, 1);
    const f2 = calculateGravitationalForce(100, 100, 2);
    expect(f1 / f2).toBeCloseTo(4, 3);
  });

  it('accelerates falling bodies downward and bounces off the bench floor', () => {
    const falling = stepGravityBody({ x: 100, y: 100, vx: 0, vy: 0, restitution: 0.5 }, 9.81, 400, 0.04);
    expect(falling.y).toBeGreaterThan(100);
    expect(falling.vy).toBeGreaterThan(0);

    const bounced = stepGravityBody({ x: 100, y: 398, vx: 0, vy: 120, restitution: 0.5 }, 9.81, 400, 0.04);
    expect(bounced.y).toBe(400);
    expect(bounced.vy).toBeLessThan(0);
  });
});

describe('particleEngine', () => {
  it('follows Boyle and Gay-Lussac scaling in Ideal Gas metrics', () => {
    const base = calculateIdealGasMetrics({ moles: 1, volumeLiters: 2, temperatureC: 25 });
    const compressed = calculateIdealGasMetrics({ moles: 1, volumeLiters: 1, temperatureC: 25 });
    const heated = calculateIdealGasMetrics({ moles: 1, volumeLiters: 2, temperatureC: 125 });

    expect(compressed.pressureAtm / base.pressureAtm).toBeCloseTo(2, 3);
    expect(heated.pressureAtm).toBeGreaterThan(base.pressureAtm);
    expect(heated.rmsSpeedMs).toBeGreaterThan(base.rmsSpeedMs);
  });

  it('keeps chamber particles bounded inside the piston walls', () => {
    const particles = createGasParticles(20, 200, 200, 120);
    stepChamberParticles(particles, 200, 40, 200, 350, 0.04);
    for (const p of particles) {
      expect(p.x).toBeGreaterThanOrEqual(2);
      expect(p.x).toBeLessThanOrEqual(198);
      expect(p.y).toBeGreaterThanOrEqual(42);
      expect(p.y).toBeLessThanOrEqual(198);
    }
  });
});

describe('chemistryEngine', () => {
  it('evaluates key displacement, precipitation, gas evolution, and neutralization reactions', () => {
    expect(evaluateMixture(['zn', 'hcl']).hasBubbles).toBe(true);
    expect(evaluateMixture(['agno3', 'nacl']).hasPrecipitate).toBe(true);
    expect(evaluateMixture(['fe', 'cuso4']).equation).toContain('FeSO₄');
    expect(evaluateMixture(['hcl', 'naoh']).pH).toBe(7.0);
    expect(evaluateMixture(['pbno32', 'ki']).equation).toContain('PbI₂');
    expect(evaluateMixture(['bacl2', 'h2so4']).hasPrecipitate).toBe(true);
    expect(evaluateMixture(['starch', 'iodine']).name).toContain('Starch');
  });

  it('increases Arrhenius rate constant with higher temperature', () => {
    expect(calculateArrheniusRate(60)).toBeGreaterThan(calculateArrheniusRate(25));
  });

  it('shifts NO2/N2O4 equilibrium according to Le Chatelier principle', () => {
    const cold = calculateEquilibriumState(0, 1.0, 1.0);
    const hot = calculateEquilibriumState(85, 1.0, 1.0);
    const compressed = calculateEquilibriumState(25, 0.5, 1.0);
    const expanded = calculateEquilibriumState(25, 2.0, 1.0);

    expect(hot.no2Fraction).toBeGreaterThan(cold.no2Fraction);
    expect(compressed.n2o4Fraction).toBeGreaterThan(expanded.n2o4Fraction);
  });
});

describe('assemblyEngine', () => {
  it('provides searchable world apparatus catalog items across all 9 categories', () => {
    expect(EQUIPMENT_REPOSITORY.length).toBeGreaterThanOrEqual(150);
    const categories = new Set(EQUIPMENT_REPOSITORY.map(item => item.category));
    expect(categories.size).toBe(9);
  });

  it('detects coupled thermal power and nearby pour targets', () => {
    const burner: BenchItem = {
      instanceId: 'b1',
      catalogId: 'bunsen-burner',
      name: 'Bunsen Burner',
      category: 'heating',
      x: 300,
      y: 400,
      vy: 0,
      width: 78,
      height: 74,
      contents: [],
      temperatureC: 22,
      isOn: true,
      powerWatts: 420
    };
    const beaker: BenchItem = {
      instanceId: 'v1',
      catalogId: 'beaker-250',
      name: '250 mL Beaker',
      category: 'glassware',
      x: 305,
      y: 326,
      vy: 0,
      width: 92,
      height: 108,
      contents: ['water'],
      temperatureC: 22
    };
    const bottle: BenchItem = {
      instanceId: 'r1',
      catalogId: 'reagent-hcl',
      name: 'HCl',
      category: 'reagents',
      x: 330,
      y: 310,
      vy: 0,
      width: 52,
      height: 78,
      contents: [],
      temperatureC: 22,
      reagentId: 'hcl'
    };

    expect(findCoupledHeatPower(beaker, [burner, beaker])).toBe(420);
    expect(findTargetVessel(bottle, [burner, beaker, bottle])?.instanceId).toBe('v1');
  });
});

describe('simulationMath and edge-case guards', () => {
  it('bounds deterministic instrument uncertainty and preserves reproducibility per seed', () => {
    const a1 = applyInstrumentUncertainty(12.0, INSTRUMENT_SPECS.voltmeter.uncertainty, true, 4, 2);
    const a2 = applyInstrumentUncertainty(12.0, INSTRUMENT_SPECS.voltmeter.uncertainty, true, 4, 2);
    expect(a1).toBe(a2);
    expect(Math.abs(a1 - 12.0)).toBeLessThanOrEqual(INSTRUMENT_SPECS.voltmeter.uncertainty + 1e-9);
    expect(applyInstrumentUncertainty(12.0, 0.5, false, 4, 2)).toBe(12.0);
  });

  it('guards Ohm Law against zero resistance and flags resistor overload / over-range', () => {
    const bad = calculateOhmsLawMetrics({ voltageV: 12, resistanceOhm: 0, isSwitchClosed: true });
    expect(bad.isValid).toBe(false);
    expect(bad.currentA).toBe(0);
    expect(bad.safetyWarning).toBeTruthy();

    const overload = calculateOhmsLawMetrics({ voltageV: 24, resistanceOhm: 10, isSwitchClosed: true });
    expect(overload.isValid).toBe(true);
    expect(overload.currentA).toBeCloseTo(2.4, 4);
    expect(overload.powerW).toBeCloseTo(57.6, 4);
    expect(overload.isOverloaded).toBe(true);
    expect(overload.isAmmeterOverRange).toBe(true);
  });

  it('conserves mechanical energy along projectile trajectory and rejects non-positive gravity', () => {
    const bad = calculateProjectileMetrics({ velocityMs: 20, angleDeg: 45, gravityMps2: 0 });
    expect(bad.isValid).toBe(false);
    expect(bad.warning).toBeTruthy();

    const proj = calculateProjectileMetrics({ velocityMs: 20, angleDeg: 45, gravityMps2: 9.81 });
    expect(proj.isValid).toBe(true);
    expect(proj.rangeM).toBeCloseTo((400 * Math.sin(Math.PI / 2)) / 9.81, 2);

    const profile = sampleProjectileEnergyProfile({ velocityMs: 20, angleDeg: 45, gravityMps2: 9.81 }, 20);
    const total0 = profile[0].kePerKg + profile[0].pePerKg;
    for (const pt of profile) {
      expect(pt.kePerKg + pt.pePerKg).toBeCloseTo(total0, 3);
    }
  });

  it('solves strong acid-base charge balance continuously without artificial snaps', () => {
    expect(calculateStrongAcidBasePH(0, 0.1, 25, 0.1)).toBeCloseTo(1.0, 2);
    expect(calculateStrongAcidBasePH(25, 0.1, 25, 0.1)).toBeCloseTo(7.0, 2);
    expect(calculateStrongAcidBasePH(50, 0.1, 25, 0.1)).toBeCloseTo(12.52, 1);
  });

  it('guards gravity, ideal gas, and calorimetry engines on physically impossible inputs', () => {
    expect(calculateGravitationalForce(10, 10, 0)).toBe(0);
    expect(calculateGravitationalForce(-1, 10, 5)).toBe(0);

    const subZero = calculateIdealGasMetrics({ moles: 1, volumeLiters: 22.4, temperatureC: -300 });
    expect(subZero.isValid).toBe(false);
    expect(subZero.warning).toContain('−273.15');

    expect(
      Number.isNaN(
        computeThermalEquilibrium(
          { massGrams: 0, specificHeat: 4.18, temperatureC: 25, boilingPointC: 100, freezingPointC: 0 },
          { massGrams: 100, specificHeat: 4.18, temperatureC: 80, boilingPointC: 100, freezingPointC: 0 }
        )
      )
    ).toBe(true);
  });
});

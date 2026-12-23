import { describe, expect, it } from 'vitest';
import { calculateSnellsRefraction } from './physics/SnellsLawSim';
import { calculateElectrolysisOutputs } from './chemistry/ElectrolysisSim';
import { calculatePhotosynthesisRate } from './biology/PhotosynthesisSim';
import { calculateStrongAcidBasePH } from '../../engines/simulationMath';

describe('SnellsLawSim physics engine', () => {
  it('computes Snell refraction angle from air to crown glass', () => {
    const result = calculateSnellsRefraction(1.0, 1.52, 30);
    expect(result.isValid).toBe(true);
    expect(result.isTotalInternalReflection).toBe(false);
    expect(result.refractedAngleDeg).toBeCloseTo(19.2, 1);
  });

  it('detects total internal reflection above the critical angle', () => {
    const result = calculateSnellsRefraction(1.52, 1.0, 50);
    expect(result.isValid).toBe(true);
    expect(result.criticalAngleDeg).toBeCloseTo(41.14, 1);
    expect(result.isTotalInternalReflection).toBe(true);
    expect(result.refractedAngleDeg).toBeNull();
  });

  it('rejects physically impossible refractive indices below 1.0 or out-of-range angles', () => {
    const badIndex = calculateSnellsRefraction(0.8, 1.5, 30);
    expect(badIndex.isValid).toBe(false);
    expect(badIndex.refractedAngleDeg).toBeNull();
    expect(badIndex.warning).toBeTruthy();

    const badAngle = calculateSnellsRefraction(1.0, 1.5, 95);
    expect(badAngle.isValid).toBe(false);
  });
});

describe('ElectrolysisSim Faraday stoichiometry engine', () => {
  it('produces exact 2:1 H2 to O2 volumetric ratio when voltage is above threshold', () => {
    const result = calculateElectrolysisOutputs(12, 2.0, 300);
    expect(result.isValid).toBe(true);
    expect(result.isActive).toBe(true);
    expect(result.chargeCoulombs).toBe(600);
    expect(result.hydrogenVolumeMl / result.oxygenVolumeMl).toBeCloseTo(2.0, 5);
    expect(result.safetyWarning).toContain('capacity');
  });

  it('evolves zero gas below decomposition voltage threshold', () => {
    const result = calculateElectrolysisOutputs(1.0, 2.0, 300);
    expect(result.isValid).toBe(true);
    expect(result.isActive).toBe(false);
    expect(result.hydrogenVolumeMl).toBe(0);
    expect(result.oxygenVolumeMl).toBe(0);
  });

  it('guards negative voltage, current, or elapsed time inputs', () => {
    const invalid = calculateElectrolysisOutputs(-5, 2.0, 60);
    expect(invalid.isValid).toBe(false);
    expect(invalid.isActive).toBe(false);
    expect(invalid.chargeCoulombs).toBe(0);
    expect(invalid.safetyWarning).toBeTruthy();
  });
});

describe('PhotosynthesisSim limiting factors engine', () => {
  it('follows inverse-square law when doubling lamp distance', () => {
    const near = calculatePhotosynthesisRate(10, 0.5, 25);
    const far = calculatePhotosynthesisRate(20, 0.5, 25);
    expect(near.isValid).toBe(true);
    expect(near.relativeLightIntensity).toBeCloseTo(100, 1);
    expect(far.relativeLightIntensity).toBeCloseTo(25, 1);
    expect(near.bubblesPerMinute).toBeGreaterThan(far.bubblesPerMinute);
  });

  it('identifies CO2 limitation when NaHCO3 is zero at high light intensity', () => {
    const result = calculatePhotosynthesisRate(10, 0, 28);
    expect(result.limitingFactor).toBe('CO₂ Concentration');
  });

  it('flags enzyme denaturation above 42°C and rejects non-positive distance/temperature', () => {
    const hot = calculatePhotosynthesisRate(10, 0.5, 45);
    expect(hot.isValid).toBe(true);
    expect(hot.isDenatured).toBe(true);
    expect(hot.warning).toContain('denaturation');

    const impossible = calculatePhotosynthesisRate(0, 0.5, -5);
    expect(impossible.isValid).toBe(false);
    expect(impossible.bubblesPerMinute).toBe(0);
  });
});

describe('Strong acid-base titration curve equilibrium', () => {
  it('follows continuous pH transition through equivalence point for different analyte molarities', () => {
    expect(calculateStrongAcidBasePH(0, 0.1, 25, 0.1)).toBeCloseTo(1.0, 2);
    expect(calculateStrongAcidBasePH(25, 0.1, 25, 0.1)).toBeCloseTo(7.0, 2);
    expect(calculateStrongAcidBasePH(12.5, 0.05, 25, 0.1)).toBeCloseTo(7.0, 2);
    expect(calculateStrongAcidBasePH(24.99, 0.1, 25, 0.1)).toBeLessThan(7.0);
    expect(calculateStrongAcidBasePH(25.01, 0.1, 25, 0.1)).toBeGreaterThan(7.0);
  });
});

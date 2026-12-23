import { describe, expect, it } from 'vitest';
import { EXPERIMENTS_DATA, INITIAL_OFFLINE_PACKAGES } from './mockData';

describe('experiment catalog integrity', () => {
  it('defines all 9 deterministic curriculum experiments with explicit REB codes, safety, and misconceptions', () => {
    expect(EXPERIMENTS_DATA).toHaveLength(9);

    const codes = new Set<string>();
    for (const experiment of EXPERIMENTS_DATA) {
      expect(experiment.simulationType).toBe('deterministic');
      expect(experiment.reviewStatus).toBe('educator-reviewed');
      expect(experiment.reviewedBy).toBeTruthy();
      expect(experiment.curriculumCode).toMatch(/^REB-(PHY|CHE|BIO)-S[1-6]-U[0-9A-Z]+$/);
      expect(experiment.gradeLevel).toMatch(/Senior [1-6] \(S[1-6]\)/);
      expect(experiment.curriculumRef.length).toBeGreaterThan(10);
      expect(experiment.learningObjectives.length).toBeGreaterThanOrEqual(3);
      expect(experiment.equipmentList.length).toBeGreaterThanOrEqual(4);
      expect(experiment.safetyNotes.length).toBeGreaterThanOrEqual(2);
      expect(experiment.commonMisconceptions.length).toBeGreaterThanOrEqual(2);
      for (const item of experiment.commonMisconceptions) {
        expect(item.misconception.trim().length).toBeGreaterThan(10);
        expect(item.correction.trim().length).toBeGreaterThan(10);
      }
      expect(experiment.instructions.length).toBeGreaterThanOrEqual(3);
      expect(experiment.questions.length).toBeGreaterThanOrEqual(3);
      expect(experiment.xpReward).toBeGreaterThan(0);
      codes.add(experiment.curriculumCode);
    }

    expect(codes.size).toBe(EXPERIMENTS_DATA.length);
  });

  it('matches offline package experiment counts to catalog counts per subject', () => {
    for (const pkg of INITIAL_OFFLINE_PACKAGES) {
      const count = EXPERIMENTS_DATA.filter(exp => exp.subject === pkg.subject).length;
      expect(pkg.experimentsCount).toBe(count);
    }
  });
});

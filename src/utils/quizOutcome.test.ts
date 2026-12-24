/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { earnsXp, getQuizOutcome } from './quizOutcome';

describe('getQuizOutcome', () => {
  it('never presents a failing score as a pass', () => {
    for (const score of [0, 33, 59]) {
      const outcome = getQuizOutcome(score);
      expect(outcome.passed).toBe(false);
      expect(outcome.tierLabel).toBe('Needs Review');
      expect(outcome.heading).not.toMatch(/master|passed$/i);
    }
  });

  it('separates a pass from mastery at the 60% and 80% boundaries', () => {
    expect(getQuizOutcome(60)).toMatchObject({ passed: true, tierLabel: 'Developing' });
    expect(getQuizOutcome(79)).toMatchObject({ passed: true, tierLabel: 'Developing' });
    expect(getQuizOutcome(80)).toMatchObject({ passed: true, tierLabel: 'Mastered' });
  });
});

describe('earnsXp', () => {
  it('pays only the first passing attempt', () => {
    expect(earnsXp(33, [])).toBe(false);
    expect(earnsXp(67, [])).toBe(true);
    expect(earnsXp(100, [{ xpAwarded: false }])).toBe(true);
    expect(earnsXp(100, [{ xpAwarded: false }, { xpAwarded: true }])).toBe(false);
  });

  it('treats records from before the flag existed as already paid', () => {
    expect(earnsXp(100, [{}])).toBe(false);
  });
});

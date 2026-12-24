/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DEVELOPING_THRESHOLD_PCT, MASTERY_THRESHOLD_PCT } from './analyticsEngine';

/** Minimum quiz score that passes a practical. Mirrored by submit_experiment_result() in Postgres. */
export const PASS_SCORE_PCT = DEVELOPING_THRESHOLD_PCT;

export interface QuizOutcome {
  passed: boolean;
  tierLabel: 'Mastered' | 'Developing' | 'Needs Review';
  heading: string;
  guidance: string;
}

/** Turns a quiz percentage into the result a learner should see. */
export function getQuizOutcome(scorePct: number): QuizOutcome {
  if (scorePct >= MASTERY_THRESHOLD_PCT) {
    return {
      passed: true,
      tierLabel: 'Mastered',
      heading: 'Practical mastered!',
      guidance: 'You showed a strong understanding of this practical.'
    };
  }
  if (scorePct >= PASS_SCORE_PCT) {
    return {
      passed: true,
      tierLabel: 'Developing',
      heading: 'Practical passed',
      guidance: 'Review the questions you missed to reach mastery.'
    };
  }
  return {
    passed: false,
    tierLabel: 'Needs Review',
    heading: 'Not passed yet',
    guidance: `Review the explanations, then try again. You need ${PASS_SCORE_PCT}% to pass and earn XP.`
  };
}

/**
 * XP is paid once per experiment, on the first passing attempt.
 * Records without an `xpAwarded` flag predate it, when any first attempt earned XP.
 */
export function earnsXp(
  scorePct: number,
  priorAttempts: ReadonlyArray<{ xpAwarded?: boolean }>
): boolean {
  return getQuizOutcome(scorePct).passed && !priorAttempts.some(attempt => attempt.xpAwarded ?? true);
}

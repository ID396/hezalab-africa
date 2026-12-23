/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { evaluateSafeExpression } from './safeMath';

describe('evaluateSafeExpression', () => {
  it('evaluates arithmetic, exponents, and parentheses with variables', () => {
    expect(evaluateSafeExpression('voltage / resistance', { voltage: 12, resistance: 4 })).toBeCloseTo(3, 5);
    expect(evaluateSafeExpression('(v^2) / (2 * g)', { v: 10, g: 10 })).toBeCloseTo(5, 5);
    expect(evaluateSafeExpression('m * c * (t2 - t1)', { m: 2, c: 4.184, t2: 60, t1: 20 })).toBeCloseTo(334.72, 2);
  });

  it('supports allowed math functions and constants', () => {
    expect(evaluateSafeExpression('sqrt(16) + abs(-3)', {})).toBe(7);
    expect(evaluateSafeExpression('sin(pi / 2)', {})).toBeCloseTo(1, 5);
  });

  it('safely handles division by zero and rejects unsafe or unknown expressions', () => {
    expect(evaluateSafeExpression('10 / x', { x: 0 })).toBe(0);
    expect(evaluateSafeExpression('alert(1)', {})).toBeNull();
    expect(evaluateSafeExpression('process.exit(1)', {})).toBeNull();
    expect(evaluateSafeExpression('unknownVar + 2', {})).toBeNull();
  });
});

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

type Token =
  | { type: 'number'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'paren'; value: '(' | ')' }
  | { type: 'comma' };

const ALLOWED_FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sqrt: x => Math.sqrt(Math.max(0, x)),
  abs: x => Math.abs(x),
  sin: x => Math.sin(x),
  cos: x => Math.cos(x),
  tan: x => Math.tan(x),
  log: x => Math.log10(Math.max(1e-9, x)),
  ln: x => Math.log(Math.max(1e-9, x)),
  exp: x => Math.exp(Math.min(50, x)),
  min: (...args) => Math.min(...args),
  max: (...args) => Math.max(...args),
  pow: (a, b) => Math.pow(a, b),
  round: x => Math.round(x)
};

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  PI: Math.PI,
  e: Math.E
};

function tokenize(expression: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expression.length) {
    const ch = expression[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < expression.length && /[0-9.]/.test(expression[i])) {
        numStr += expression[i++];
      }
      const parsed = Number(numStr);
      if (!Number.isFinite(parsed)) {
        throw new Error(`Invalid number literal: ${numStr}`);
      }
      tokens.push({ type: 'number', value: parsed });
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < expression.length && /[a-zA-Z0-9_]/.test(expression[i])) {
        ident += expression[i++];
      }
      tokens.push({ type: 'ident', value: ident });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }

    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }

    throw new Error(`Unsupported character in expression: ${ch}`);
  }

  return tokens;
}

/**
 * Safely evaluates simple mathematical formulas referencing numeric variables
 * without using eval() or new Function().
 */
export function evaluateSafeExpression(
  expression: string,
  variables: Record<string, number>
): number | null {
  if (!expression || typeof expression !== 'string' || expression.length > 240) {
    return null;
  }

  let tokens: Token[];
  try {
    tokens = tokenize(expression);
  } catch {
    return null;
  }
  if (tokens.length === 0) return null;

  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek() as { value: string }).value === '+' || (peek()?.type === 'op' && (peek() as { value: string }).value === '-')) {
      const op = (consume() as { type: 'op'; value: string }).value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    while (peek()?.type === 'op' && ((peek() as { value: string }).value === '*' || (peek() as { value: string }).value === '/')) {
      const op = (consume() as { type: 'op'; value: string }).value;
      const right = parsePower();
      if (op === '/') {
        left = Math.abs(right) < 1e-12 ? 0 : left / right;
      } else {
        left *= right;
      }
    }
    return left;
  };

  const parsePower = (): number => {
    let base = parseUnary();
    if (peek()?.type === 'op' && (peek() as { value: string }).value === '^') {
      consume();
      const exponent = parsePower();
      base = Math.pow(base, exponent);
    }
    return base;
  };

  const parseUnary = (): number => {
    const t = peek();
    if (t?.type === 'op' && (t.value === '+' || t.value === '-')) {
      consume();
      const v = parseUnary();
      return t.value === '-' ? -v : v;
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const t = consume();
    if (!t) throw new Error('Unexpected end of expression');

    if (t.type === 'number') return t.value;

    if (t.type === 'paren' && t.value === '(') {
      const value = parseExpression();
      const closing = consume();
      if (!closing || closing.type !== 'paren' || closing.value !== ')') {
        throw new Error('Missing closing parenthesis');
      }
      return value;
    }

    if (t.type === 'ident') {
      if (peek()?.type === 'paren' && (peek() as { value: string }).value === '(') {
        const fn = ALLOWED_FUNCTIONS[t.value.toLowerCase()];
        if (!fn) throw new Error(`Unknown function: ${t.value}`);
        consume(); // '('
        const args: number[] = [];
        if (!(peek()?.type === 'paren' && (peek() as { value: string }).value === ')')) {
          args.push(parseExpression());
          while (peek()?.type === 'comma') {
            consume();
            args.push(parseExpression());
          }
        }
        const closing = consume();
        if (!closing || closing.type !== 'paren' || closing.value !== ')') {
          throw new Error('Missing closing parenthesis after function call');
        }
        return fn(...args);
      }

      if (Object.prototype.hasOwnProperty.call(variables, t.value)) {
        return Number(variables[t.value]);
      }
      if (Object.prototype.hasOwnProperty.call(CONSTANTS, t.value)) {
        return CONSTANTS[t.value];
      }
      throw new Error(`Unknown identifier: ${t.value}`);
    }

    throw new Error('Unexpected token');
  };

  try {
    const result = parseExpression();
    if (pos !== tokens.length || !Number.isFinite(result)) {
      return null;
    }
    return result;
  } catch {
    return null;
  }
}

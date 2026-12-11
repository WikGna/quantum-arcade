import { add, abs2, equals, mul, ONE, ZERO, type Complex } from './complex';
import type { Gate } from './gates';

export interface Qubit {
  readonly alpha: Complex;
  readonly beta: Complex;
}

export const zero = (): Qubit => ({ alpha: ONE, beta: ZERO });
export const one = (): Qubit => ({ alpha: ZERO, beta: ONE });

/** Total probability |alpha|^2 + |beta|^2 (1 for a valid state). */
export const norm = (q: Qubit): number => abs2(q.alpha) + abs2(q.beta);

export const applyGate = (q: Qubit, g: Gate): Qubit => ({
  alpha: add(mul(g[0][0], q.alpha), mul(g[0][1], q.beta)),
  beta: add(mul(g[1][0], q.alpha), mul(g[1][1], q.beta)),
});

export const qubitEquals = (a: Qubit, b: Qubit, eps?: number): boolean =>
  equals(a.alpha, b.alpha, eps) && equals(a.beta, b.beta, eps);

/** Measurement probabilities [P(|0>), P(|1>)]. */
export const probabilities = (q: Qubit): readonly [number, number] => [abs2(q.alpha), abs2(q.beta)];

/** True when the state is (numerically) |0> or |1>, i.e. not in superposition. */
export const isBasis = (q: Qubit, eps = 1e-9): boolean => {
  const [p0, p1] = probabilities(q);
  return p0 <= eps || p1 <= eps;
};

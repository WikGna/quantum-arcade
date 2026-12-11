import { abs2, add } from './complex';
import { H } from './gates';
import { applyGate, norm, one, probabilities, zero, type Qubit } from './qubit';
import type { Rng } from './rng';

export interface Measurement {
  readonly outcome: 0 | 1;
  /** Post-measurement state: |0> or |1>. */
  readonly qubit: Qubit;
}

/** Projective measurement in the computational basis; P(outcome i) = |amp_i|^2. */
export const measureZ = (q: Qubit, rng: Rng): Measurement => {
  const p0 = probabilities(q)[0] / norm(q);
  const outcome = rng.next() < p0 ? 0 : 1;
  return { outcome, qubit: outcome === 0 ? zero() : one() };
};

export interface XMeasurement {
  readonly outcome: '+' | '-';
  /** Post-measurement state: |+> or |->. */
  readonly qubit: Qubit;
}

/** Projective measurement in the X basis; P(+) = |alpha + beta|^2 / 2 (normalised). */
export const measureX = (q: Qubit, rng: Rng): XMeasurement => {
  const sum = add(q.alpha, q.beta);
  const pPlus = abs2(sum) / 2 / norm(q);
  const plus = rng.next() < pPlus;
  return plus
    ? { outcome: '+', qubit: applyGate(zero(), H) }
    : { outcome: '-', qubit: applyGate(one(), H) };
};

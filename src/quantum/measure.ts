import { norm, one, probabilities, zero, type Qubit } from './qubit';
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

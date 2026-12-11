import { complex, type Complex } from '../quantum/complex';
import type { Qubit } from '../quantum/qubit';
import { en } from '../i18n/en';

export const PHASE_COLORS = { plus: '#00E5FF', minus: '#FF2BD6' } as const;

/** Sign of an amplitude's real part (v1 amplitudes are real); ~0 counts as plus. */
export const amplitudeSign = (a: Complex): 1 | -1 => (a.re < -1e-9 ? -1 : 1);

export const phaseColor = (a: Complex): string =>
  amplitudeSign(a) < 0 ? PHASE_COLORS.minus : PHASE_COLORS.plus;

/** Colorblind-safe marker drawn on the ghost. */
export const phaseSymbol = (a: Complex): string =>
  amplitudeSign(a) < 0 ? en.phase.minus : en.phase.plus;

/**
 * Display-only global-phase normalisation: global phase is unobservable, so multiply both
 * amplitudes by the sign of the first non-zero amplitude. alpha is shown non-negative and the
 * relative phase is kept. Never feed the result back into game state.
 */
export const displayAmplitudes = (q: Qubit): readonly [Complex, Complex] => {
  const eps = 1e-9;
  const lead = Math.abs(q.alpha.re) > eps ? q.alpha.re : Math.abs(q.beta.re) > eps ? q.beta.re : 1;
  const k = lead < 0 ? -1 : 1;
  return [complex(q.alpha.re * k + 0, 0), complex(q.beta.re * k + 0, 0)];
};

import type { Complex } from '../quantum/complex';
import { en } from '../i18n/en';

export const PHASE_COLORS = { plus: '#00E5FF', minus: '#FF2BD6' } as const;

/** Sign of an amplitude's real part (v1 amplitudes are real); ~0 counts as plus. */
export const amplitudeSign = (a: Complex): 1 | -1 => (a.re < -1e-9 ? -1 : 1);

export const phaseColor = (a: Complex): string =>
  amplitudeSign(a) < 0 ? PHASE_COLORS.minus : PHASE_COLORS.plus;

/** Colorblind-safe marker drawn on the ghost. */
export const phaseSymbol = (a: Complex): string =>
  amplitudeSign(a) < 0 ? en.phase.minus : en.phase.plus;

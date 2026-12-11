export interface Complex {
  readonly re: number;
  readonly im: number;
}

export const complex = (re: number, im = 0): Complex => ({ re, im });

export const ZERO: Complex = complex(0);
export const ONE: Complex = complex(1);

export const add = (a: Complex, b: Complex): Complex => complex(a.re + b.re, a.im + b.im);

export const mul = (a: Complex, b: Complex): Complex =>
  complex(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);

export const scale = (a: Complex, k: number): Complex => complex(a.re * k, a.im * k);

export const conj = (a: Complex): Complex => complex(a.re, -a.im);

/** Squared magnitude |a|^2. */
export const abs2 = (a: Complex): number => a.re * a.re + a.im * a.im;

export const EPSILON = 1e-9;

export const equals = (a: Complex, b: Complex, eps = EPSILON): boolean =>
  Math.abs(a.re - b.re) <= eps && Math.abs(a.im - b.im) <= eps;

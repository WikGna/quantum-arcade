import { complex, ONE, ZERO, type Complex } from './complex';

export type Gate = readonly [readonly [Complex, Complex], readonly [Complex, Complex]];

export const I: Gate = [
  [ONE, ZERO],
  [ZERO, ONE],
];

export const X: Gate = [
  [ZERO, ONE],
  [ONE, ZERO],
];

export const gateEquals = (a: Gate, b: Gate, eps = 1e-9): boolean =>
  a.every((row, i) =>
    row.every((c, j) => {
      const o = b[i]?.[j];
      return o !== undefined && Math.abs(c.re - o.re) <= eps && Math.abs(c.im - o.im) <= eps;
    }),
  );

export const matMul = (a: Gate, b: Gate): Gate => {
  const cell = (i: 0 | 1, j: 0 | 1): Complex => {
    const x = a[i][0];
    const y = b[0][j];
    const p = a[i][1];
    const q = b[1][j];
    return complex(
      x.re * y.re - x.im * y.im + p.re * q.re - p.im * q.im,
      x.re * y.im + x.im * y.re + p.re * q.im + p.im * q.re,
    );
  };
  return [
    [cell(0, 0), cell(0, 1)],
    [cell(1, 0), cell(1, 1)],
  ];
};

const S = Math.SQRT1_2;

/** Phase flip: |0> -> |0>, |1> -> -|1>. */
export const Z: Gate = [
  [ONE, ZERO],
  [ZERO, complex(-1, 0)],
];

/** Hadamard: |0> -> |+>, |1> -> |->. */
export const H: Gate = [
  [complex(S, 0), complex(S, 0)],
  [complex(S, 0), complex(-S, 0)],
];

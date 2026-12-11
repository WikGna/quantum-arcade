import { describe, expect, it } from 'vitest';
import { abs2, add, complex, conj, equals, mul, scale } from './complex';

describe('Complex', () => {
  it('adds', () => {
    expect(add(complex(1, 2), complex(3, -5))).toEqual(complex(4, -3));
  });
  it('multiplies (i * i = -1)', () => {
    expect(mul(complex(0, 1), complex(0, 1))).toEqual(complex(-1, 0));
    expect(mul(complex(1, 2), complex(3, 4))).toEqual(complex(-5, 10));
  });
  it('scales, conjugates, abs2', () => {
    expect(scale(complex(1, -2), 3)).toEqual(complex(3, -6));
    expect(conj(complex(1, 2))).toEqual(complex(1, -2));
    expect(abs2(complex(3, 4))).toBe(25);
  });
  it('equals with tolerance', () => {
    expect(equals(complex(1, 0), complex(1 + 1e-12, 0))).toBe(true);
    expect(equals(complex(1, 0), complex(1.1, 0))).toBe(false);
  });
});

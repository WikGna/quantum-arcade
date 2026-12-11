import { describe, expect, it } from 'vitest';
import { format } from './format';

const sources = import.meta.glob(
  ['../render/**/*.ts', '../app/**/*.ts', '../main.ts', '!../**/*.test.ts'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

describe('i18n', () => {
  it('fills placeholders', () => {
    expect(format('{p}% → {x}', { p: 27, x: 'HIT' })).toBe('27% → HIT');
    expect(format('{missing}', {})).toBe('{missing}');
  });
  it('has no hard-coded UI text in render/, app/ and main.ts', () => {
    // Quoted strings that start with a capital letter followed by lowercase/space text.
    const re = /(['"`])[A-Z][A-Za-z]*(?: [A-Za-z]+)*\1/g;
    const offenders: string[] = [];
    expect(Object.keys(sources).length).toBeGreaterThan(5);
    for (const [f, src] of Object.entries(sources)) {
      for (const m of src.matchAll(re)) offenders.push(`${f}: ${m[0]}`);
    }
    expect(offenders).toEqual([]);
  });
});

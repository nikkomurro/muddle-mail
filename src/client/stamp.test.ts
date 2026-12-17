import { describe, expect, it } from 'vitest';
import { INKS, VALUE, initial, newAv, stamp } from './stamp.ts';

describe('the letter on a stamp', () => {
  it('is the first letter of the name, in capitals', () => {
    expect(initial('ana')).toBe('A');
    expect(initial('  émile')).toBe('É');
  });
  it('is a question mark for no name', () => {
    for (const n of ['', '   ', null, undefined]) expect(initial(n)).toBe('?');
  });
  it('keeps an emoji whole', () => {
    expect(initial('🐋 whale')).toBe('🐋');
  });
});

describe('a stamp', () => {
  it('never lets a name become markup', () => {
    const cases: [string, string][] = [
      ['<script>alert(1)</script>', '&lt;'],
      ['"onload=x', '&quot;'],
      ["'x", '&#39;'],
      ['&lt;', '&amp;'],
    ];
    for (const [name, letter] of cases) {
      const h = stamp({ name });
      expect(h).toContain(`>${letter}</text>`);
      expect(h).not.toContain('<script');
    }
  });
  it('uses the ink and value it is given, wrapping numbers that are out of range', () => {
    const h = stamp({ name: 'Bo', av: { c: 11, e: -1 } });
    expect(h).toContain(`fill="${INKS[3]}"`);
    expect(h).toContain(`>${VALUE[4]}</text>`);
  });
  it('copes with no player at all', () => {
    expect(stamp(null)).toContain('>?</text>');
  });
  it('sets its width only when asked', () => {
    expect(stamp({ name: 'Cy' }, 40)).toContain('style="--w:40px"');
    expect(stamp({ name: 'Cy' })).not.toContain('--w');
  });
});

describe('a new stamp', () => {
  it('picks every setting within range', () => {
    for (let i = 0; i < 200; i++) {
      const a = newAv();
      expect(a.c).toBeGreaterThanOrEqual(0);
      expect(a.c).toBeLessThan(INKS.length);
      expect(a.e).toBeGreaterThanOrEqual(0);
      expect(a.e).toBeLessThan(VALUE.length);
    }
  });
});

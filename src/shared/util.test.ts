import { describe, expect, it } from 'vitest';
import { clamp, hash, ix, pick, shuffle, uid } from './util.ts';

describe('helpers', () => {
  it('shuffles a copy and keeps every item', () => {
    const a = [1, 2, 3, 4, 5, 6, 7, 8];
    const b = shuffle(a);
    expect(a).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...b].sort((x, y) => x - y)).toEqual(a);
  });
  it('makes ids of ten easy-to-read characters', () => {
    for (let i = 0; i < 50; i++) expect(uid()).toMatch(/^[a-hj-km-np-z2-9]{10}$/);
  });
  it('hashes text to the same number every time', () => {
    expect(hash('')).toBe(7);
    expect(hash('a')).toBe(7 * 31 + 97);
    expect(hash('envelope-3')).toBe(hash('envelope-3'));
    expect(hash('envelope-3')).not.toBe(hash('envelope-4'));
  });
  it('reads any value as a stamp setting in range', () => {
    expect(ix(3, 8)).toBe(3);
    expect(ix(9, 8)).toBe(1);
    expect(ix(-1, 8)).toBe(7);
    expect(ix(undefined, 8)).toBe(0);
    expect(ix('5', 8)).toBe(5);
    expect(ix('nonsense', 5)).toBe(0);
  });
  it('clamps and picks', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-5, 0, 3)).toBe(0);
    expect(['only']).toContain(pick(['only']));
  });
});

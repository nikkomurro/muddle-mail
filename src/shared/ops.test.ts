import { describe, expect, it } from 'vitest';
import { opsJson, parseOps } from './ops.ts';

describe('reading a saved drawing', () => {
  it('reads the JSON string that is stored', () => {
    const saved = '[{"k":"p","c":"#241a3d","w":9,"a":1,"d":[10,20,3,4]},{"k":"x"}]';
    expect(parseOps(saved)).toEqual([
      { k: 'p', c: '#241a3d', w: 9, a: 1, d: [10, 20, 3, 4] },
      { k: 'x', d: [] },
    ]);
  });
  it('reads a list as well as a string', () => {
    expect(parseOps([{ k: 'f', c: '#fff', d: [1, 2] }])).toEqual([{ k: 'f', c: '#fff', d: [1, 2] }]);
  });
  it('turns points into numbers', () => {
    expect(parseOps([{ k: 'l', d: ['1', '2', 3, '4.5'] }])[0].d).toEqual([1, 2, 3, 4.5]);
  });
  it('gives an empty drawing for nothing or for nonsense', () => {
    for (const bad of [undefined, null, '', 'not json', '{"k":"p"}', 42, '"text"']) expect(parseOps(bad)).toEqual([]);
  });
  it('drops entries that are not operations', () => {
    expect(parseOps([null, 3, 'p', { k: 'x' }])).toEqual([{ k: 'x', d: [] }]);
  });
  it('keeps fields it does not know, so newer drawings survive a trip through older code', () => {
    expect(parseOps([{ k: 'p', d: [1, 1], z: 'later' }])).toEqual([{ k: 'p', d: [1, 1], z: 'later' }]);
  });
});

describe('saving a drawing', () => {
  it('leaves out decoded pictures, which only exist on the device', () => {
    expect(opsJson([{ k: 'i', src: 'data:image/png;base64,AA', im: { big: true }, d: [] }])).toBe(
      '[{"k":"i","src":"data:image/png;base64,AA","d":[]}]',
    );
  });
  it('round-trips through parseOps', () => {
    const ops = [
      { k: 'p', c: '', w: 34, a: 1, d: [5, 5, 1, -1, 2, 0] },
      { k: 'O', c: '#f5b800', w: 9, a: 0.5, d: [1, 2, 30, 40] },
    ];
    expect(parseOps(opsJson(ops))).toEqual(ops);
  });
});

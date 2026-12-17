import { describe, expect, it } from 'vitest';
import { H, W, flood, packOps, type PaintOp } from './engine.ts';

/** A transparent sheet of paper, with just enough of a canvas for flood to work on. */
function paper() {
  const data = new Uint8ClampedArray(W * H * 4);
  const g = {
    getImageData: () => ({ data }) as ImageData,
    putImageData: () => {},
  } as Pick<CanvasRenderingContext2D, 'getImageData' | 'putImageData'>;
  const set = (x: number, y: number, rgba: number[]) => data.set(rgba, (y * W + x) * 4);
  const get = (x: number, y: number) => [...data.slice((y * W + x) * 4, (y * W + x) * 4 + 4)];
  /** An outline of a box in opaque black, one pixel wide. */
  const box = (x0: number, y0: number, x1: number, y1: number) => {
    for (let x = x0; x <= x1; x++) set(x, y0, [0, 0, 0, 255]), set(x, y1, [0, 0, 0, 255]);
    for (let y = y0; y <= y1; y++) set(x0, y, [0, 0, 0, 255]), set(x1, y, [0, 0, 0, 255]);
  };
  return { g, set, get, box };
}

const RED = [255, 0, 0, 255],
  CLEAR = [0, 0, 0, 0],
  BLACK = [0, 0, 0, 255];

describe('filling an area', () => {
  it('fills inside a closed outline and nothing outside it', () => {
    const p = paper();
    p.box(100, 100, 200, 200);
    flood(p.g, 150, 150, '#ff0000');
    expect(p.get(150, 150)).toEqual(RED);
    expect(p.get(101, 101)).toEqual(RED);
    expect(p.get(199, 199)).toEqual(RED);
    expect(p.get(100, 150)).toEqual(BLACK);
    expect(p.get(50, 50)).toEqual(CLEAR);
    expect(p.get(201, 150)).toEqual(CLEAR);
  });
  it('fills the whole sheet when nothing is in the way', () => {
    const p = paper();
    flood(p.g, 480, 300, '#2f86ff');
    for (const [x, y] of [
      [0, 0],
      [W - 1, 0],
      [0, H - 1],
      [W - 1, H - 1],
    ])
      expect(p.get(x, y)).toEqual([0x2f, 0x86, 0xff, 255]);
  });
  it('treats a point off the paper as its nearest edge, and rounds it', () => {
    const p = paper();
    p.box(0, 0, 10, 10);
    flood(p.g, -40, 99999.4, '#ff0000');
    expect(p.get(0, H - 1)).toEqual(RED);
    expect(p.get(5, 5)).toEqual(CLEAR);
  });
  it('blends into the soft edge of a line instead of leaving a light halo', () => {
    const p = paper();
    p.box(100, 100, 200, 200);
    p.set(101, 150, [0, 0, 0, 128]);
    flood(p.g, 150, 150, '#ff0000');
    const [r, g, b, a] = p.get(101, 150);
    expect(a).toBe(255);
    expect(g).toBe(0);
    expect(b).toBe(0);
    expect(r).toBeGreaterThan(100);
    expect(r).toBeLessThan(160);
  });
  it('fills colours close to the one clicked, so shading from the pen does not leave gaps', () => {
    const p = paper();
    p.box(100, 100, 200, 200);
    p.set(150, 160, [250, 250, 240, 255]);
    flood(p.g, 150, 150, '#ff0000');
    expect(p.get(150, 160)).toEqual(RED);
  });
});

describe('packing a drawing to send', () => {
  it('sends a small drawing as its operations, without decoded pictures', () => {
    const ops: PaintOp[] = [
      { k: 'p', c: '#241a3d', w: 9, a: 1, d: [10, 20, 3, 4] },
      { k: 'x' },
      { k: 'i', src: 'data:image/jpeg;base64,AA', d: [], im: {} as HTMLImageElement },
    ];
    expect(JSON.parse(packOps(ops))).toEqual([
      { k: 'p', c: '#241a3d', w: 9, a: 1, d: [10, 20, 3, 4] },
      { k: 'x' },
      { k: 'i', src: 'data:image/jpeg;base64,AA', d: [] },
    ]);
  });
});

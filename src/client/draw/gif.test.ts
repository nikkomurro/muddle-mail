import { describe, expect, it } from 'vitest';
import { gif } from './gif.ts';

/** Reads a GIF back: screen size, colours, loop setting, and each frame's delay and colour numbers. */
function decode(bytes: Uint8Array) {
  let p = 0;
  const u8 = () => bytes[p++];
  const u16 = () => bytes[p++] | (bytes[p++] << 8);
  const blocks = () => {
    const out: number[] = [];
    for (let n = u8(); n; n = u8()) for (let i = 0; i < n; i++) out.push(u8());
    return out;
  };
  const head = String.fromCharCode(...bytes.slice(0, 6));
  p = 6;
  const w = u16(),
    h = u16(),
    packed = u8();
  p += 2;
  const pal: number[][] = [];
  for (let i = 0; i < 2 << (packed & 7); i++) pal.push([u8(), u8(), u8()]);
  const frames: { delay: number; x: number; y: number; w: number; h: number; px: number[] }[] = [];
  let loop = -1,
    delay = -1;
  for (;;) {
    const b = u8();
    if (b === 0x3b) break;
    if (b === 0x21) {
      const label = u8(),
        data = blocks();
      if (label === 0xff && String.fromCharCode(...data.slice(0, 11)) === 'NETSCAPE2.0') loop = data[12] | (data[13] << 8);
      if (label === 0xf9) delay = data[1] | (data[2] << 8);
    } else if (b === 0x2c) {
      const x = u16(),
        y = u16(),
        fw = u16(),
        fh = u16();
      u8();
      const min = u8();
      frames.push({ delay, x, y, w: fw, h: fh, px: lzw(blocks(), min) });
    } else throw new Error('Unexpected block ' + b + ' at ' + (p - 1));
  }
  return { head, w, h, pal, loop, frames, rest: bytes.length - p };
}

/** The usual GIF decompression, written separately from the encoder so they check each other. */
function lzw(data: number[], min: number) {
  const clear = 1 << min,
    end = clear + 1,
    out: number[] = [];
  let dict: number[][] = [],
    size = 0,
    prev: number[] | null = null,
    bits = 0,
    nb = 0,
    i = 0;
  const reset = () => {
    dict = Array.from({ length: clear + 2 }, (_, k) => [k]);
    size = min + 1;
    prev = null;
  };
  reset();
  for (;;) {
    while (nb < size && i < data.length) {
      bits |= data[i++] << nb;
      nb += 8;
    }
    if (nb < size) throw new Error('Ran out of data before the end code');
    const code = bits & ((1 << size) - 1);
    bits >>>= size;
    nb -= size;
    if (code === clear) {
      reset();
      continue;
    }
    if (code === end) return out;
    let entry: number[];
    if (code < dict.length) entry = dict[code];
    else if (code === dict.length && prev) entry = [...prev, prev[0]];
    else throw new Error('Code ' + code + ' is not in the table');
    out.push(...entry);
    if (prev && dict.length < 4096) {
      dict.push([...prev, entry[0]]);
      if (dict.length === 1 << size && size < 12) size++;
    }
    prev = entry;
  }
}

/** A frame of w by h pixels, each a colour picked by f(x, y). */
const frame = (w: number, h: number, f: (x: number, y: number) => number[]) => {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set([...f(x, y), 255], (y * w + x) * 4);
  return d;
};
/** The colour of each pixel of a decoded frame. */
const colours = (g: ReturnType<typeof decode>, i: number) => g.frames[i].px.map((n) => g.pal[n].join());
const expected = (d: Uint8ClampedArray) =>
  Array.from({ length: d.length / 4 }, (_, i) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]].join());

// Colours far enough apart that each keeps its own place in the palette.
const SOME = [
  [255, 255, 255],
  [36, 26, 61],
  [229, 52, 43],
  [245, 184, 0],
  [47, 134, 255],
  [15, 122, 61],
];

describe('saving a flipbook as a GIF', () => {
  it('writes a looping GIF of the right size, with one frame and delay for each page', () => {
    const fr = [0, 1, 2].map((k) => frame(40, 25, (x, y) => SOME[(x + y + k) % SOME.length]));
    const g = decode(gif(fr, 40, 25, 25));
    expect(g.head).toBe('GIF89a');
    expect([g.w, g.h]).toEqual([40, 25]);
    expect(g.pal).toHaveLength(256);
    expect(g.loop).toBe(0);
    expect(g.frames.map((f) => [f.x, f.y, f.w, f.h, f.delay])).toEqual(Array(3).fill([0, 0, 40, 25, 25]));
    expect(g.rest).toBe(0);
  });
  it('keeps every pixel exactly when there are few colours', () => {
    const fr = [0, 1].map((k) => frame(40, 25, (x, y) => SOME[(x * 3 + y * 7 + k) % SOME.length]));
    const g = decode(gif(fr, 40, 25, 25));
    fr.forEach((d, i) => expect(colours(g, i)).toEqual(expected(d)));
  });
  it('survives a frame big and busy enough to fill the compression table many times', () => {
    // 256 colours at random: the table of 4096 codes fills and starts again over and over.
    let seed = 1;
    const next = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 16;
    const pick = Array.from({ length: 256 }, (_, i) => [(i & 15) * 17, (i >> 4) * 17, ((i * 7) & 15) * 17]);
    const d = frame(640, 400, () => pick[next() & 255]);
    const g = decode(gif([d], 640, 400, 25));
    expect(g.frames[0].px).toHaveLength(640 * 400);
    expect(colours(g, 0)).toEqual(expected(d));
  });
  it('keeps the commonest colours exactly when there are more than 256', () => {
    // Half the pixels are one red, the rest a smooth spread of 4096 colours.
    const d = frame(128, 64, (x, y) => (x < 64 ? [229, 52, 43] : [(x - 64) * 4, y * 4, ((x + y) * 2) & 255]));
    const g = decode(gif([d], 128, 64, 25));
    const c = colours(g, 0);
    expect(c[0]).toBe('229,52,43');
    expect(c[64 * 128 - 65]).toBe('229,52,43');
    expect(g.frames[0].px.every((n) => n >= 0 && n < 256)).toBe(true);
  });
});

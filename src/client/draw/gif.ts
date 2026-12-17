// Makes an animated GIF from frames of RGBA pixels, for saving a flipbook. It loops forever.
// Colours are grouped into at most 256, the commonest first, and the pixels are LZW-compressed as the format requires.

/** frames: RGBA pixel data, all w by h. delay: hundredths of a second per frame. */
export function gif(fr: readonly Uint8ClampedArray[], w: number, h: number, delay: number) {
  // Colours that differ only in their lowest 4 bits share a key.
  const m = new Map<number, [count: number, r: number, g: number, b: number]>(),
    key = (d: Uint8ClampedArray, i: number) => ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
  for (const d of fr)
    for (let i = 0; i < d.length; i += 4) {
      const k = key(d, i),
        e = m.get(k);
      if (e) {
        e[0]++;
        e[1] += d[i];
        e[2] += d[i + 1];
        e[3] += d[i + 2];
      } else m.set(k, [1, d[i], d[i + 1], d[i + 2]]);
    }
  const pal = [...m.values()]
      .sort((a, b) => b[0] - a[0])
      .slice(0, 256)
      .map((e) => [(e[1] / e[0]) | 0, (e[2] / e[0]) | 0, (e[3] / e[0]) | 0]),
    near = new Map<number, number>();
  for (const [k, e] of m) {
    let b = 0,
      bd = 1e9;
    const c = [e[1] / e[0], e[2] / e[0], e[3] / e[0]];
    pal.forEach((p, i) => {
      const q = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
      if (q < bd) {
        bd = q;
        b = i;
      }
    });
    near.set(k, b);
  }
  while (pal.length < 256) pal.push([0, 0, 0]);
  const o = [...'GIF89a'].map((c) => c.charCodeAt(0)),
    u16 = (n: number) => o.push(n & 255, n >> 8);
  u16(w);
  u16(h);
  o.push(0xf7, 0, 0);
  pal.forEach((p) => o.push(...p));
  o.push(0x21, 0xff, 11, ...[...'NETSCAPE2.0'].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0);
  for (const d of fr) {
    o.push(0x21, 0xf9, 4, 0);
    u16(delay);
    o.push(0, 0, 0x2c);
    u16(0);
    u16(0);
    u16(w);
    u16(h);
    o.push(0, 8);
    const out: number[] = [];
    let bits = 0,
      nb = 0,
      size = 9,
      next = 258,
      dict = new Map<number, number>();
    const emit = (c: number) => {
      bits |= c << nb;
      nb += size;
      while (nb >= 8) {
        out.push(bits & 255);
        bits >>= 8;
        nb -= 8;
      }
    };
    emit(256);
    let p = near.get(key(d, 0))!;
    for (let i = 4; i < d.length; i += 4) {
      const q = near.get(key(d, i))!,
        k = (p << 8) | q,
        c = dict.get(k);
      if (c !== undefined) {
        p = c;
        continue;
      }
      emit(p);
      if (next < 4096) {
        dict.set(k, next);
        if (next === 1 << size) size++;
        next++;
      } else {
        emit(256);
        dict = new Map();
        size = 9;
        next = 258;
      }
      p = q;
    }
    emit(p);
    emit(257);
    if (nb) out.push(bits & 255);
    for (let i = 0; i < out.length; i += 255) {
      const s = out.slice(i, i + 255);
      o.push(s.length);
      for (const x of s) o.push(x);
    }
    o.push(0);
  }
  o.push(0x3b);
  return new Uint8Array(o);
}

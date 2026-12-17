// The drawing engine: paints saved operations onto a canvas, fills areas, replays a drawing stroke by stroke,
// and packs a drawing small enough to send. The format is described in src/shared/ops.ts and HANDOFF.md.
import { MAX_DRAWING_CHARS } from '../../shared/limits.ts';
import { opsJson, parseOps } from '../../shared/ops.ts';
import type { Op } from '../../shared/types.ts';
import { clamp } from '../../shared/util.ts';

/** An operation as held on this device. A flattened picture (kind i) also carries its decoded image. */
export type PaintOp = Op & { im?: HTMLImageElement };

/** The paper is always 960 by 600, whatever its size on screen. */
export const W = 960,
  H = 600,
  COL = [
    '#241a3d',
    '#7d7592',
    '#ffffff',
    '#8a1c1c',
    '#e5342b',
    '#ff8a1f',
    '#7a4a22',
    '#c98a4b',
    '#ffd9b0',
    '#f5b800',
    '#ffe55c',
    '#0f7a3d',
    '#4cc552',
    '#b8f07a',
    '#1b3fa0',
    '#2f86ff',
    '#8fd8ff',
    '#6a2bb8',
    '#c07bff',
    '#e0409a',
    '#ffb0d0',
  ],
  SIZES = [4, 9, 18, 34, 60];

/** Players who asked for less motion see drawings appear at once instead of being replayed. */
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion:reduce)').matches;

/** A canvas, by default the size of the paper. */
export const mk = (w = W, h = H) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
const rgb = (c: unknown) => {
  const n = parseInt(String(c).slice(1), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Fills the area around a point with a colour, softening the edge where it meets anti-aliased lines. */
export function flood(
  g: Pick<CanvasRenderingContext2D, 'getImageData' | 'putImageData'>,
  x: number,
  y: number,
  c: string | undefined,
) {
  x = clamp(Math.round(x), 0, W - 1);
  y = clamp(Math.round(y), 0, H - 1);
  const im = g.getImageData(0, 0, W, H),
    d = im.data,
    seen = new Uint8Array(W * H),
    [r, gg, b] = rgb(c);
  const on = (i: number) => {
    const a = d[i + 3] / 255;
    return [255 + (d[i] - 255) * a, 255 + (d[i + 1] - 255) * a, 255 + (d[i + 2] - 255) * a];
  };
  const t = on((y * W + x) * 4),
    ok = (p: number) => {
      const q = on(p * 4);
      return Math.abs(q[0] - t[0]) + Math.abs(q[1] - t[1]) + Math.abs(q[2] - t[2]) < 90;
    };
  const st = [y * W + x],
    edge: number[] = [];
  seen[st[0]] = 1;
  while (st.length) {
    const p = st.pop()!,
      px = p % W,
      i = p * 4;
    d[i] = r;
    d[i + 1] = gg;
    d[i + 2] = b;
    d[i + 3] = 255;
    for (const q of [px ? p - 1 : -1, px < W - 1 ? p + 1 : -1, p - W, p + W]) {
      if (q < 0 || q >= W * H || seen[q]) continue;
      seen[q] = 1;
      ok(q) ? st.push(q) : edge.push(q);
    }
  }
  for (const p of edge) {
    const i = p * 4,
      a = d[i + 3] / 255;
    if (a < 1) {
      d[i] = d[i] * a + r * (1 - a);
      d[i + 1] = d[i + 1] * a + gg * (1 - a);
      d[i + 2] = d[i + 2] * a + b * (1 - a);
      d[i + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
}

/** Paints one operation. For a pen stroke, part (0 to 1) paints only the start, for replays. */
export function paint(g: CanvasRenderingContext2D, o: PaintOp, part = 1) {
  const d = o.d || [];
  g.save();
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = o.w || 4;
  g.globalAlpha = o.a || 1;
  g.strokeStyle = g.fillStyle = o.c || '#000';
  if (o.k === 'p') {
    if (!o.c) {
      g.globalCompositeOperation = 'destination-out';
      g.strokeStyle = g.fillStyle = '#000';
    }
    const n = Math.max(1, Math.ceil((d.length / 2) * part));
    let x = d[0],
      y = d[1];
    g.beginPath();
    g.moveTo(x, y);
    if (n === 1 || d.length < 4) {
      g.arc(x, y, g.lineWidth / 2, 0, 7);
      g.fill();
    } else {
      for (let i = 1; i < n; i++) {
        const nx = x + d[i * 2],
          ny = y + d[i * 2 + 1];
        g.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
        x = nx;
        y = ny;
      }
      g.lineTo(x, y);
      g.stroke();
    }
  } else if (o.k === 'f') flood(g, d[0], d[1], o.c);
  else if (o.k === 'x') g.clearRect(0, 0, W, H);
  else if (o.k === 'i') {
    if (o.im) g.drawImage(o.im, 0, 0, W, H);
  } else {
    const [a, b, c, e] = d;
    g.beginPath();
    if (o.k === 'l') {
      g.moveTo(a, b);
      g.lineTo(c, e);
    } else if (o.k === 'r' || o.k === 'R') g.rect(Math.min(a, c), Math.min(b, e), Math.abs(c - a), Math.abs(e - b));
    else g.ellipse((a + c) / 2, (b + e) / 2, Math.abs(c - a) / 2, Math.abs(e - b) / 2, 0, 0, 7);
    o.k === 'R' || o.k === 'O' ? g.fill() : g.stroke();
  }
  g.restore();
}

/** Clears the canvas and paints a whole drawing. */
export const paintAll = (g: CanvasRenderingContext2D, ops: PaintOp[]) => {
  g.clearRect(0, 0, W, H);
  ops.forEach((o) => paint(g, o));
};

/** Reads a saved drawing and decodes any flattened pictures in it, ready to paint. */
export async function readOps(s: unknown): Promise<PaintOp[]> {
  const a: PaintOp[] = parseOps(s);
  for (const o of a)
    if (o.k === 'i' && /^data:image\//.test(o.src as string)) {
      const im = new Image();
      im.src = o.src!;
      try {
        await im.decode();
        o.im = im;
      } catch {}
    }
  return a;
}

/** A drawing ready to send. If it is too big, it is flattened into one JPEG picture. */
export const packOps = (ops: PaintOp[]) => {
  const s = opsJson(ops);
  if (s.length < MAX_DRAWING_CHARS) return s;
  const c = mk(),
    g = c.getContext('2d')!,
    t = mk();
  paintAll(t.getContext('2d')!, ops);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, H);
  g.drawImage(t, 0, 0);
  let q = 0.85,
    u;
  do {
    u = c.toDataURL('image/jpeg', q);
    q -= 0.15;
  } while (u.length > MAX_DRAWING_CHARS && q > 0.2);
  return JSON.stringify([{ k: 'i', src: u }]);
};

/** Draws a drawing stroke by stroke on a canvas. Resolves when it has finished. */
export function replay(cv: HTMLCanvasElement, ops: PaintOp[]) {
  const g = cv.getContext('2d', { willReadFrequently: true })!,
    len = (o: PaintOp) => (o.k === 'p' ? Math.max(4, o.d!.length / 2) : 10),
    tot = ops.reduce((s, o) => s + len(o), 0);
  if (calm || !tot) {
    paintAll(g, ops);
    return Promise.resolve();
  }
  return new Promise<void>((res) => {
    const buf = mk(),
      b = buf.getContext('2d', { willReadFrequently: true })!,
      ms = clamp(tot * 5, 900, 4200),
      t0 = performance.now();
    let i = 0,
      done = 0;
    const f = (t: number) => {
      if (!cv.isConnected) return res();
      const at = tot * clamp((t - t0) / ms, 0, 1);
      while (i < ops.length && done + len(ops[i]) <= at + 0.001) {
        paint(b, ops[i]);
        done += len(ops[i]);
        i++;
      }
      g.clearRect(0, 0, W, H);
      g.drawImage(buf, 0, 0);
      if (i < ops.length) {
        if (ops[i].k === 'p') paint(g, ops[i], (at - done) / len(ops[i]));
        requestAnimationFrame(f);
      } else res();
    };
    requestAnimationFrame(f);
  });
}

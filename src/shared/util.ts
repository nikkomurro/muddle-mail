// Small helpers with no knowledge of the page or the server.

/** A whole number from 0 to n - 1. */
export const rnd = (n: number) => Math.floor(Math.random() * n);
export const pick = <T>(a: readonly T[]): T => a[rnd(a.length)];
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** A ten-character id without look-alike characters (no i, l, o, 0 or 1). */
export const uid = () => Array.from({ length: 10 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[rnd(31)]).join('');

/** A shuffled copy. The original is left alone. */
export const shuffle = <T>(a: readonly T[]): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/** The same number for the same text on every device. */
export const hash = (s: string) => {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
};

/** Any value as a whole number from 0 to n - 1, wrapping round. Used to read stamp settings safely. */
export const ix = (v: unknown, n: number) => (((Number(v) | 0) % n) + n) % n;

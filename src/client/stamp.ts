// Stamps: one per player, in their own ink, with their initial and a value in the corner.
import type { Av, Who } from '../shared/types.ts';
import { ix, rnd } from '../shared/util.ts';
import { esc } from './html.ts';

// A player's av holds five small numbers. They are all kept, for saved data and older clients,
// but this look uses only c (the ink) and e (the value printed in the corner).
export const INKS = ['#c2381e', '#2a3f95', '#2f6b4f', '#b98a22', '#6b3a6e', '#1f6f78', '#7a4a2a', '#1e1b18'];
export const VALUE = ['1st', '2nd', '5p', '10c', '½d'];

/** The outline of a stamp with perforated edges, 100 by 124. */
export const PERF = (() => {
  let d = 'M0 0';
  const e = (n: number, h: number, s: number) => {
    for (let i = 0; i < n; i++) d += h ? `h${4 * s}a4 4 0 0 0 ${8 * s} 0` : `v${4 * s}a4 4 0 0 0 0 ${8 * s}`;
    d += h ? `h${4 * s}` : `v${4 * s}`;
  };
  e(8, 1, 1);
  e(10, 0, 1);
  e(8, 1, -1);
  e(10, 0, -1);
  return d + 'z';
})();

/** The first letter of a name, in capitals, or ? for no name. Emoji count as one letter. */
export const initial = (n: unknown) => (Array.from(String(n ?? '').trim())[0] || '?').toUpperCase();

/** A player's stamp as HTML, w pixels wide. */
export const stamp = (p: Who | null | undefined, w?: number) => {
  p = p || {};
  const a: Av = p.av || {};
  return `<span class="stamp"${w ? ` style="--w:${w}px"` : ''}><svg viewBox="0 0 100 124" aria-hidden="true"><path d="${PERF}" fill="#fffdf8"/><rect x="8" y="8" width="84" height="108" fill="${INKS[ix(a.c, 8)]}"/><rect x="14.5" y="14.5" width="71" height="95" fill="none" stroke="#fff8ec" stroke-width="1.5" opacity=".6"/><text class="v" x="20" y="34">${VALUE[ix(a.e, 5)]}</text><text class="i" x="50" y="97" text-anchor="middle">${esc(initial(p.name))}</text></svg></span>`;
};

/** A random stamp for a new player. */
export const newAv = (): Av => ({ b: rnd(6), c: rnd(8), e: rnd(5), m: rnd(5), h: rnd(5) });

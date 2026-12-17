// Small values kept in the browser. If storage is blocked, as in some private windows, they live in memory for this visit.

const mem: Record<string, unknown> = {};
const box = (n: 'localStorage' | 'sessionStorage') => ({
  get(k: string): any {
    try {
      return JSON.parse(window[n].getItem(k)!);
    } catch {
      return mem[k] ?? null;
    }
  },
  set(k: string, v: unknown) {
    mem[k] = v;
    try {
      window[n].setItem(k, JSON.stringify(v));
    } catch {}
  },
});

/** Kept between visits: your name and stamp, sound on or off. */
export const ls = box('localStorage');
/** Kept while this tab is open: your player id, round and unfinished turn. */
export const ss = box('sessionStorage');

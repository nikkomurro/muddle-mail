// The game picker: mode, delivery speed and turns per envelope. Used in the lobby and when playing on one device.
import { MODES, PACE, TURN_CHOICES } from '../../shared/rules.ts';
import type { ModeKey, Room } from '../../shared/types.ts';

/** A small drawing for each mode. */
const MI: Record<ModeKey, string> = {
  classic:
    '<path d="M4 12h30v24H4zM4 12l15 13 15-13"/><path d="M44 24h10M50 19l5 5-5 5"/><path d="M66 12h32v24H66z"/><path d="M70 32l8-10 6 7 4-4 7 7"/><path d="M108 24h10M114 19l5 5-5 5"/>',
  ghost:
    '<path d="M6 34c10-30 22-30 30-8"/><path d="M42 16c8 18 16 20 24 6" opacity=".45"/><path d="M74 30c8-18 18-16 26-4" opacity=".18"/>',
  one: '<path d="M6 34c10-34 22-34 22-12s-16 12-8 2 30-18 34 0 14 12 14-2-12-8-6 4 26 14 48-6"/>',
  copy: '<path d="M6 24q22-24 44 0-22 24-44 0z"/><circle cx="28" cy="24" r="7" fill="currentColor"/><path d="M70 10h34v28H70z" stroke-dasharray="5 6"/>',
  flip: '<path d="M6 14h26v24H6zM40 11h26v24H40zM74 8h26v24H74z"/><circle cx="14" cy="31" r="3" fill="currentColor"/><circle cx="53" cy="22" r="3" fill="currentColor"/><circle cx="93" cy="14" r="3" fill="currentColor"/>',
  tale: '<path d="M6 12h60M6 22h84M6 32h40"/><path d="M60 38l4-10 34-22 6 8-34 22z"/>',
};

/** The choices a game is set up with. */
export type GameChoice = Pick<Room, 'mode' | 'pace' | 'rounds'>;

/** The picker as HTML, showing the choices in g. Only ed (the host, or one device) can change them. */
export const modeUI = (g: GameChoice, ed: boolean) =>
  `<h2 class="sm">Pick a game</h2><div class="modes">${Object.entries(MODES)
    .map(
      ([k, m]) =>
        `<button data-m="${k}" aria-pressed="${g.mode === k}" ${ed ? '' : 'disabled'}><svg viewBox="0 0 124 46" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" preserveAspectRatio="xMinYMid meet">${MI[k as ModeKey]}</svg><b>${m.n}</b>${m.d}</button>`,
    )
    .join('')}</div><div class="opts"><div><span class="lab">Delivery speed</span><div class="seg">${Object.entries(PACE)
    .map(
      ([k, p]) => `<button data-pace="${k}" aria-pressed="${g.pace === k}" ${ed ? '' : 'disabled'}>${p[0]}</button>`,
    )
    .join(
      '',
    )}</div></div><div><span class="lab">Turns per envelope</span><div class="seg">${TURN_CHOICES.map((n) => `<button data-n="${n}" aria-pressed="${(g.rounds || 0) === n}" ${ed ? '' : 'disabled'}>${n || 'One each'}</button>`).join('')}</div></div></div>`;

/** Handles a click in the picker by passing the one choice that changed to set. */
export const modeClick = (e: Event, set: (d: Partial<GameChoice>) => void) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-m],[data-pace],[data-n]');
  if (!b) return;
  const d = b.dataset;
  set(d.m ? { mode: d.m as GameChoice['mode'] } : d.pace ? { pace: d.pace as GameChoice['pace'] } : { rounds: +d.n! });
};

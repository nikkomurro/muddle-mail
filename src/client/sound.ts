// Sound effects, made on the spot with the Web Audio API, and the button that turns them off.
import { $ } from './dom.ts';
import { ls } from './storage.ts';

let ac: AudioContext | null = null,
  quiet = !!ls.get('mm-quiet');

const beep = (f: number, d = 0.08, t: OscillatorType = 'square', v = 0.05, to?: number) => {
  if (quiet) return;
  try {
    ac = ac || new AudioContext();
    const o = ac.createOscillator(),
      g = ac.createGain(),
      n = ac.currentTime;
    o.type = t;
    o.frequency.setValueAtTime(f, n);
    if (to) o.frequency.exponentialRampToValueAtTime(to, n + d);
    g.gain.setValueAtTime(v, n);
    g.gain.exponentialRampToValueAtTime(0.0001, n + d);
    o.connect(g).connect(ac.destination);
    o.start();
    o.stop(n + d);
  } catch {}
};

export const sfx = {
  tick: () => beep(880, 0.05),
  thud: () => beep(150, 0.16, 'triangle', 0.3, 50),
  post: () => {
    beep(420, 0.1, 'triangle', 0.12, 700);
    setTimeout(() => beep(700, 0.14, 'triangle', 0.12, 1000), 90);
  },
  next: () => beep(300, 0.14, 'sine', 0.14, 620),
  join: () => beep(520, 0.12, 'triangle', 0.12, 780),
};

/** Draws the sound button to match the setting. */
export const drawMute = () => {
  $('#mute').innerHTML =
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h4l5 4.5V5L8 9.5z" fill="currentColor"/>${quiet ? '<path d="M17 9.5l5 5M22 9.5l-5 5"/>' : '<path d="M17 9a4.5 4.5 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/>'}</svg>`;
  $('#mute').setAttribute('aria-pressed', String(quiet));
};

/** Sound on or off, remembered for next time. */
export const toggleQuiet = () => {
  quiet = !quiet;
  ls.set('mm-quiet', quiet);
  drawMute();
  sfx.join();
};

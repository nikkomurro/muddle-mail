// The drawing tools: the paper you draw on, colours, brush sizes, shapes, fill, undo and redo, and keyboard shortcuts.
import { $, $$, toast } from '../dom.ts';
import { COL, H, W, mk, paint, paintAll, type PaintOp } from './engine.ts';

const I: Record<string, string> = {
  p: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>',
  e: '<path d="M9 19l-5-5L14 4l7 7-8 8zM9 9l7 7M7 19h13"/>',
  f: '<path d="M11 3l8 8-8 8-7-7zM4 12h14"/><path d="M20 14c2 3 2 5 0 5s-2-2 0-5z" fill="currentColor"/>',
  l: '<path d="M5 19L19 5"/>',
  r: '<rect x="4" y="6" width="16" height="12"/>',
  R: '<rect x="4" y="6" width="16" height="12" fill="currentColor"/>',
  o: '<ellipse cx="12" cy="12" rx="9" ry="7"/>',
  O: '<ellipse cx="12" cy="12" rx="9" ry="7" fill="currentColor"/>',
  u: '<path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-4"/>',
  y: '<path d="M16 5l4 4-4 4M20 9H10a5 5 0 0 0 0 10h4"/>',
};
/** Tool names, for labels and tooltips. */
export const TN: Record<string, string> = {
  p: 'Pen',
  e: 'Eraser',
  f: 'Fill',
  l: 'Line',
  r: 'Box',
  R: 'Solid box',
  o: 'Oval',
  O: 'Solid oval',
  u: 'Undo',
  y: 'Redo',
};
export const icon = (k: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${I[k]}</svg>`;

/** The tool, colour, width and opacity in use. Kept from one drawing turn to the next. */
export const brush = { t: 'p', c: COL[0], w: 9, a: 1 };

export type Pad = {
  readonly ops: PaintOp[];
  clear(): void;
  load(a: PaintOp[]): void;
  lock(v: boolean): void;
  off(): void;
};
type PadOptions = {
  ops?: PaintOp[];
  /** Vanishing ink: finished lines are not shown. */
  ghost?: boolean;
  /** One line: only the pen, and only one stroke. */
  single?: boolean;
  /** Called with the whole drawing after every change. */
  change: (ops: PaintOp[]) => void;
};

/** Makes root's .view canvas drawable with the controls inside root: .pal, .tools, .sizes and the opacity slider. */
export function Pad(root: HTMLElement, { ops = [], ghost, single, change }: PadOptions): Pad {
  const cv = $<HTMLCanvasElement>('.view', root),
    g = cv.getContext('2d')!,
    buf = mk(),
    b = buf.getContext('2d', { willReadFrequently: true })!,
    redo: PaintOp[] = [];
  let cur: (PaintOp & { d: number[] }) | null = null,
    locked = false,
    raf = 0;
  if (single) brush.t = 'p';
  const show = () => {
    g.clearRect(0, 0, W, H);
    if (!ghost) g.drawImage(buf, 0, 0);
    if (cur) {
      if (ghost && !cur.c) paint(g, { ...cur, c: '#d9d3e6' });
      else paint(g, cur);
    }
  };
  const ui = () => {
    $$<HTMLButtonElement>('[data-t]', root).forEach((e) => {
      const t = e.dataset.t;
      if (t === 'u') e.disabled = !ops.length;
      else if (t === 'y') e.disabled = !redo.length;
      else {
        e.setAttribute('aria-pressed', String(t === brush.t));
        e.disabled = !!single && t !== 'p';
      }
    });
    $$('[data-c]', root).forEach((e) => e.setAttribute('aria-pressed', String(e.dataset.c === brush.c)));
    $('.pal label', root).classList.toggle('on', !COL.includes(brush.c));
    $$('[data-w]', root).forEach((e) => e.setAttribute('aria-pressed', String(+e.dataset.w! === brush.w)));
  };
  const commit = (o: PaintOp) => {
    paint(b, o);
    ops.push(o);
    redo.length = 0;
    change(ops);
    ui();
  };
  const all = () => {
    paintAll(b, ops);
    show();
    change(ops);
    ui();
  };
  const act = (t: string) => {
    if (locked) return;
    if (t === 'u') {
      if (ops.length) {
        redo.push(ops.pop()!);
        all();
      }
    } else if (t === 'y') {
      if (redo.length) {
        ops.push(redo.pop()!);
        all();
      }
    } else {
      if (single && t !== 'p') return;
      brush.t = t;
      ui();
    }
  };
  const at = (e: PointerEvent) => {
    const r = cv.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * W), Math.round(((e.clientY - r.top) / r.height) * H)];
  };
  let lx = 0,
    ly = 0,
    curId: number | null = null,
    pen = false;
  cv.onpointerdown = (e) => {
    // One finger draws at a time. Once a stylus has touched the paper, fingers and palms are ignored.
    if (e.pointerType === 'pen') pen = true;
    if (locked || e.button > 0 || cur || (pen && e.pointerType === 'touch')) return;
    e.preventDefault();
    if (single && ops.length) {
      toast('One line only. Undo it to start again.');
      return;
    }
    const [x, y] = at(e);
    if (brush.t === 'f') {
      commit({ k: 'f', c: brush.c, d: [x, y] });
      show();
      if (ghost) toast('Filled. Trust us.', 1200);
      return;
    }
    try {
      cv.setPointerCapture(e.pointerId);
    } catch {}
    lx = x;
    ly = y;
    curId = e.pointerId;
    cur =
      brush.t === 'p' || brush.t === 'e'
        ? {
            k: 'p',
            c: brush.t === 'e' ? '' : brush.c,
            w: brush.w,
            a: brush.t === 'e' ? 1 : brush.a,
            d: [x, y],
          }
        : { k: brush.t as PaintOp['k'], c: brush.c, w: brush.w, a: brush.a, d: [x, y, x, y] };
    show();
  };
  cv.onpointermove = (e) => {
    if (!cur || e.pointerId !== curId) return;
    for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
      const [x, y] = at(q);
      if (cur.k === 'p') {
        if (Math.abs(x - lx) + Math.abs(y - ly) < 3) continue;
        cur.d.push(x - lx, y - ly);
        lx = x;
        ly = y;
      } else {
        cur.d[2] = x;
        cur.d[3] = y;
      }
    }
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0;
        show();
      });
  };
  const up = () => {
    if (!cur) return;
    const o = cur;
    cur = null;
    commit(o);
    show();
  };
  cv.onpointerup = cv.onpointercancel = (e) => {
    if (e.pointerId === curId) up();
  };
  root.addEventListener('click', (e) => {
    const q = (e.target as HTMLElement).closest<HTMLElement>('[data-t],[data-c],[data-w]');
    if (!q) return;
    if (q.dataset.t) act(q.dataset.t);
    else if (q.dataset.c) {
      brush.c = q.dataset.c;
      if (brush.t === 'e') brush.t = 'p';
      ui();
    } else {
      brush.w = +q.dataset.w!;
      ui();
    }
  });
  $<HTMLInputElement>('.pal input', root).oninput = (e) => {
    brush.c = (e.target as HTMLInputElement).value;
    if (brush.t === 'e') brush.t = 'p';
    ui();
  };
  $<HTMLInputElement>('input[type=range]', root).oninput = (e) => {
    brush.a = +(e.target as HTMLInputElement).value / 100;
  };
  const key = (e: KeyboardEvent) => {
    const el = e.target as HTMLInputElement;
    if (/INPUT|TEXTAREA/.test(el.tagName) && el.type !== 'range') return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') {
      e.preventDefault();
      act(e.shiftKey ? 'y' : 'u');
    } else if ((e.ctrlKey || e.metaKey) && k === 'y') {
      e.preventDefault();
      act('y');
    } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      const m = ({ b: 'p', p: 'p', e: 'e', f: 'f', l: 'l', r: 'r', o: 'o' } as Record<string, string>)[k];
      if (m) act(m);
    }
  };
  document.addEventListener('keydown', key);
  paintAll(b, ops);
  show();
  ui();
  return {
    get ops() {
      return ops;
    },
    clear() {
      if (ops.length) {
        commit({ k: 'x' });
        show();
      }
    },
    load(a) {
      ops.push(...a);
      redo.length = 0;
      all();
    },
    lock(v) {
      locked = v;
      if (v) up();
    },
    off() {
      document.removeEventListener('keydown', key);
    },
  };
}

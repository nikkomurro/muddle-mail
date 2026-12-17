// The reveal: envelopes are opened one page at a time, everyone can stamp reactions on the page being shown,
// and any envelope can be looked through again and saved as a picture, or as a GIF for a flipbook.
import { kindOf } from '../../shared/rules.ts';
import type { ModeKey, RevealAt, Who } from '../../shared/types.ts';
import { clamp, rnd } from '../../shared/util.ts';
import { $, $$, app, ground, toast } from '../dom.ts';
import { H, W, mk, paintAll, readOps, replay } from '../draw/engine.ts';
import { gif } from '../draw/gif.ts';
import { esc } from '../html.ts';
import { exit, getPage } from '../online.ts';
import { render } from '../render.ts';
import { sfx } from '../sound.ts';
import { PERF, stamp } from '../stamp.ts';
import { S, isHost, upR, type View } from '../state.ts';
import { lWho, newLocal } from './local.ts';

const ENV = `<svg viewBox="0 0 340 220" aria-hidden="true"><rect x="6" y="16" width="328" height="196" rx="3" fill="#ecdfc2" stroke="#b9a273" stroke-width="2"/><path d="M8 19l162 112L332 19" fill="none" stroke="#b9a273" stroke-width="2" stroke-linejoin="round"/><path d="M58 158h150M58 178h118M58 198h134" stroke="#a8946c" stroke-width="2" stroke-linecap="round"/><g transform="translate(268 30) scale(.5)"><path d="${PERF}" fill="#fffdf8"/><rect x="8" y="8" width="84" height="108" fill="#c2381e"/></g><circle cx="262" cy="70" r="25" fill="none" stroke="#1e1b18" stroke-width="2.5" opacity=".7"/><path d="M196 58q6-4 12 0t12 0t12 0M196 70q6-4 12 0t12 0t12 0M196 82q6-4 12 0t12 0t12 0" fill="none" stroke="#1e1b18" stroke-width="2.5" opacity=".7"/></svg>`;
/** The reaction stamps: word and ink. */
const RX = [
  ['HA!', '#c2381e'],
  ['WOW', '#2a3f95'],
  ['HUH?', '#6b3a6e'],
  ['AWW', '#2f6b4f'],
];

/**
 * A page as the reveal shows it. It was made by a player, so either part may be missing.
 * by is the player on this device who made it; online it is a player id, and the order says who that is.
 */
type Shown = { text?: string; ops?: string; by?: unknown };

/** Where the pages come from: a game on this device, or an online round. */
type RevealSource = {
  mode: ModeKey;
  total: number;
  gid: string;
  /** Envelopes. */
  n: number;
  /** Who started envelope b. */
  title: (b: number) => Who;
  get: (b: number, r: number) => Promise<Shown | null>;
  /** Who made a page. */
  by: (p: Shown | null, b: number, r: number) => Who | undefined;
  /** Who has turn r of envelope b, page or not. */
  who: (b: number, r: number) => Who;
  rev: () => RevealAt;
  set: (v: RevealAt) => void;
  /** Whether this browser opens the envelopes. */
  drive: () => boolean;
};
/** What the reveal shows: envelope b with s pages open. free is set when looking through again. */
type At = RevealAt & { free?: number };

export function RevealView(): View {
  ground('reveal');
  const L = S.local,
    src: RevealSource = L
      ? {
          mode: L.mode,
          total: L.total,
          gid: L.gid,
          n: 1,
          title: () => L.ps[L.first % L.ps.length],
          get: async (_b, r) => L.pages[r] || null,
          by: (p) => p?.by as Who | undefined,
          who: (_b, r) => L.pages[r]?.by || lWho(r),
          rev: () => L.rev,
          set: (v) => {
            L.rev = v;
            up();
          },
          drive: () => true,
        }
      : {
          mode: S.R!.mode,
          total: S.R!.total!,
          gid: S.R!.gid!,
          n: S.R!.order!.length,
          title: (b) => S.R!.who?.[S.R!.order![b]] || {},
          get: getPage,
          by: (_p, b, r) => S.R!.who?.[S.R!.order![(b + r) % S.R!.order!.length]] || {},
          who: (b, r) => S.R!.who?.[S.R!.order![(b + r) % S.R!.order!.length]] || {},
          rev: () => S.R!.rev || { b: 0, s: 0 },
          set: (v) => upR({ rev: v }),
          drive: () => isHost() || !S.room,
        };
  // A flipbook opens in one step, as a moving picture.
  const steps = src.mode === 'flip' ? 1 : src.total;
  let shown = '',
    cnt = 0,
    busy = false,
    auto = false,
    at = 0,
    seq = 0,
    flipT = 0,
    again = false;
  app.innerHTML = `<div class="gut"><div id="reveal"><ul class="pile"></ul><div class="read"><div class="feed" tabindex="0" aria-live="polite"></div><div class="ctl"><div id="rx">${RX.map((x, i) => `<button class="rx" data-x="${i}" style="color:${x[1]}">${x[0]}</button>`).join('')}</div><div id="dr"></div></div></div></div></div>`;
  const feed = $('.feed'),
    dr = $('#dr'),
    pile = $('.pile');
  const cur = (): At => {
    const v = src.rev();
    return S.browse != null ? { b: S.browse, s: steps, free: 1 } : v.b >= src.n ? { b: src.n, s: 0 } : v;
  };
  const step = () => {
    const v = src.rev();
    sfx.next();
    src.set(v.s < steps ? { b: v.b, s: v.s + 1 } : { b: v.b + 1, s: 0 });
  };
  function up() {
    const v = src.rev(),
      c = cur(),
      end = v.b >= src.n;
    pile.innerHTML = Array.from({ length: src.n }, (_, b) => {
      const t = src.title(b);
      return `<li class="${c.b === b ? 'now' : b < v.b ? 'done' : ''}"><button data-b="${b}" ${end ? '' : 'disabled'}>${stamp(t, 34)}<span>${esc(t.name || 'Someone')}</span></button></li>`;
    }).join('');
    const last = v.s >= steps;
    let h = '';
    if (end || c.free)
      h =
        (c.free
          ? `<button class="btn white" id="sv">Save as picture</button>${src.mode === 'flip' ? '<button class="btn white" id="gf">Save as GIF</button>' : ''}`
          : '') +
        (L
          ? '<button class="btn" id="ag">Next envelope</button><button class="link" id="qu">Finish</button>'
          : isHost()
            ? '<button class="btn" id="ag">Play again</button>'
            : '<b>The host can start another.</b>') +
        (L ? '' : '<button class="link" id="qu">Leave</button>');
    else if (src.drive())
      h = `<button class="btn white" id="au" aria-pressed="${auto}">${auto ? 'Stop auto' : 'Auto play'}</button><button class="btn" id="nx">${!v.s ? 'Open it' : !last ? 'Next' : v.b + 1 < src.n ? 'Next envelope' : 'Finish'}</button>`;
    else h = '<b>The host is opening these.</b>';
    if (dr.dataset.h !== h) {
      dr.dataset.h = h;
      dr.innerHTML = h;
      const on = (i: string, f: () => void) => {
        const e = $('#' + i);
        if (e) e.onclick = f;
      };
      on('nx', step);
      on('au', () => {
        auto = !auto;
        at = Date.now() + 600;
        up();
      });
      on('sv', () => save(false));
      on('gf', () => save(true));
      on('qu', () => {
        if (L) {
          S.local = null;
          render();
        } else exit();
      });
      on('ag', () => {
        S.browse = null;
        if (L) newLocal((L.first + 1) % L.ps.length);
        else upR({ status: 'lobby', at: Date.now() });
      });
    }
    $('#rx').hidden = end && !c.free;
    paintFeed(c);
  }
  // Shows pages up to where the reveal has got. Only one runs at a time; a call while busy runs again after.
  async function paintFeed(c: At) {
    if (busy) {
      again = true;
      return;
    }
    busy = true;
    const key = c.b + '/' + (c.free ? 1 : 0);
    if (key !== shown || c.s < cnt) {
      shown = key;
      cnt = 0;
      seq++;
      clearInterval(flipT);
      feed.innerHTML = '';
      if (c.b >= src.n)
        feed.innerHTML = `<div class="env">${ENV}<h2>All delivered, nothing intact</h2><p>${src.n > 1 ? 'Pick a name to look through an envelope again or save it.' : 'Look through it again or save it, or send the next one.'}</p>${L ? '<button class="btn blue" id="lk">Look again</button>' : ''}</div>`;
      else
        feed.innerHTML =
          `<div class="route" aria-hidden="true">${Array.from({ length: src.total }, (_, r) => `<span>${stamp(src.who(c.b, r), 26)}</span>`).join('')}</div>` +
          (c.s ? '' : `<div class="env">${ENV}<h2>${esc(src.title(c.b).name || 'Someone')}'s envelope</h2></div>`);
      if ($('#lk'))
        $('#lk').onclick = () => {
          S.browse = 0;
          up();
        };
    }
    if (c.b < src.n && c.s > cnt) {
      $('.env', feed)?.remove();
      if (src.mode === 'flip') {
        cnt = 1;
        await flip(c.b);
        $$('.route > span', feed).forEach((e) => e.classList.add('ok'));
      } else
        while (cnt < c.s) {
          const r = cnt++,
            p = await src.get(c.b, r);
          if (!feed.isConnected) return;
          // Postmark everyone on the route up to this page.
          $$('.route > span', feed).forEach((e, i) => e.classList.toggle('ok', i < cnt));
          await add(p, c.b, r, cnt === c.s && !c.free);
        }
    }
    busy = false;
    at = Date.now() + 2200;
    if (again) {
      again = false;
      paintFeed(cur());
    }
  }
  const put = (w: Who, html: string) => {
    const d = document.createElement('article');
    d.className = 'pg';
    d.innerHTML = `<div class="by">${stamp(w, 30)}<span>${esc(w.name || 'Someone')}</span></div><div class="body">${html}</div>`;
    feed.append(d);
    feed.scrollTop = feed.scrollHeight;
    return d;
  };
  async function add(p: Shown | null, b: number, r: number, anim: boolean) {
    const w = src.by(p, b, r) || {};
    if (kindOf(src.mode, r) === 'draw') {
      const ops = await readOps(p?.ops),
        d = put(
          w,
          `<div class="pic">${ops.length ? '<canvas width="960" height="600"></canvas>' : '<div class="lost">Arrived blank</div>'}</div>`,
        );
      const c = $<HTMLCanvasElement>('canvas', d);
      if (c) {
        if (anim) {
          sfx.next();
          await replay(c, ops);
        } else paintAll(c.getContext('2d', { willReadFrequently: true })!, ops);
      }
    } else {
      put(w, p?.text ? `<div class="say hand">${esc(p.text)}</div>` : '<div class="say">Lost for words</div>');
      if (anim) sfx.next();
    }
  }
  // Every page of envelope b drawn on its own canvas, with who drew it.
  const frames = async (b: number) => {
    const a: { c: HTMLCanvasElement; w: Who }[] = [];
    for (let r = 0; r < src.total; r++) {
      const p = await src.get(b, r),
        ops = await readOps(p?.ops),
        c = mk();
      paintAll(c.getContext('2d', { willReadFrequently: true })!, ops);
      a.push({ c, w: src.by(p, b, r) || {} });
    }
    return a;
  };
  async function flip(b: number) {
    const fs = await frames(b),
      my = seq;
    if (!feed.isConnected) return;
    const d = document.createElement('div');
    d.className = 'env';
    d.innerHTML = `<div class="pg" style="width:min(680px,78vw)"><div class="body"><div class="pic" style="width:100%"><canvas width="960" height="600"></canvas></div></div></div><p><strong></strong></p><label class="op">Speed<input type="range" min="1" max="12" value="4" aria-label="Frames per second"></label>`;
    feed.append(d);
    const g = $<HTMLCanvasElement>('canvas', d).getContext('2d')!,
      sp = $<HTMLInputElement>('input', d);
    let i = 0;
    const run = () => {
      clearInterval(flipT);
      flipT = setInterval(() => {
        if (my !== seq || !d.isConnected) return clearInterval(flipT);
        const f = fs[i++ % fs.length];
        g.clearRect(0, 0, W, H);
        g.drawImage(f.c, 0, 0);
        $('strong', d).textContent = `Frame ${((i - 1) % fs.length) + 1} by ${f.w.name || 'Someone'}`;
      }, 1000 / +sp.value);
    };
    sp.oninput = run;
    run();
  }
  async function save(asGif: boolean) {
    const b = S.browse ?? 0;
    if (!S.dl) {
      toast('Saving files is not available in this view.');
      return;
    }
    const btn = $<HTMLButtonElement>(asGif ? '#gf' : '#sv');
    btn.disabled = true;
    try {
      let blob: Blob,
        nm = 'muddle-mail-' + (src.title(b).name || 'envelope').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      if (asGif) {
        const fs = await frames(b);
        const px = fs.map((f) => {
          const c = mk(640, 400),
            g = c.getContext('2d', { willReadFrequently: true })!;
          g.fillStyle = '#fff';
          g.fillRect(0, 0, 640, 400);
          g.drawImage(f.c, 0, 0, 640, 400);
          return g.getImageData(0, 0, 640, 400).data;
        });
        blob = new Blob([gif(px, 640, 400, 25)], { type: 'image/gif' });
        nm += '.gif';
      } else {
        blob = (await strip(b))!;
        nm += '.png';
      }
      await S.dl.save({ filename: nm, data: blob });
      toast('Saved.');
    } catch (e) {
      if ((e as { code?: string } | null)?.code !== 'declined') toast('That could not be saved here.');
    }
    if (btn.isConnected) btn.disabled = false;
  }
  // One envelope as a tall picture: the name stamp at the top, then every page with who made it.
  async function strip(b: number) {
    const rows: { p: Shown | null; w: Who; d: boolean; l: string[] | null; h: number }[] = [];
    for (let r = 0; r < src.total; r++) {
      const p = await src.get(b, r);
      rows.push({ p, w: src.by(p, b, r) || {}, d: kindOf(src.mode, r) === 'draw', l: null, h: 0 });
    }
    const HAND = '44px "Patrick Hand","Comic Sans MS",cursive',
      m = mk(10, 10).getContext('2d')!,
      wrap = (t: string) => {
        m.font = HAND;
        const o = [''];
        for (const x of t.split(' ')) {
          if (m.measureText(o[o.length - 1] + ' ' + x).width > 760) o.push(x);
          else o[o.length - 1] += (o[o.length - 1] ? ' ' : '') + x;
        }
        return o;
      };
    rows.forEach((r) => {
      r.l = r.d ? null : wrap(r.p?.text || '(lost for words)');
      r.h = r.d ? 590 : r.l!.length * 52 + 90;
    });
    const c = mk(
        900,
        rows.reduce((s, r) => s + r.h, 170),
      ),
      g = c.getContext('2d')!;
    g.fillStyle = '#f3ecdc';
    g.fillRect(0, 0, c.width, c.height);
    // The name, as a rubber stamp with a double frame.
    g.save();
    g.font = '900 54px "Big Shoulders Display","Arial Narrow",sans-serif';
    const tw = g.measureText('MUDDLE MAIL').width;
    g.translate(56, 42);
    g.rotate(-0.035);
    g.strokeStyle = g.fillStyle = '#c2381e';
    g.lineWidth = 4;
    g.strokeRect(0, 0, tw + 36, 74);
    g.lineWidth = 1.5;
    g.strokeRect(-6, -6, tw + 48, 86);
    g.fillText('MUDDLE MAIL', 18, 58);
    g.restore();
    let y = 150;
    for (const r of rows) {
      g.fillStyle = '#4b453e';
      g.font = '800 22px "Public Sans",sans-serif';
      g.fillText(r.w.name || 'Someone', 50, y + 24);
      if (r.d) {
        g.fillStyle = '#fff';
        g.fillRect(50, y + 38, 800, 500);
        const t = mk();
        paintAll(t.getContext('2d', { willReadFrequently: true })!, await readOps(r.p?.ops));
        g.drawImage(t, 50, y + 38, 800, 500);
        g.lineWidth = 2;
        g.strokeStyle = '#d8ccb2';
        g.strokeRect(50, y + 38, 800, 500);
      } else {
        g.fillStyle = '#2a3f95';
        g.font = HAND;
        r.l!.forEach((s, i) => g.fillText(s, 50, y + 76 + i * 52));
      }
      y += r.h;
    }
    return new Promise<Blob | null>((q) => c.toBlob(q, 'image/png'));
  }
  // Stamps reaction i on the newest page, at x and y percent across and down, turned a degrees.
  const ink = (i: number, x: number, y: number, a: number) => {
    const t = $$('.pg .body', feed).pop() || feed,
      e = document.createElement('span');
    if (!RX[i]) return;
    e.className = 'ink';
    e.textContent = RX[i][0];
    e.style.cssText = `left:${clamp(x, 2, 78)}%;top:${clamp(y, 5, 75)}%;rotate:${clamp(a, -30, 30)}deg;color:${RX[i][1]}`;
    t.append(e);
    sfx.thud();
    const all = $$('.ink', feed);
    if (all.length > 24) all[0].remove();
  };
  $('#rx').onclick = (e) => {
    const i = (e.target as HTMLElement).dataset.x;
    if (i == null) return;
    const m = { code: S.code, i: +i, x: rnd(72), y: 8 + rnd(64), a: rnd(40) - 20 };
    ink(m.i, m.x, m.y, m.a);
    if (!L) S.room?.emit('ink', m).catch(() => {});
  };
  pile.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-b]');
    if (b && !b.disabled) {
      S.browse = +b.dataset.b!;
      up();
    }
  };
  up();
  return {
    up,
    ink,
    tick() {
      if (auto && !busy && Date.now() > at && src.drive()) {
        const v = src.rev();
        if (v.b >= src.n) auto = false;
        else {
          at = Date.now() + 4000;
          step();
        }
      }
    },
    off() {
      seq++;
      clearInterval(flipT);
      auto = false;
    },
  };
}

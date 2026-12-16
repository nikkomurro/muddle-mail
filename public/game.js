{
  const $ = (s, e = document) => e.querySelector(s),
    $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)),
    rnd = (n) => Math.floor(Math.random() * n),
    pick = (a) => a[rnd(a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    uid = () => Array.from({ length: 10 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[rnd(31)]).join('');
  const shuffle = (a) => {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const hash = (s) => {
    let h = 7;
    for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return h;
  };
  const mem = {},
    box = (n) => ({
      get(k) {
        try {
          return JSON.parse(window[n].getItem(k));
        } catch {
          return mem[k] ?? null;
        }
      },
      set(k, v) {
        mem[k] = v;
        try {
          window[n].setItem(k, JSON.stringify(v));
        } catch {}
      },
    });
  const ls = box('localStorage'),
    ss = box('sessionStorage'),
    calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const app = $('#app');

  /* ---------- words ---------- */
  const IDEAS = [
    'A snail winning a marathon',
    'Grandma arm wrestling a bear',
    'A penguin stuck in a revolving door',
    'Two ghosts on an awkward first date',
    'A cactus giving free hugs',
    'The moon brushing its teeth',
    'A shark at a job interview',
    'Broccoli robbing a bank',
    'A giraffe in a tiny car',
    'A wizard who lost his glasses',
    'Sheep counting humans to fall asleep',
    'A toaster that is afraid of bread',
    'An octopus playing the drums',
    'A very small king on a very big chair',
    'A banana slipping on a person',
    'Pirates looking for the wifi password',
    'A cow abducting an alien',
    'Dentist appointment for a crocodile',
    'A snowman on a beach holiday',
    'A pigeon running a post office',
    'A vampire sunbathing',
    'A fish teaching a cat to swim',
    'Robot crying at a wedding',
    'A sandwich eating a person',
    'A haunted washing machine',
    'A dog walking its owner',
    'Dinosaurs watching a meteor shower',
    'A bee with stage fright',
    'A knight fighting a vacuum cleaner',
    'An elephant hiding behind a lamp post',
    'A potato in a fancy dress',
    "The world's worst haircut",
    'Fireman rescuing a tree from a cat',
    'An astronaut mowing the moon',
    'A frog who thinks he is a prince',
    'A mermaid at a swimming lesson',
    'A horse buying shoes',
    'Spaghetti escaping from a plate',
    'A duck running a bank',
    'A thunderstorm inside a teacup',
    'Yoga class for giraffes',
    'A worm proposing with a ring',
    'A burglar who only steals socks',
    'An angry cloud in traffic',
    'A hamster lifting weights',
    'A llama stuck in an elevator',
    'A chicken crossing a tightrope',
    'A mosquito at a blood bank',
    'Santa stuck at airport security',
    'A pizza with commitment issues',
  ];
  const TALES = [
    'It started the day the soup began to whisper.',
    'Nobody believed Marjorie about the second moon.',
    'The goat had been mayor for three weeks.',
    'There was one rule on the ship, and Ken had broken it.',
    'The invitation arrived with bite marks on it.',
    'Every clock in town had stopped, except the one in the bakery.',
  ];
  const NAMES = [
    'Soggy Parcel',
    'Lost Postcard',
    'Bent Stamp',
    'Sticky Flap',
    'Second Class',
    'Damp Envelope',
    'Wrong Address',
    'Loose String',
    'Squashed Box',
    'Late Letter',
    'Brown Paper',
    'Return Sender',
  ];
  const MODES = {
    classic: {
      n: 'The usual',
      d: 'Write, draw, guess, repeat. Sentences go in, nonsense comes out.',
      min: 3,
    },
    ghost: { n: 'Vanishing ink', d: 'Your lines disappear as soon as you lift the pen.', min: 3 },
    one: { n: 'One line', d: 'Every drawing is a single stroke. Lift the pen and it is done.', min: 3 },
    copy: { n: 'Quick look', d: 'See a drawing for 8 seconds, then redraw it from memory.', min: 2 },
    flip: { n: 'Flipbook', d: 'Each player draws the next frame. It ends as a moving picture.', min: 2 },
    tale: { n: 'Tall tale', d: 'No drawing. Continue a story when you can only see its last line.', min: 2 },
  };
  const PACE = {
    fast: ['Express', 0.5],
    norm: ['Standard', 1],
    slow: ['Second class', 2],
    off: ['No timer', 0],
  };
  const kindOf = (m, r) =>
    m === 'tale' ? 'text' : m === 'copy' || m === 'flip' ? 'draw' : r % 2 ? 'draw' : 'text';
  const secs = (m, r, p) => {
    const k = PACE[p]?.[1] ?? 1;
    if (!k) return 0;
    const base =
      m === 'tale'
        ? 60
        : kindOf(m, r) === 'draw'
          ? m === 'one'
            ? 60
            : m === 'flip'
              ? 75
              : 100
          : r
            ? 45
            : 60;
    return Math.round(base * k) + (m === 'copy' && r ? 8 : 0);
  };

  /* ---------- stamps: postal characters ---------- */
  const TINT = ['#ff7a59', '#ffcf3f', '#74dcb4', '#6cb8ff', '#c9a2ff', '#ff9dc0', '#9ddb5c', '#ffffff'];
  const BACK = ['#1d5fd0', '#d92c24', '#241a3d', '#ffc629', '#39a880', '#ffb3c7', '#7a4fd0', '#ff8f3f'];
  const PERF = (() => {
    let d = 'M0 0';
    const e = (n, h, s) => {
      for (let i = 0; i < n; i++)
        d += h ? `h${4 * s}a4 4 0 0 0 ${8 * s} 0` : `v${4 * s}a4 4 0 0 0 0 ${8 * s}`;
      d += h ? `h${4 * s}` : `v${4 * s}`;
    };
    e(8, 1, 1);
    e(10, 0, 1);
    e(8, 1, -1);
    e(10, 0, -1);
    return d + 'z';
  })();
  const BODY = [
    (c) =>
      `<path d="M30 92v10M70 92v10" stroke-width="5"/><rect x="16" y="46" width="68" height="48" rx="5" fill="${c}"/><path d="M17 49l33 18 33-18" fill="none"/>`,
    (c) =>
      `<path d="M34 96v8M66 96v8" stroke-width="5"/><rect x="20" y="42" width="60" height="55" rx="4" fill="${c}"/><path d="M44 42h12v13l-6-4-6 4z" fill="#fff"/><path d="M20 86h60" fill="none"/>`,
    (c) =>
      `<path d="M26 104V56a24 22 0 0 1 48 0v48z" fill="${c}"/><path d="M20 104h60" stroke-width="6"/><path d="M36 52h28" stroke-width="6"/>`,
    (c) =>
      `<path d="M42 100v8M56 100v8" stroke="#d92c24" stroke-width="4"/><path d="M50 36c20 0 30 18 30 36s-12 30-30 30-30-12-30-30 10-36 30-36z" fill="${c}"/><path d="M79 66c10 4 12 16 4 26-8-2-12-12-4-26zM21 66c-10 4-12 16-4 26 8-2 12-12 4-26z" fill="${c}"/>`,
    (c) =>
      `<path d="M14 102h66c10 0 12-8 8-14H20z" fill="#fff"/><circle cx="50" cy="68" r="31" fill="${c}"/><path d="M50 99a31 31 0 0 0 31-31" fill="none" stroke-width="2.5" stroke-dasharray="1 7"/><path d="M84 88c2-12 0-18 3-26M76 88c0-10-2-14-1-20" fill="none"/>`,
    (c) =>
      `<path d="M36 38h28v10c14 4 18 14 18 26v22a8 8 0 0 1-8 8H26a8 8 0 0 1-8-8V74c0-12 4-22 18-26z" fill="${c}"/><rect x="34" y="30" width="32" height="12" rx="4" fill="#241a3d"/>`,
  ];
  const EYES = [
    '<circle cx="40" cy="72" r="4" fill="#241a3d"/><circle cx="60" cy="72" r="4" fill="#241a3d"/>',
    '<circle cx="39" cy="71" r="8" fill="#fff"/><circle cx="61" cy="71" r="8" fill="#fff"/><circle cx="41" cy="72" r="3" fill="#241a3d"/><circle cx="59" cy="72" r="3" fill="#241a3d"/>',
    '<path d="M34 73q6-8 12 0M54 73q6-8 12 0" fill="none"/>',
    '<circle cx="50" cy="70" r="11" fill="#fff"/><circle cx="52" cy="71" r="4.5" fill="#241a3d"/>',
    '<path d="M30 68h40" /><path d="M32 68h15v5a7 7 0 0 1-15 0zM53 68h15v5a7 7 0 0 1-15 0z" fill="#241a3d"/>',
  ];
  const MOUTH = [
    '<path d="M43 84q7 7 14 0" fill="none"/>',
    '<path d="M41 83h18q-2 11-9 11t-9-11z" fill="#d92c24"/>',
    '<circle cx="50" cy="87" r="4" fill="#241a3d"/>',
    '<path d="M42 88q4-5 8 0t8 0" fill="none"/>',
    '<path d="M44 82h12l-6 8z" fill="#ffc629"/>',
  ];
  const HAT = [
    '',
    '<path d="M28 40q22-22 44 0z" fill="#1d5fd0"/><path d="M24 41h40" stroke-width="5"/><circle cx="50" cy="33" r="3" fill="#ffc629"/>',
    '<path d="M38 40l12-28 12 28z" fill="#ff9dc0"/><circle cx="50" cy="12" r="4" fill="#ffc629"/>',
    '<path d="M50 40V24" fill="none"/><path d="M50 26c-14 2-16-8-16-12 12-2 16 4 16 12zm0 0c12 0 14-8 14-11-10-1-14 4-14 11z" fill="#9ddb5c"/>',
    '<path d="M34 40v-20h32v20z" fill="#241a3d"/><path d="M26 40h48" stroke-width="5"/><path d="M34 34h32" stroke="#d92c24" stroke-width="4"/>',
  ];
  const ix = (v, n) => (((Number(v) | 0) % n) + n) % n;
  const stamp = (a, w) => {
    a = a || {};
    const c = ix(a.c, 8);
    return `<span class="stamp"${w ? ` style="--w:${w}px"` : ''}><svg viewBox="0 0 100 124" aria-hidden="true"><path d="${PERF}" fill="#fff"/><rect x="8" y="8" width="84" height="108" fill="${BACK[c]}"/><circle cx="50" cy="70" r="38" fill="#fff" opacity=".16"/><g stroke="#241a3d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${BODY[ix(a.b, 6)](TINT[c])}${HAT[ix(a.h, 5)]}${EYES[ix(a.e, 5)]}${MOUTH[ix(a.m, 5)]}</g></svg></span>`;
  };
  const newAv = () => ({ b: rnd(6), c: rnd(8), e: rnd(5), m: rnd(5), h: rnd(5) });

  /* ---------- sound ---------- */
  let ac = null,
    quiet = !!ls.get('mm-quiet');
  const beep = (f, d = 0.08, t = 'square', v = 0.05, to) => {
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
  const sfx = {
    tick: () => beep(880, 0.05),
    thud: () => beep(150, 0.16, 'triangle', 0.3, 50),
    post: () => {
      beep(420, 0.1, 'triangle', 0.12, 700);
      setTimeout(() => beep(700, 0.14, 'triangle', 0.12, 1000), 90);
    },
    next: () => beep(300, 0.14, 'sine', 0.14, 620),
    join: () => beep(520, 0.12, 'triangle', 0.12, 780),
  };
  const drawMute = () => {
    $('#mute').innerHTML =
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h4l5 4.5V5L8 9.5z" fill="currentColor"/>${quiet ? '<path d="M17 9.5l5 5M22 9.5l-5 5"/>' : '<path d="M17 9a4.5 4.5 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/>'}</svg>`;
    $('#mute').setAttribute('aria-pressed', quiet);
  };

  /* ---------- small ui ---------- */
  let tt;
  const toast = (m, ms = 3200) => {
    const t = $('#toast');
    t.textContent = m;
    t.hidden = false;
    clearTimeout(tt);
    tt = setTimeout(() => (t.hidden = true), ms);
  };
  const confirmBox = (h, p, y) =>
    new Promise((res) => {
      const d = $('#ask');
      $('h2', d).textContent = h;
      $('p', d).textContent = p;
      $('[value=y]', d).textContent = y;
      d.returnValue = 'n';
      $$('button', d).forEach((b) => (b.onclick = () => d.close(b.value)));
      d.onclose = () => res(d.returnValue === 'y');
      d.showModal();
    });
  const ground = (k) => {
    document.body.dataset.k = k || '';
  };

  /* ---------- drawing engine ---------- */
  const W = 960,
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
  const mk = (w = W, h = H) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const rgb = (c) => {
    const n = parseInt(String(c).slice(1), 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  function flood(g, x, y, c) {
    x = clamp(Math.round(x), 0, W - 1);
    y = clamp(Math.round(y), 0, H - 1);
    const im = g.getImageData(0, 0, W, H),
      d = im.data,
      seen = new Uint8Array(W * H),
      [r, gg, b] = rgb(c);
    const on = (i) => {
      const a = d[i + 3] / 255;
      return [255 + (d[i] - 255) * a, 255 + (d[i + 1] - 255) * a, 255 + (d[i + 2] - 255) * a];
    };
    const t = on((y * W + x) * 4),
      ok = (p) => {
        const q = on(p * 4);
        return Math.abs(q[0] - t[0]) + Math.abs(q[1] - t[1]) + Math.abs(q[2] - t[2]) < 90;
      };
    const st = [y * W + x],
      edge = [];
    seen[st[0]] = 1;
    while (st.length) {
      const p = st.pop(),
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
  function paint(g, o, part = 1) {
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
      } else if (o.k === 'r' || o.k === 'R')
        g.rect(Math.min(a, c), Math.min(b, e), Math.abs(c - a), Math.abs(e - b));
      else g.ellipse((a + c) / 2, (b + e) / 2, Math.abs(c - a) / 2, Math.abs(e - b) / 2, 0, 0, 7);
      o.k === 'R' || o.k === 'O' ? g.fill() : g.stroke();
    }
    g.restore();
  }
  const paintAll = (g, ops) => {
    g.clearRect(0, 0, W, H);
    ops.forEach((o) => paint(g, o));
  };
  async function readOps(s) {
    let a = [];
    try {
      a = typeof s === 'string' ? JSON.parse(s) : s || [];
    } catch {}
    if (!Array.isArray(a)) a = [];
    a = a
      .filter((o) => o && typeof o === 'object')
      .map((o) => ({ ...o, d: Array.isArray(o.d) ? o.d.map(Number) : [] }));
    for (const o of a)
      if (o.k === 'i' && /^data:image\//.test(o.src)) {
        const im = new Image();
        im.src = o.src;
        try {
          await im.decode();
          o.im = im;
        } catch {}
      }
    return a;
  }
  const packOps = (ops) => {
    const s = JSON.stringify(ops, (k, v) => (k === 'im' ? undefined : v));
    if (s.length < 200000) return s;
    const c = mk(),
      g = c.getContext('2d'),
      t = mk();
    paintAll(t.getContext('2d'), ops);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    g.drawImage(t, 0, 0);
    let q = 0.85,
      u;
    do {
      u = c.toDataURL('image/jpeg', q);
      q -= 0.15;
    } while (u.length > 200000 && q > 0.2);
    return JSON.stringify([{ k: 'i', src: u }]);
  };
  function replay(cv, ops) {
    /* draws ops stroke by stroke, resolves when finished */
    const g = cv.getContext('2d', { willReadFrequently: true }),
      len = (o) => (o.k === 'p' ? Math.max(4, o.d.length / 2) : 10),
      tot = ops.reduce((s, o) => s + len(o), 0);
    if (calm || !tot) {
      paintAll(g, ops);
      return Promise.resolve();
    }
    return new Promise((res) => {
      const buf = mk(),
        b = buf.getContext('2d', { willReadFrequently: true }),
        ms = clamp(tot * 5, 900, 4200),
        t0 = performance.now();
      let i = 0,
        done = 0;
      const f = (t) => {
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

  const I = {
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
  const TN = {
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
  const icon = (k) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${I[k]}</svg>`;
  let brush = { t: 'p', c: COL[0], w: 9, a: 1 };

  function Pad(root, { ops = [], ghost, single, change }) {
    /* root holds .view, .pal, .tools, .sizes, range */
    const cv = $('.view', root),
      g = cv.getContext('2d'),
      buf = mk(),
      b = buf.getContext('2d', { willReadFrequently: true }),
      redo = [];
    let cur = null,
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
      $$('[data-t]', root).forEach((e) => {
        const t = e.dataset.t;
        if (t === 'u') e.disabled = !ops.length;
        else if (t === 'y') e.disabled = !redo.length;
        else {
          e.setAttribute('aria-pressed', t === brush.t);
          e.disabled = single && t !== 'p';
        }
      });
      $$('[data-c]', root).forEach((e) => e.setAttribute('aria-pressed', e.dataset.c === brush.c));
      $('.pal label', root).classList.toggle('on', !COL.includes(brush.c));
      $$('[data-w]', root).forEach((e) => e.setAttribute('aria-pressed', +e.dataset.w === brush.w));
    };
    const commit = (o) => {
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
    const act = (t) => {
      if (locked) return;
      if (t === 'u') {
        if (ops.length) {
          redo.push(ops.pop());
          all();
        }
      } else if (t === 'y') {
        if (redo.length) {
          ops.push(redo.pop());
          all();
        }
      } else {
        if (single && t !== 'p') return;
        brush.t = t;
        ui();
      }
    };
    const at = (e) => {
      const r = cv.getBoundingClientRect();
      return [
        Math.round(((e.clientX - r.left) / r.width) * W),
        Math.round(((e.clientY - r.top) / r.height) * H),
      ];
    };
    let lx,
      ly,
      curId = null,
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
          : { k: brush.t, c: brush.c, w: brush.w, a: brush.a, d: [x, y, x, y] };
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
      const q = e.target.closest('[data-t],[data-c],[data-w]');
      if (!q) return;
      if (q.dataset.t) act(q.dataset.t);
      else if (q.dataset.c) {
        brush.c = q.dataset.c;
        if (brush.t === 'e') brush.t = 'p';
        ui();
      } else {
        brush.w = +q.dataset.w;
        ui();
      }
    });
    $('.pal input', root).oninput = (e) => {
      brush.c = e.target.value;
      if (brush.t === 'e') brush.t = 'p';
      ui();
    };
    $('input[type=range]', root).oninput = (e) => {
      brush.a = +e.target.value / 100;
    };
    const key = (e) => {
      if (/INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'z') {
        e.preventDefault();
        act(e.shiftKey ? 'y' : 'u');
      } else if ((e.ctrlKey || e.metaKey) && k === 'y') {
        e.preventDefault();
        act('y');
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const m = { b: 'p', p: 'p', e: 'e', f: 'f', l: 'l', r: 'r', o: 'o' }[k];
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

  /* ---------- state ---------- */
  const S = {
    pid: ss.get('mm-pid') || uid(),
    me: ls.get('mm-me') || { name: pick(NAMES), av: newAv() },
    db: undefined,
    room: null,
    code: null,
    R: null,
    P: [],
    T: {},
    rooms: [],
    subs: [],
    pages: {},
    gone: {},
    local: null,
    view: null,
    vkey: '',
    browse: null,
  };
  ss.set('mm-pid', S.pid);
  const saveMe = () => ls.set('mm-me', S.me);
  const isHost = () => S.R?.host === S.pid;
  const live = (pid) => {
    if (pid === S.pid) return true;
    if (!S.room || !S.room.connected()) return null;
    return S.room.peers().some((p) => p.presence.pid === pid && p.presence.in === S.code);
  };
  const Q = {};
  const write = (ref, fn) =>
    (Q[ref.path] = (Q[ref.path] || Promise.resolve())
      .catch(() => {})
      .then(() =>
        fn(ref).catch(async (e) => {
          if (e.code === 'unavailable' || e.code === 'resource_exhausted') {
            await wait(700 + rnd(900));
            return fn(ref);
          }
          throw e;
        }),
      ));
  const fail = (e) => {
    console.warn(e);
    toast(
      e?.code === 'quota_exceeded'
        ? 'The post office is full. Leave old rounds and try again later.'
        : e?.code === 'invalid_argument'
          ? 'That could not be saved. The round may have closed.'
          : 'That did not go through. Check your connection and try again.',
    );
  };
  const R$ = () => S.db.doc('rooms/' + S.code),
    upR = (d) => write(R$(), (r) => r.update(d)).catch(fail);

  /* ---------- online rounds ---------- */
  async function createRoom() {
    let code;
    for (let i = 0; i < 6; i++) {
      code = Array.from({ length: 4 }, () => 'BCDFGHJKLMNPRSTVWXZ'[rnd(19)]).join('');
      if (!(await S.db.doc('rooms/' + code).get()).exists) break;
    }
    await S.db
      .doc('rooms/' + code)
      .set({
        host: S.pid,
        hostName: S.me.name,
        status: 'lobby',
        mode: 'classic',
        pace: 'norm',
        rounds: 0,
        at: Date.now(),
        made: Date.now(),
      });
    return enter(code);
  }
  async function enter(code) {
    code = String(code)
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 4);
    const ref = S.db.doc('rooms/' + code),
      s = await ref.get();
    if (!s.exists) {
      toast('There is no round with the code ' + code + '.');
      return false;
    }
    leaveSubs();
    S.code = code;
    S.R = s.data();
    S.local = null;
    S.browse = null;
    S.pages = {};
    S.T = {};
    S.P = [];
    S.gone = {};
    let seen = false;
    await ref.collection('players').doc(S.pid).set({ name: S.me.name, av: S.me.av, at: Date.now() });
    ss.set('mm-room', code);
    try {
      history.replaceState(null, '', '#room-' + code.toLowerCase());
    } catch {}
    S.room?.presence({ in: code, pid: S.pid }).catch(() => {});
    const dead = (e) => {
      if (S.code === code) {
        fail(e);
        exit(false);
      }
    };
    S.subs.push(
      ref.onSnapshot((q) => {
        if (!q.exists) {
          if (!q.metadata.fromCache && S.code === code) {
            toast('That round has closed.');
            exit(false);
          }
          return;
        }
        onRoom(q.data());
      }, dead),
    );
    S.subs.push(
      ref.collection('players').onSnapshot((q) => {
        const ps = q.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.at - b.at),
          me = ps.some((p) => p.id === S.pid);
        if (me) seen = true;
        else if (seen && !q.metadata.fromCache && S.code === code) {
          toast('The host removed you from the round.');
          exit(false);
          return;
        }
        if (S.P.length && ps.length > S.P.length) sfx.join();
        S.P = ps;
        render();
      }, dead),
    );
    render();
    return true;
  }
  let gid = null,
    unT = null;
  function onRoom(d) {
    const was = S.R;
    S.R = d;
    if (d.gid && d.gid !== gid) {
      gid = d.gid;
      unT?.();
      S.T = {};
      S.pages = {};
      S.browse = null;
      unT = R$()
        .collection('turns')
        .where('g', '==', gid)
        .onSnapshot(
          (q) => {
            S.T = {};
            q.docs.forEach((x) => {
              const t = x.data();
              S.T[t.r + '-' + t.i] = t;
            });
            render();
          },
          () => {},
        );
    }
    const k = d.gid + '/' + d.round;
    if (S.rk !== k) {
      const first = !S.rk || (was?.gid !== d.gid && d.round > 0) || !S.seenLive;
      S.rk = k;
      S.t0 = first
        ? clamp(d.at || 0, Date.now() - secs(d.mode, d.round || 0, d.pace) * 1000, Date.now())
        : Date.now();
      S.allAt = 0;
      S.moved = '';
    }
    S.seenLive = true;
    render();
  }
  const leaveSubs = () => {
    S.subs.forEach((f) => f());
    S.subs = [];
    unT?.();
    unT = null;
    gid = null;
    S.rk = '';
    S.seenLive = false;
  };
  async function exit(clean = true) {
    const code = S.code,
      host = isHost(),
      rest = S.P.filter((p) => p.id !== S.pid);
    leaveSubs();
    S.code = null;
    S.R = null;
    S.browse = null;
    ss.set('mm-room', null);
    try {
      history.replaceState(null, '', '#');
    } catch {}
    S.room?.presence({ in: null, pid: S.pid }).catch(() => {});
    render();
    if (clean && code && S.db) {
      const r = S.db.doc('rooms/' + code);
      try {
        await r.collection('players').doc(S.pid).delete();
        if (host) {
          if (rest.length)
            await r.update({
              host: (rest.find((p) => S.room?.peers().some((q) => q.presence.pid === p.id)) || rest[0]).id,
            });
          else await r.delete();
        }
      } catch {}
    }
  }
  function startGame() {
    const R = S.R,
      ids = S.P.filter((p) => live(p.id) !== false).map((p) => p.id),
      order = shuffle(ids),
      who = {};
    if (ids.length < MODES[R.mode].min) {
      toast(MODES[R.mode].n + ' needs at least ' + MODES[R.mode].min + ' players.');
      return;
    }
    S.P.forEach((p) => (who[p.id] = { name: p.name, av: p.av }));
    sfx.post();
    const old = S.R.gid;
    upR({
      status: 'play',
      gid: uid(),
      order,
      who,
      round: 0,
      total: R.rounds || Math.max(order.length, R.mode === 'flip' ? 4 : 3),
      at: Date.now(),
      rev: { b: 0, s: 0 },
    });
    if (old) clearGame(old);
  }
  async function clearGame(g) {
    try {
      for (const c of ['pages', 'turns']) {
        const q = await R$().collection(c).where('g', '==', g).get();
        for (const d of q.docs) await R$().collection(c).doc(d.id).delete();
      }
    } catch {}
  }
  const myIx = () => S.R.order?.indexOf(S.pid) ?? -1;
  const bookOf = (i, r) => {
    const n = S.R.order.length;
    return (((i - r) % n) + n) % n;
  };
  const pid$ = (b, r) => S.R.gid + '-' + b + '-' + r;
  async function getPage(b, r) {
    const k = pid$(b, r);
    if (S.pages[k]) return S.pages[k];
    for (let t = 0; t < 3; t++) {
      try {
        const s = await R$().collection('pages').doc(k).get();
        if (s.exists) return (S.pages[k] = s.data());
      } catch {}
      if (t < 2) await wait(500);
    }
    return null;
  }
  async function postTurn(page, r) {
    const R = S.R,
      i = myIx(),
      b = bookOf(i, r),
      doc = { g: R.gid, b, r, by: S.pid, ...page };
    await write(R$().collection('pages').doc(pid$(b, r)), (x) => x.set(doc));
    S.pages[pid$(b, r)] = doc;
    await write(
      R$()
        .collection('turns')
        .doc(R.gid + '-' + r + '-' + i),
      (x) => x.set({ g: R.gid, r, i, done: true }),
    );
  }
  const reopen = (r) =>
    write(
      R$()
        .collection('turns')
        .doc(S.R.gid + '-' + r + '-' + myIx()),
      (x) => x.set({ g: S.R.gid, r, i: myIx(), done: false }),
    ).catch(fail);
  const turnDone = (i) => !!S.T[S.R.round + '-' + i]?.done;
  function advance() {
    const R = S.R,
      k = R.gid + '/' + R.round;
    if (S.moved === k) return;
    S.moved = k;
    setTimeout(() => {
      if (S.moved === k) S.moved = '';
    }, 6000);
    upR(
      R.round + 1 < R.total
        ? { round: R.round + 1, at: Date.now() }
        : { status: 'reveal', rev: { b: 0, s: 0 } },
    );
  }
  function tick() {
    if (S.view?.tick) S.view.tick();
    const R = S.R,
      now = Date.now();
    if (!R || !S.code) return;
    for (const p of S.P) {
      if (live(p.id) === false) S.gone[p.id] = S.gone[p.id] || now;
      else delete S.gone[p.id];
    }
    const away = (id, ms) => S.gone[id] && now - S.gone[id] > ms;
    if (
      R.host !== S.pid &&
      (away(R.host, 9000) || (S.room?.connected() && S.P.length && !S.P.some((p) => p.id === R.host))) &&
      !S.claim
    ) {
      const next = S.P.find((p) => p.id !== R.host && !S.gone[p.id]);
      if (next?.id === S.pid) {
        S.claim = 1;
        setTimeout(() => (S.claim = 0), 9000);
        upR({ host: S.pid, hostName: S.me.name });
        toast('The host left, so you are in charge now.');
      }
    }
    if (R.status === 'play') {
      const i = myIx(),
        rank = isHost() ? 0 : i < 0 ? R.order.length + 1 : i + 1,
        all = R.order.every((id, j) => turnDone(j) || away(id, 15000)),
        d = secs(R.mode, R.round, R.pace) * 1000;
      if (all) {
        S.allAt = S.allAt || now;
        if (now - S.allAt > 500 + rank * 3000) advance();
      } else {
        S.allAt = 0;
        if (d && now > S.t0 + d + 5000 + rank * 4000) advance();
      }
    }
  }
  setInterval(tick, 250);

  /* ---------- views ---------- */
  function render() {
    let k, v;
    const L = S.local,
      R = S.R;
    if (L) {
      k = 'L' + L.stage + L.n + '-' + L.r;
      v =
        L.stage === 'setup'
          ? SetupView
          : L.stage === 'pass'
            ? PassView
            : L.stage === 'turn'
              ? LocalTurn
              : RevealView;
    } else if (S.code && R) {
      if (R.status === 'lobby') {
        k = 'lobby' + isHost();
        v = LobbyView;
      } else if (R.status === 'play') {
        if (myIx() < 0) {
          k = 'watch';
          v = WatchView;
        } else {
          k = 't' + R.gid + R.round;
          v = OnlineTurn;
        }
      } else {
        k = 'rev' + R.gid + isHost();
        v = RevealView;
      }
    } else {
      k = 'home';
      v = HomeView;
    }
    if (k !== S.vkey) {
      S.view?.off?.();
      S.vkey = k;
      app.className = '';
      app.innerHTML = '';
      S.view = v() || {};
      scrollTo(0, 0);
    } else S.view.up?.();
  }

  const SCRIB =
    'fill="none" stroke="#241a3d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
  const DUCK = `<svg viewBox="0 0 240 160" ${SCRIB}><path d="M20 138c40 4 150 3 204-1M30 138V86l178 2 2 50" stroke="#1d5fd0"/><path d="M84 84c-4-24 2-40 18-41 18-1 22 14 17 24 18 2 34 0 40-9 3 12-2 24-9 27" fill="#ffe55c"/><path d="M84 54c-14 0-22 4-24 8 8 4 16 4 25 2" fill="#ff8a1f"/><circle cx="97" cy="56" r="3" fill="#241a3d"/><path d="M82 41l42-2M90 40l-2-24 26-2 1 25" fill="#241a3d"/><circle cx="178" cy="72" r="11" fill="#f5b800"/><circle cx="190" cy="54" r="11" fill="#f5b800"/><path d="M96 112c14-12 30 12 46-2" stroke="#4cc552"/></svg>`;
  const PENG = `<svg viewBox="0 0 240 160" ${SCRIB}><path d="M14 142c60-4 150 4 212-2"/><path d="M72 136c-16-40-12-104 18-106 32-2 38 62 24 106z" fill="#241a3d"/><path d="M82 132c-8-30-4-56 10-58 16 0 18 30 10 58z" fill="#fff"/><circle cx="84" cy="50" r="5" fill="#fff" stroke="none"/><circle cx="102" cy="50" r="5" fill="#fff" stroke="none"/><path d="M86 60l8 10 8-11z" fill="#ff8a1f"/><path d="M114 84c16-2 22-10 28-18"/><path d="M140 70l70-24 10 40-76 6z" fill="#ffe55c"/><circle cx="170" cy="74" r="6"/><circle cx="196" cy="66" r="5"/><circle cx="194" cy="80" r="3"/><path d="M78 138l-8 8M104 138l10 8" stroke="#ff8a1f"/></svg>`;

  function HomeView() {
    ground('');
    app.innerHTML = `<section id="home" style="display:grid"><div class="belt"><h1 class="gut">Write it, draw it, guess it, ruin it</h1><div class="row"><div>${PENG}</div><div class="say hand">A duck running a bank</div><div>${DUCK}</div><div class="say hand">Rich bird guards his soup</div><div>${PENG}</div></div><div class="run"></div><div class="legs"></div></div>
<div class="counter gut"><div class="in"><div class="me"><span id="meav"></span><div class="parts"><button data-p="b">Body</button><button data-p="c">Colour</button><button data-p="e">Eyes</button><button data-p="m">Mouth</button><button data-p="h">Hat</button><button data-p="*">Shuffle</button></div></div>
<div class="go"><div><label for="nm">Your name</label><input type="text" id="nm" maxlength="16" autocomplete="off"></div><div class="acts"><button class="btn big" id="mk">Start a round</button><button class="btn big sun" id="loc">Play on this device</button></div><p class="note" id="net"></p></div>
<div class="open"><label class="lab" for="cd">Join with a code</label><form id="jf"><input type="text" id="cd" maxlength="4" placeholder="BLTZ" autocomplete="off" spellcheck="false"><button class="btn white">Join</button></form><div class="lab" id="oh">Open rounds</div><ul id="ol"></ul></div></div></div></section>`;
    const av = () => ($('#meav').innerHTML = stamp(S.me.av, 112));
    av();
    $('#nm').value = S.me.name;
    $('#nm').oninput = (e) => {
      S.me.name = e.target.value.trim().slice(0, 16);
      saveMe();
    };
    $('.parts').onclick = (e) => {
      const p = e.target.dataset.p;
      if (!p) return;
      if (p === '*') S.me.av = newAv();
      else S.me.av = { ...S.me.av, [p]: ix(S.me.av[p] + 1, { b: 6, c: 8 }[p] || 5) };
      saveMe();
      av();
      sfx.next();
    };
    const named = () => {
      if (!S.me.name) {
        S.me.name = pick(NAMES);
        saveMe();
      }
    };
    let busy = false;
    const go = async (f) => {
      if (busy) return;
      busy = true;
      up();
      named();
      try {
        await f();
      } catch (e) {
        S.code = null;
        S.R = null;
        leaveSubs();
        fail(e);
        render();
      }
      busy = false;
      if (S.vkey === 'home') up();
    };
    $('#mk').onclick = () => go(createRoom);
    $('#jf').onsubmit = (e) => {
      e.preventDefault();
      const c = $('#cd').value.trim();
      if (c.length !== 4) {
        toast('Codes are four letters.');
        return;
      }
      go(() => enter(c));
    };
    $('#loc').onclick = () => {
      named();
      S.local = {
        stage: 'setup',
        n: 0,
        r: 0,
        ps: S.lp || [
          { name: S.me.name, av: S.me.av },
          { name: '', av: newAv() },
          { name: '', av: newAv() },
        ],
        mode: 'classic',
        pace: 'norm',
        rounds: 0,
      };
      render();
    };
    $('#ol').onclick = (e) => {
      const b = e.target.closest('[data-r]');
      if (b) go(() => enter(b.dataset.r));
    };
    let was = '';
    function up() {
      const ok = !!S.db;
      $('#mk').disabled = !ok || busy;
      $('#jf button').disabled = !ok || busy;
      $('#net').textContent =
        S.db === undefined
          ? S.slow
            ? 'Online rounds are still connecting. Playing on this device works now.'
            : 'Connecting to the sorting office...'
          : !S.db
            ? 'Online rounds need the game server, which is not answering. You can still play together on this device.'
            : 'Online rounds need 3 or more people. Start one, then send the link.';
      const peers = S.room?.connected() ? S.room.peers() : null,
        cnt = (c) =>
          peers ? new Set(peers.filter((p) => p.presence.in === c).map((p) => p.presence.pid)).size : null;
      const rs = S.rooms.filter((r) => r.at > Date.now() - 3 * 36e5 && (cnt(r.id) ?? 1) > 0).slice(0, 12),
        h = !ok
          ? ''
          : rs
              .map((r) => {
                const n = cnt(r.id);
                return `<li><button data-r="${esc(r.id)}"><b>${esc(r.hostName || 'Someone')}</b><span>${esc(MODES[r.mode]?.n || '')}${n ? ', ' + n + ' in' : ''}</span></button></li>`;
              })
              .join('') ||
            '<li class="note">None right now. Start one and it shows up here for everyone else.</li>';
      if (h !== was) {
        was = h;
        $('#ol').innerHTML = h;
      }
      $('#oh').hidden = $('#ol').hidden = !ok || !muddleNet.listRounds();
    }
    up();
    return { up };
  }

  const MI = {
    classic:
      '<path d="M4 12h30v24H4zM4 12l15 13 15-13"/><path d="M44 24h10M50 19l5 5-5 5"/><path d="M66 12h32v24H66z"/><path d="M70 32l8-10 6 7 4-4 7 7"/><path d="M108 24h10M114 19l5 5-5 5"/>',
    ghost:
      '<path d="M6 34c10-30 22-30 30-8"/><path d="M42 16c8 18 16 20 24 6" opacity=".45"/><path d="M74 30c8-18 18-16 26-4" opacity=".18"/>',
    one: '<path d="M6 34c10-34 22-34 22-12s-16 12-8 2 30-18 34 0 14 12 14-2-12-8-6 4 26 14 48-6"/>',
    copy: '<path d="M6 24q22-24 44 0-22 24-44 0z"/><circle cx="28" cy="24" r="7" fill="#241a3d"/><path d="M70 10h34v28H70z" stroke-dasharray="5 6"/>',
    flip: '<path d="M6 14h26v24H6zM40 11h26v24H40zM74 8h26v24H74z"/><circle cx="14" cy="31" r="3" fill="#241a3d"/><circle cx="53" cy="22" r="3" fill="#241a3d"/><circle cx="93" cy="14" r="3" fill="#241a3d"/>',
    tale: '<path d="M6 12h60M6 22h84M6 32h40"/><path d="M60 38l4-10 34-22 6 8-34 22z"/>',
  };
  const modeUI = (g, ed) =>
    `<h2 style="font-size:26px">Pick a game</h2><div class="modes">${Object.entries(MODES)
      .map(
        ([k, m]) =>
          `<button data-m="${k}" aria-pressed="${g.mode === k}" ${ed ? '' : 'disabled'}><svg viewBox="0 0 124 46" fill="none" stroke="#241a3d" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" preserveAspectRatio="xMinYMid meet">${MI[k]}</svg><b>${m.n}</b>${m.d}</button>`,
      )
      .join('')}</div><div class="opts"><div><span class="lab">Pace</span><div class="seg">${Object.entries(
      PACE,
    )
      .map(
        ([k, p]) =>
          `<button data-pace="${k}" aria-pressed="${g.pace === k}" ${ed ? '' : 'disabled'}>${p[0]}</button>`,
      )
      .join(
        '',
      )}</div></div><div><span class="lab">Turns per envelope</span><div class="seg">${[0, 4, 6, 8, 10].map((n) => `<button data-n="${n}" aria-pressed="${(g.rounds || 0) === n}" ${ed ? '' : 'disabled'}>${n || 'One each'}</button>`).join('')}</div></div></div>`;
  const modeClick = (e, set) => {
    const b = e.target.closest('[data-m],[data-pace],[data-n]');
    if (!b) return;
    const d = b.dataset;
    set(d.m ? { mode: d.m } : d.pace ? { pace: d.pace } : { rounds: +d.n });
  };

  // Touch screens with a share sheet. Desktop browsers that have one too still copy, which people expect there.
  const sharing = () => !!navigator.share && matchMedia('(pointer: coarse)').matches;
  const inviteLink = () => location.origin + location.pathname + '#room-' + S.code.toLowerCase();
  function LobbyView() {
    ground('');
    const host = isHost();
    app.innerHTML = `<div class="gut"><div class="two"><section><div class="codebox"><div><div class="lab">Round code</div><div class="fat">${esc(S.code)}</div></div><button class="btn blue" id="cp">${sharing() ? 'Send invite link' : 'Copy invite link'}</button></div><p class="note" style="margin-top:12px">Send the link to your friends, or have them open this site and type the code.</p><ul class="crew"></ul></section><section class="card"><div id="mo"></div><div class="foot">${host ? '<button class="btn big" id="st">Send it off</button>' : '<b>Waiting for the host to start.</b>'}<button class="link" id="lv">Leave round</button></div><p class="note" id="why" style="margin-top:12px"></p></section></div></div>`;
    $('#cp').onclick = () => {
      const no = () => toast('Copying is blocked here. The code is ' + S.code + '.');
      const copy = () =>
        navigator.clipboard
          ? navigator.clipboard.writeText(inviteLink()).then(() => toast('Link copied.'), no)
          : no();
      // Phones and tablets get their own share sheet, so the link goes straight into a chat.
      if (sharing())
        navigator
          .share({ title: 'Muddle Mail', text: `Come and play Muddle Mail. The code is ${S.code}.`, url: inviteLink() })
          .catch((e) => e?.name !== 'AbortError' && copy());
      else copy();
    };
    $('#lv').onclick = () => exit();
    if (host) {
      $('#st').onclick = startGame;
      $('#mo').onclick = (e) => modeClick(e, (d) => upR(d));
    }
    $('.crew').onclick = (e) => {
      const b = e.target.closest('[data-x]');
      if (b) R$().collection('players').doc(b.dataset.x).delete().catch(fail);
    };
    let a = '',
      b = '';
    const up = () => {
      const R = S.R,
        h =
          S.P.map(
            (p) =>
              `<li class="${live(p.id) === false ? 'away' : ''}">${stamp(p.av, 74)}<span>${esc(p.name)}</span>${p.id === R.host ? '<span class="tag">Host</span>' : p.id === S.pid ? '<span class="tag">You</span>' : host ? `<button class="link x" data-x="${esc(p.id)}">Remove</button>` : ''}</li>`,
          ).join('') +
          '<li aria-hidden="true"><span class="slot"></span></li>'.repeat(Math.max(0, 8 - S.P.length));
      if (h !== a) $('.crew').innerHTML = a = h;
      const m = modeUI(R, host);
      if (m !== b) $('#mo').innerHTML = b = m;
      const n = S.P.filter((p) => live(p.id) !== false).length,
        need = (MODES[R.mode]?.min || 3) - n;
      if (host) $('#st').disabled = need > 0;
      $('#why').textContent =
        need > 0
          ? `${MODES[R.mode].n} needs ${need} more ${need > 1 ? 'players' : 'player'}.`
          : `${n} players ready.`;
    };
    up();
    return {
      up,
      tick: () => {
        if (Date.now() % 2000 < 260) up();
      },
    };
  }

  function SetupView() {
    ground('');
    const L = S.local;
    app.innerHTML = `<div class="gut"><div class="two"><section class="card"><h2 style="font-size:30px">Who is playing?</h2><p class="note" style="margin-top:6px">One envelope goes round the group. Pass the device along when it tells you to.</p><div class="names"></div><button class="btn white" id="ad">Add a player</button></section><section class="card"><div id="mo"></div><div class="foot"><button class="btn big" id="st">Send it off</button><button class="link" id="bk">Back</button></div></section></div></div>`;
    const list = () => {
      $('.names').innerHTML = L.ps
        .map(
          (p, i) =>
            `<div><button class="stampb" data-a="${i}" aria-label="Change stamp">${stamp(p.av, 40)}</button><input type="text" data-i="${i}" id="pn${i}" maxlength="16" value="${esc(p.name)}" placeholder="Player ${i + 1}" aria-label="Name of player ${i + 1}" autocomplete="off">${L.ps.length > 2 ? `<button class="link" data-d="${i}">Remove</button>` : ''}</div>`,
        )
        .join('');
      $('#ad').disabled = L.ps.length > 11;
    };
    const mo = () => ($('#mo').innerHTML = modeUI(L, true));
    list();
    mo();
    $('.names').oninput = (e) => {
      if (e.target.dataset.i) L.ps[+e.target.dataset.i].name = e.target.value.slice(0, 16);
    };
    $('.names').onclick = (e) => {
      const q = e.target.closest('[data-a],[data-d]');
      if (!q) return;
      if (q.dataset.d) L.ps.splice(+q.dataset.d, 1);
      else L.ps[+q.dataset.a].av = newAv();
      list();
    };
    $('#ad').onclick = () => {
      L.ps.push({ name: '', av: newAv() });
      list();
      $('#pn' + (L.ps.length - 1)).focus();
    };
    $('#mo').onclick = (e) =>
      modeClick(e, (d) => {
        Object.assign(L, d);
        mo();
      });
    $('#bk').onclick = () => {
      S.local = null;
      render();
    };
    $('#st').onclick = () => {
      const m = MODES[L.mode];
      if (L.ps.length < m.min) {
        toast(m.n + ' needs at least ' + m.min + ' players.');
        return;
      }
      L.ps.forEach((p, i) => (p.name = p.name.trim() || 'Player ' + (i + 1)));
      S.lp = L.ps;
      newLocal(0);
    };
  }
  function newLocal(first) {
    const L = S.local;
    S.browse = null;
    L.n++;
    L.first = first;
    L.r = 0;
    L.total = L.rounds || Math.max(L.ps.length, L.mode === 'flip' ? 4 : 3);
    L.pages = [];
    L.stage = 'pass';
    L.rev = { b: 0, s: 0 };
    L.gid = uid();
    sfx.post();
    render();
  }
  const lWho = (r) => S.local.ps[(S.local.first + r) % S.local.ps.length];
  function PassView() {
    ground(S.local.r ? 'guess' : '');
    const L = S.local,
      p = lWho(L.r);
    app.innerHTML = `<div class="mid gut">${stamp(p.av, 150)}<h2>Hand it to ${esc(p.name)}</h2><p>${L.r ? 'Everyone else, look away. Only ' + esc(p.name) + ' should see what is inside.' : esc(p.name) + ' starts this envelope. Keep it secret.'}</p><button class="btn big" id="ok">I am ${esc(p.name)}, open it</button><button class="link" id="qt">End this game</button></div>`;
    $('#ok').onclick = () => {
      L.stage = 'turn';
      L.t0 = Date.now();
      render();
    };
    $('#qt').onclick = () => {
      L.stage = 'setup';
      render();
    };
  }
  function LocalTurn() {
    const L = S.local;
    return TurnView({
      key: L.gid + L.r,
      mode: L.mode,
      r: L.r,
      total: L.total,
      dur: secs(L.mode, L.r, L.pace),
      t0: () => L.t0,
      prev: async () => L.pages[L.r - 1] || null,
      post: async (p) => {
        L.pages[L.r] = { ...p, by: lWho(L.r) };
        L.r++;
        L.stage = L.r < L.total ? 'pass' : 'reveal';
        sfx.post();
        render();
      },
    });
  }
  function OnlineTurn() {
    const R = S.R,
      r = R.round,
      i = myIx();
    return TurnView({
      key: R.gid + r,
      mode: R.mode,
      r,
      total: R.total,
      dur: secs(R.mode, r, R.pace),
      t0: () => S.t0,
      online: true,
      prev: () => (r ? getPage(bookOf(i, r), r - 1) : Promise.resolve(null)),
      post: (p) => postTurn(p, r),
      reopen: () => reopen(r),
    });
  }

  function TurnView(o) {
    const kind = kindOf(o.mode, o.r),
      look = kind === 'text' && o.r && o.mode !== 'tale',
      dk = 'mm-d' + o.key,
      draft = ss.get(dk);
    let pad = null,
      sent = false,
      posting = false,
      prev = null,
      ready = !o.r,
      fired = false,
      peekEnd = 0,
      last = 99;
    ground(kind === 'draw' ? 'draw' : look ? 'guess' : '');
    app.innerHTML = `<div id="turn" class="gut" data-kind="${kind}"><div class="status"><div class="pips"><span>Turn ${o.r + 1} of ${o.total}</span>${Array.from({ length: o.total }, (_, i) => `<i class="${i <= o.r ? 'on' : ''}"></i>`).join('')}</div><div class="ask"></div>${o.dur ? '<div class="dial"><b></b></div>' : '<span style="width:58px"></span>'}</div><div id="work" style="display:grid"></div><div class="bar"></div></div>`;
    const ask = $('.ask'),
      work = $('#work'),
      bar = $('.bar'),
      say = (s, b, hand) =>
        (ask.innerHTML = `${s ? `<small>${s}</small>` : ''}${b ? `<strong class="${hand ? 'hand' : 'fat'}">${esc(b)}</strong>` : ''}`);
    const who = () =>
      o.online
        ? `<div class="who">${S.R.order.map((id, i) => `<span class="${turnDone(i) ? 'ok' : ''}" title="${esc(S.R.who?.[id]?.name)}">${stamp(S.R.who?.[id]?.av, 34)}</span>`).join('')}</div>`
        : '';
    const fallback = () =>
      (o.mode === 'tale' ? TALES : IDEAS)[
        hash(o.key + (o.online ? bookOf(myIx(), o.r) : '')) % (o.mode === 'tale' ? TALES : IDEAS).length
      ];
    const page = () =>
      kind === 'draw'
        ? { type: 'draw', ops: packOps(pad.ops) }
        : { type: 'text', text: $('#tx').value.trim().slice(0, 140) || (o.r ? '' : fallback()) };
    async function post(auto) {
      if (sent || posting || (kind === 'draw' && !pad)) return;
      if (!auto) {
        if (kind === 'text' && !$('#tx').value.trim()) {
          toast('Write something first.');
          $('#tx').focus();
          return;
        }
        if (kind === 'draw' && !pad.ops.length) {
          toast('The paper is still blank.');
          return;
        }
      }
      posting = true;
      pad?.lock(true);
      $('#dn').disabled = true;
      try {
        await o.post(page());
        sent = true;
        if (o.online) {
          sfx.post();
          sealed(true);
        }
      } catch (e) {
        fail(e);
        pad?.lock(false);
        if ($('#dn')) $('#dn').disabled = false;
        fired = false;
      }
      posting = false;
    }
    function sealed(v) {
      $('#seal')?.remove();
      pad?.lock(v);
      if (kind === 'text') $('#tx').readOnly = v;
      $('#dn').disabled = v;
      if (v) {
        const d = document.createElement('div');
        d.id = 'seal';
        d.className = 'over';
        d.innerHTML =
          '<h2>Sealed and sent</h2><p class="note">Waiting for the others to finish.</p><button class="btn white" id="un">Change it</button>';
        (kind === 'draw' ? $('.paper') : $('.letter')).append(d);
        if (kind === 'text') {
          $('.letter').style.position = 'relative';
        }
        $('#un').onclick = () => {
          sent = false;
          sealed(false);
          o.reopen();
        };
      }
    }
    const doneB = '<button class="btn big ' + (kind === 'draw' ? 'sun' : '') + '" id="dn">Done</button>',
      hostB = o.online ? '<span id="hw"></span>' : '';
    async function build() {
      if (o.r) {
        prev = await o.prev();
        if (!document.body.contains(work)) return;
        ready = true;
      }
      if (kind === 'text') {
        let top = '';
        if (look) top = '<div class="seen"><canvas width="960" height="600"></canvas></div>';
        else if (o.r)
          top = `<p class="hand" style="font-size:30px;text-align:center">"...${esc(prev?.text || fallback())}"</p>`;
        if (look) say('', 'What on earth is this?');
        else if (o.r) say('This is all you get to see', 'What happens next?');
        else say('', '' + (o.mode === 'tale' ? 'Start a story' : 'Write a silly sentence'));
        work.innerHTML = `<div class="write${top ? ' pair' : ''}">${top}<div class="letter"><textarea id="tx" maxlength="140" rows="2" aria-label="Your sentence" placeholder="${esc(look ? 'I think it is...' : o.r ? 'And then...' : fallback())}"></textarea><div class="line">${o.r ? '<span class="note" id="ct"></span>' : '<button class="btn white" id="di">Give me an idea</button>'}${doneB}</div></div></div>`;
        const tx = $('#tx');
        tx.value = typeof draft === 'string' ? draft : '';
        tx.oninput = () => ss.set(dk, tx.value);
        tx.onkeydown = (e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            post();
          }
        };
        if (innerWidth > 700) tx.focus();
        if ($('#di'))
          $('#di').onclick = () => {
            tx.value = pick(o.mode === 'tale' ? TALES : IDEAS);
            ss.set(dk, tx.value);
          };
        if (look) {
          const ops = await readOps(prev?.ops);
          const c = $('.seen canvas');
          if (!c) return;
          if (ops.length) paintAll(c.getContext('2d', { willReadFrequently: true }), ops);
          else
            c.insertAdjacentHTML(
              'afterend',
              '<div class="over"><h2>It arrived blank</h2><p>Lost in the post. Guess anyway.</p></div>',
            );
        }
        bar.innerHTML = `<div class="mates">${who()}${hostB}</div>`;
      } else {
        const back = o.mode === 'flip' && o.r ? await readOps(prev?.ops) : null,
          peek = o.mode === 'copy' && o.r ? await readOps(prev?.ops) : null;
        if (!document.body.contains(work)) return;
        if (o.mode === 'copy')
          say(o.r ? 'From memory' : '', o.r ? 'Redraw what you saw' : 'Draw anything you like');
        else if (o.mode === 'flip')
          say(
            o.r ? 'The last frame shows through the paper' : '',
            o.r ? 'Draw the next frame' : 'Draw the first frame',
          );
        else
          say(
            prev?.text ? 'Draw this' : 'This one got lost, so here is a spare',
            prev?.text || fallback(),
            true,
          );
        work.innerHTML = `<div class="draw"><div class="side"><div class="pal">${COL.map((c) => `<button data-c="${c}" style="background:${c}" aria-label="Colour ${c}"></button>`).join('')}<label title="Any colour"><input type="color" aria-label="Pick any colour" value="#ff7a59"></label></div></div><div class="stage"><div class="paper">${back ? '<canvas class="under" width="960" height="600"></canvas>' : ''}<canvas class="view" width="960" height="600"></canvas></div></div><div class="side"><div class="tools">${['p', 'e', 'f', 'l', 'r', 'R', 'o', 'O', 'u', 'y'].map((t) => `<button data-t="${t}" aria-label="${TN[t]}" title="${TN[t]}">${icon(t)}</button>`).join('')}</div></div></div>`;
        // The groups are invisible (display: contents) except on phones held sideways, where they become side columns.
        bar.innerHTML = `<div class="brush"><div class="sizes">${SIZES.map((w) => `<button data-w="${w}" aria-label="Brush size ${w}"><i style="width:${5 + w * 0.4}px;height:${5 + w * 0.4}px"></i></button>`).join('')}</div><label class="op"><span>Opacity</span><input type="range" min="10" max="100" value="${brush.a * 100}" aria-label="Opacity"></label></div><div class="acts"><button class="btn white" id="cl">Clear</button>${back ? '<button class="btn white" id="tr">Trace last frame</button>' : ''}${doneB}</div><div class="mates">${who()}${hostB}</div>`;
        if (back) paintAll($('.under').getContext('2d', { willReadFrequently: true }), back);
        const ops = Array.isArray(draft) ? await readOps(draft) : [];
        pad = Pad($('#turn'), {
          ops,
          ghost: o.mode === 'ghost',
          single: o.mode === 'one',
          change: (a) => {
            const s = JSON.stringify(a, (k, v) => (k === 'im' ? undefined : v));
            if (s.length < 4e5) ss.set(dk, JSON.parse(s));
          },
        });
        $('#cl').onclick = () => {
          if (o.mode === 'one') {
            if (pad.ops.length) $('[data-t=u]').click();
          } else pad.clear();
        };
        if ($('#tr')) $('#tr').onclick = () => pad.load(back.map((x) => ({ ...x })));
        if (peek && !draft) {
          if (peek.length) {
            const d = document.createElement('div');
            d.className = 'over peek';
            d.innerHTML = '<canvas width="960" height="600"></canvas><b></b>';
            $('.paper').append(d);
            paintAll($('canvas', d).getContext('2d', { willReadFrequently: true }), peek);
            peekEnd = Date.now() + 8000;
            pad.lock(true);
            say('It vanishes in a moment', 'Remember this');
          } else toast('That drawing arrived blank. Draw anything you like.');
        }
      }
      $('#dn').onclick = () => post();
      if (o.online && turnDone(myIx())) {
        sent = true;
        sealed(true);
      }
      up();
    }
    let hb = '';
    function up() {
      if (!o.online || !ready) return;
      const w = $('.who');
      if (w) {
        const n = who();
        if (w.outerHTML !== n) w.outerHTML = n;
      }
      const hw = $('#hw');
      if (hw) {
        const some = S.R.order.some((_, i) => turnDone(i)),
          h =
            isHost() && sent && some ? '<button class="btn blue" id="mv">Move on without them</button>' : '';
        if (h !== hb) {
          hb = h;
          hw.innerHTML = h;
          if (h)
            $('#mv').onclick = async () => {
              if (
                await confirmBox(
                  'Move on now?',
                  'Anyone still working loses what they have not sent.',
                  'Move on',
                )
              )
                advance();
            };
        }
      }
    }
    build();
    return {
      up,
      tick() {
        if (peekEnd) {
          const l = Math.ceil((peekEnd - Date.now()) / 1000);
          if (l <= 0) {
            peekEnd = 0;
            $('.peek')?.remove();
            pad.lock(false);
            say('From memory', 'Redraw what you saw');
          } else if ($('.peek b')) $('.peek b').textContent = l;
        }
        if (!o.dur) return;
        const l = Math.max(0, o.t0() + o.dur * 1000 - Date.now()) / 1000,
          d = $('.dial'),
          n = Math.ceil(l);
        if (!d) return;
        d.style.setProperty('--p', l / o.dur);
        $('b', d).textContent = n;
        d.classList.toggle('hot', n <= 10 && !sent);
        if (n < last && n <= 10 && n > 0 && !sent) sfx.tick();
        last = n;
        if (l <= 0 && !fired && ready && (pad || (kind === 'text' && $('#tx')))) {
          fired = true;
          post(true);
        }
      },
      off() {
        pad?.off();
      },
    };
  }

  function WatchView() {
    ground('guess');
    app.innerHTML = `<div class="mid gut"><h2>A round is on its way round</h2><p id="ws"></p><button class="link" id="lv">Leave</button></div>`;
    $('#lv').onclick = () => exit();
    const up = () =>
      ($('#ws').textContent =
        `They are on turn ${S.R.round + 1} of ${S.R.total}. You will see the envelopes opened, and you are in for the next game.`);
    up();
    return { up };
  }

  /* ---------- reveal ---------- */
  const ENV = `<svg viewBox="0 0 340 220"><rect x="6" y="20" width="328" height="194" rx="12" fill="#fff" stroke="#241a3d" stroke-width="5"/><path d="M8 30l162 108L332 30" fill="#ffe9ae" stroke="#241a3d" stroke-width="5" stroke-linejoin="round"/><g transform="translate(170 132)"><circle r="30" fill="#d92c24" stroke="#241a3d" stroke-width="5"/><path d="M-11 4l8 8 15-19" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
  const RX = [
    ['HA!', '#d92c24'],
    ['WOW', '#1d5fd0'],
    ['HUH?', '#7a3fc4'],
    ['AWW', '#0f7a52'],
  ];
  function RevealView() {
    ground('reveal');
    const L = S.local,
      src = L
        ? {
            mode: L.mode,
            total: L.total,
            gid: L.gid,
            n: 1,
            title: () => L.ps[L.first % L.ps.length],
            get: async (b, r) => L.pages[r] || null,
            by: (p) => p?.by,
            rev: () => L.rev,
            set: (v) => {
              L.rev = v;
              up();
            },
            drive: () => true,
          }
        : {
            mode: S.R.mode,
            total: S.R.total,
            gid: S.R.gid,
            n: S.R.order.length,
            title: (b) => S.R.who?.[S.R.order[b]] || {},
            get: getPage,
            by: (p, b, r) => S.R.who?.[S.R.order[(b + r) % S.R.order.length]] || {},
            rev: () => S.R.rev || { b: 0, s: 0 },
            set: (v) => upR({ rev: v }),
            drive: () => isHost() || !S.room,
          };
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
    const cur = () => {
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
        return `<li class="${c.b === b ? 'now' : b < v.b ? 'done' : ''}"><button data-b="${b}" ${end ? '' : 'disabled'}>${stamp(t.av, 34)}<span>${esc(t.name || 'Someone')}</span></button></li>`;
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
        const on = (i, f) => {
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
    async function paintFeed(c) {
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
        else if (!c.s)
          feed.innerHTML = `<div class="env">${ENV}<h2>${esc(src.title(c.b).name || 'Someone')}'s envelope</h2></div>`;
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
        } else
          while (cnt < c.s) {
            const r = cnt++,
              p = await src.get(c.b, r);
            if (!feed.isConnected) return;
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
    const put = (w, right, html) => {
      const d = document.createElement('article');
      d.className = 'pg' + (right ? ' r' : '');
      d.innerHTML = `${stamp(w.av)}<div class="body"><div class="by">${esc(w.name || 'Someone')}</div>${html}</div>`;
      feed.append(d);
      feed.scrollTop = feed.scrollHeight;
      return d;
    };
    async function add(p, b, r, anim) {
      const w = src.by(p, b, r) || {};
      if (kindOf(src.mode, r) === 'draw') {
        const ops = await readOps(p?.ops),
          d = put(
            w,
            src.mode === 'copy' ? r % 2 : 1,
            `<div class="pic">${ops.length ? '<canvas width="960" height="600"></canvas>' : '<div class="lost">Nothing but blank paper arrived</div>'}</div>`,
          );
        const c = $('canvas', d);
        if (c) {
          if (anim) {
            sfx.next();
            await replay(c, ops);
          } else paintAll(c.getContext('2d', { willReadFrequently: true }), ops);
        }
      } else {
        put(
          w,
          src.mode === 'tale' && r % 2,
          p?.text ? `<div class="say hand">${esc(p.text)}</div>` : '<div class="say">Lost for words</div>',
        );
        if (anim) sfx.next();
      }
    }
    const frames = async (b) => {
      const a = [];
      for (let r = 0; r < src.total; r++) {
        const p = await src.get(b, r),
          ops = await readOps(p?.ops),
          c = mk();
        paintAll(c.getContext('2d', { willReadFrequently: true }), ops);
        a.push({ c, w: src.by(p, b, r) || {} });
      }
      return a;
    };
    async function flip(b) {
      const fs = await frames(b),
        my = seq;
      if (!feed.isConnected) return;
      const d = document.createElement('div');
      d.className = 'env';
      d.innerHTML = `<div class="pg" style="width:min(680px,78vw)"><div class="body"><div class="pic" style="width:100%"><canvas width="960" height="600"></canvas></div></div></div><p><b></b></p><label class="op">Speed<input type="range" min="1" max="12" value="4" aria-label="Frames per second"></label>`;
      feed.append(d);
      const g = $('canvas', d).getContext('2d'),
        sp = $('input', d);
      let i = 0;
      const run = () => {
        clearInterval(flipT);
        flipT = setInterval(() => {
          if (my !== seq || !d.isConnected) return clearInterval(flipT);
          const f = fs[i++ % fs.length];
          g.clearRect(0, 0, W, H);
          g.drawImage(f.c, 0, 0);
          $('b', d).textContent = `Frame ${((i - 1) % fs.length) + 1} by ${f.w.name || 'Someone'}`;
        }, 1000 / sp.value);
      };
      sp.oninput = run;
      run();
    }
    async function save(asGif) {
      const b = S.browse ?? 0;
      if (!S.dl) {
        toast('Saving files is not available in this view.');
        return;
      }
      const btn = $(asGif ? '#gf' : '#sv');
      btn.disabled = true;
      try {
        let blob,
          nm = 'muddle-mail-' + (src.title(b).name || 'envelope').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        if (asGif) {
          const fs = await frames(b);
          const px = fs.map((f) => {
            const c = mk(640, 400),
              g = c.getContext('2d', { willReadFrequently: true });
            g.fillStyle = '#fff';
            g.fillRect(0, 0, 640, 400);
            g.drawImage(f.c, 0, 0, 640, 400);
            return g.getImageData(0, 0, 640, 400).data;
          });
          blob = new Blob([gif(px, 640, 400, 25)], { type: 'image/gif' });
          nm += '.gif';
        } else {
          blob = await strip(b);
          nm += '.png';
        }
        await S.dl.save({ filename: nm, data: blob });
        toast('Saved.');
      } catch (e) {
        if (e?.code !== 'declined') toast('That could not be saved here.');
      }
      if (btn.isConnected) btn.disabled = false;
    }
    async function strip(b) {
      const rows = [];
      for (let r = 0; r < src.total; r++) {
        const p = await src.get(b, r);
        rows.push({ p, w: src.by(p, b, r) || {}, d: kindOf(src.mode, r) === 'draw' });
      }
      const m = mk(10, 10).getContext('2d'),
        wrap = (t) => {
          m.font = '44px "Gochi Hand",cursive';
          const o = [''];
          for (const x of t.split(' ')) {
            if (m.measureText(o[o.length - 1] + ' ' + x).width > 760) o.push(x);
            else o[o.length - 1] += (o[o.length - 1] ? ' ' : '') + x;
          }
          return o;
        };
      rows.forEach((r) => {
        r.l = r.d ? null : wrap(r.p?.text || '(lost for words)');
        r.h = r.d ? 590 : r.l.length * 52 + 90;
      });
      const c = mk(
          900,
          rows.reduce((s, r) => s + r.h, 150),
        ),
        g = c.getContext('2d');
      g.fillStyle = '#ffc629';
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#241a3d';
      g.font = '54px "Bagel Fat One",sans-serif';
      g.fillText('Muddle Mail', 50, 90);
      let y = 130;
      for (const r of rows) {
        g.fillStyle = '#241a3d';
        g.font = '800 24px Figtree,sans-serif';
        g.fillText(r.w.name || 'Someone', 50, y + 24);
        if (r.d) {
          g.fillStyle = '#fff';
          g.fillRect(50, y + 38, 800, 500);
          const t = mk();
          paintAll(t.getContext('2d', { willReadFrequently: true }), await readOps(r.p?.ops));
          g.drawImage(t, 50, y + 38, 800, 500);
          g.lineWidth = 4;
          g.strokeStyle = '#241a3d';
          g.strokeRect(50, y + 38, 800, 500);
        } else {
          g.font = '44px "Gochi Hand",cursive';
          r.l.forEach((s, i) => g.fillText(s, 50, y + 76 + i * 52));
        }
        y += r.h;
      }
      return new Promise((q) => c.toBlob(q, 'image/png'));
    }
    const ink = (i, x, y, a) => {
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
      const i = e.target.dataset.x;
      if (i == null) return;
      const m = { code: S.code, i: +i, x: rnd(72), y: 8 + rnd(64), a: rnd(40) - 20 };
      ink(m.i, m.x, m.y, m.a);
      if (!L) S.room?.emit('ink', m).catch(() => {});
    };
    pile.onclick = (e) => {
      const b = e.target.closest('[data-b]');
      if (b && !b.disabled) {
        S.browse = +b.dataset.b;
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

  /* ---------- gif ---------- */
  function gif(fr, w, h, delay) {
    const m = new Map(),
      key = (d, i) => ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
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
      near = new Map();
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
      u16 = (n) => o.push(n & 255, n >> 8);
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
      const out = [];
      let bits = 0,
        nb = 0,
        size = 9,
        next = 258,
        dict = new Map();
      const emit = (c) => {
        bits |= c << nb;
        nb += size;
        while (nb >= 8) {
          out.push(bits & 255);
          bits >>= 8;
          nb -= 8;
        }
      };
      emit(256);
      let p = near.get(key(d, 0));
      for (let i = 4; i < d.length; i += 4) {
        const q = near.get(key(d, i)),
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

  /* ---------- boot ---------- */
  $('#help').onclick = () => $('#how').showModal();
  $('#mute').onclick = () => {
    quiet = !quiet;
    ls.set('mm-quiet', quiet);
    drawMute();
    sfx.join();
  };
  drawMute();
  $('#logo').onclick = async () => {
    if (S.vkey === 'home') return;
    const mid = S.R?.status === 'play' || (S.local && S.local.stage !== 'setup');
    if (mid && !(await confirmBox('Leave this game?', 'The others carry on without you.', 'Leave'))) return;
    if (S.local) {
      S.local = null;
      render();
    } else exit();
  };
  const use = (n) => muddleNet.use(n).catch(() => null);
  const hashCode = () => (location.hash.match(/^#room-([a-z]{4})$/i) || [])[1];
  async function connect() {
    const slow = setTimeout(() => {
      S.slow = true;
      if (S.vkey === 'home') S.view.up();
    }, 10000);
    use('downloads').then((d) => (S.dl = d));
    use('room').then((r) => {
      if (!r) return;
      S.room = r;
      if (S.code) r.presence({ in: S.code, pid: S.pid }).catch(() => {});
      r.onPeers(
        () => {
          if (/^(home|lobby)/.test(S.vkey)) S.view.up?.();
        },
        () => {
          S.room = null;
          if (S.vkey) render();
        },
      );
      r.on(
        'ink',
        (m) => {
          const d = m.data || {};
          if (!m.sameTab && d.code === S.code && S.view?.ink)
            S.view.ink(Number(d.i), Number(d.x) || 0, Number(d.y) || 0, Number(d.a) || 0);
        },
        () => {},
      );
    });
    const db = await use('db');
    clearTimeout(slow);
    S.db = db;
    if (db) {
      if (muddleNet.listRounds())
        db.collection('rooms')
          .where('status', '==', 'lobby')
          .onSnapshot(
            (q) => {
              S.rooms = q.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.at - a.at);
              if (S.vkey === 'home') S.view.up();
            },
            () => {},
          );
      const c = hashCode() || ss.get('mm-room');
      if (c && !S.local) {
        try {
          await enter(c);
        } catch (e) {
          S.code = null;
          S.R = null;
          leaveSubs();
          fail(e);
        }
      }
    }
    render();
    if (S.vkey === 'home') S.view.up();
  }
  addEventListener('hashchange', () => {
    const c = hashCode();
    if (c && S.db && !S.local && c.toUpperCase() !== S.code) enter(c).catch(fail);
  });
  render();
  connect();
}

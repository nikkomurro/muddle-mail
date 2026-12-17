// A turn: writing a sentence, describing a drawing, or drawing. The same screen serves online rounds and one device.
import { MAX_TEXT } from '../../shared/limits.ts';
import { opsJson } from '../../shared/ops.ts';
import { kindOf, secs, spare } from '../../shared/rules.ts';
import type { ModeKey, PageContent } from '../../shared/types.ts';
import { pick } from '../../shared/util.ts';
import { IDEAS, TALES } from '../../shared/words.ts';
import { $, app, confirmBox, ground, toast } from '../dom.ts';
import { COL, SIZES, packOps, paintAll, readOps, type PaintOp } from '../draw/engine.ts';
import { Pad, TN, brush, icon } from '../draw/pad.ts';
import { esc } from '../html.ts';
import { advance, bookOf, getPage, myIx, postTurn, reopen, turnDone } from '../online.ts';
import { sfx } from '../sound.ts';
import { stamp } from '../stamp.ts';
import { S, fail, isHost, type View } from '../state.ts';
import { ss } from '../storage.ts';

/** The page a turn answers. It was made by another player, so either part may be missing. */
type Seen = { text?: string; ops?: string };

/** What a turn needs to know, from an online round or from a game on one device. */
type TurnSource = {
  /** Different for every turn of every game. Drafts are kept under it. */
  key: string;
  mode: ModeKey;
  r: number;
  total: number;
  /** Seconds allowed, or 0 for no timer. */
  dur: number;
  t0: () => number;
  online?: boolean;
  /** The page this turn answers. */
  prev: () => Promise<Seen | null>;
  post: (p: PageContent) => Promise<void>;
  /** Online only: take back what was sent, to change it. */
  reopen?: () => void;
};

export function OnlineTurn() {
  const R = S.R!,
    r = R.round!,
    i = myIx();
  return TurnView({
    key: R.gid! + r,
    mode: R.mode,
    r,
    total: R.total!,
    dur: secs(R.mode, r, R.pace),
    t0: () => S.t0,
    online: true,
    prev: () => (r ? getPage(bookOf(i, r), r - 1) : Promise.resolve(null)),
    post: (p) => postTurn(p, r),
    reopen: () => reopen(r),
  });
}

export function TurnView(o: TurnSource): View {
  const kind = kindOf(o.mode, o.r),
    look = kind === 'text' && o.r && o.mode !== 'tale',
    dk = 'mm-d' + o.key,
    draft = ss.get(dk);
  let pad: Pad | null = null,
    sent = false,
    posting = false,
    prev: Seen | null = null,
    ready = !o.r,
    fired = false,
    peekEnd = 0,
    last = 99;
  ground(kind === 'draw' ? 'draw' : look ? 'guess' : '');
  app.innerHTML = `<div id="turn" class="gut" data-kind="${kind}"><div class="status"><div class="pips"><span>Turn ${o.r + 1} of ${o.total}</span>${Array.from({ length: o.total }, (_, i) => `<i class="${i <= o.r ? 'on' : ''}"></i>`).join('')}</div><div class="ask"></div>${o.dur ? '<div class="dial"><b></b></div>' : '<span style="width:58px"></span>'}</div><div id="work" style="display:grid"></div><div class="bar"></div></div>`;
  const ask = $('.ask'),
    work = $('#work'),
    bar = $('.bar'),
    say = (s: string, b: string, hand?: boolean) =>
      (ask.innerHTML = `${s ? `<small>${s}</small>` : ''}${b ? `<strong class="${hand ? 'hand' : 'fat'}">${esc(b)}</strong>` : ''}`);
  const who = () =>
    o.online
      ? `<div class="who">${S.R!.order!.map((id, i) => `<span class="${turnDone(i) ? 'ok' : ''}" title="${esc(S.R!.who?.[id]?.name)}">${stamp(S.R!.who?.[id], 34)}</span>`).join('')}</div>`
      : '';
  // A prompt for when there is nothing to go on. Everyone holding this envelope gets the same one.
  const fallback = () =>
    spare(o.mode === 'tale' ? TALES : IDEAS, o.key + (o.online ? bookOf(myIx(), o.r) : ''));
  const tx = () => $<HTMLTextAreaElement>('#tx');
  const page = (): PageContent =>
    kind === 'draw'
      ? { type: 'draw', ops: packOps(pad!.ops) }
      : { type: 'text', text: tx().value.trim().slice(0, MAX_TEXT) || (o.r ? '' : fallback()) };
  async function post(auto?: boolean) {
    if (sent || posting || (kind === 'draw' && !pad)) return;
    if (!auto) {
      if (kind === 'text' && !tx().value.trim()) {
        toast('Write something first.');
        tx().focus();
        return;
      }
      if (kind === 'draw' && !pad!.ops.length) {
        toast('The paper is still blank.');
        return;
      }
    }
    posting = true;
    pad?.lock(true);
    $<HTMLButtonElement>('#dn').disabled = true;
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
      if ($('#dn')) $<HTMLButtonElement>('#dn').disabled = false;
      fired = false;
    }
    posting = false;
  }
  // The "Posted" card over a finished turn, with a way to take it back.
  function sealed(v: boolean) {
    $('#seal')?.remove();
    pad?.lock(v);
    if (kind === 'text') tx().readOnly = v;
    $<HTMLButtonElement>('#dn').disabled = v;
    if (v) {
      const d = document.createElement('div');
      d.id = 'seal';
      d.className = 'over';
      d.innerHTML =
        '<h2 class="posted">Posted</h2><p class="note">Waiting for the others to finish.</p><button class="btn white" id="un">Change it</button>';
      (kind === 'draw' ? $('.paper') : $('.letter')).append(d);
      if (kind === 'text') {
        $('.letter').style.position = 'relative';
      }
      $('#un').onclick = () => {
        sent = false;
        sealed(false);
        o.reopen!();
      };
    }
  }
  const doneB = '<button class="btn big" id="dn">Send it on</button>',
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
      if (look) say('In a few words, say what this shows', 'Describe the enclosed');
      else if (o.r) say('This is all you get to see', 'What happens next?');
      else say('Start an envelope', o.mode === 'tale' ? 'Start a story' : 'Write a sentence');
      work.innerHTML = `<div class="write${top ? ' pair' : ''}">${top}<div class="letter"><textarea id="tx" maxlength="140" rows="2" aria-label="Your sentence" placeholder="${esc(look ? 'It looks like...' : o.r ? 'And then...' : fallback())}"></textarea><div class="line">${o.r ? '<span class="note" id="ct"></span>' : '<button class="btn white" id="di">Give me an idea</button>'}${doneB}</div></div></div>`;
      const tx = $<HTMLTextAreaElement>('#tx');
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
        const c = $<HTMLCanvasElement>('.seen canvas');
        if (!c) return;
        if (ops.length) paintAll(c.getContext('2d', { willReadFrequently: true })!, ops);
        else
          c.insertAdjacentHTML(
            'afterend',
            '<div class="over"><h2>Arrived blank</h2><p>We regret the loss. Write what you think it was meant to be.</p></div>',
          );
      }
      bar.innerHTML = `<div class="mates">${who()}${hostB}</div>`;
    } else {
      const back = o.mode === 'flip' && o.r ? await readOps(prev?.ops) : null,
        peek = o.mode === 'copy' && o.r ? await readOps(prev?.ops) : null;
      if (!document.body.contains(work)) return;
      if (o.mode === 'copy') say(o.r ? 'From memory' : '', o.r ? 'Redraw what you saw' : 'Draw anything you like');
      else if (o.mode === 'flip')
        say(o.r ? 'The last frame shows through the paper' : '', o.r ? 'Draw the next frame' : 'Draw the first frame');
      else say(prev?.text ? 'Draw this' : 'This one arrived empty, so here is a spare', prev?.text || fallback(), true);
      work.innerHTML = `<div class="draw"><div class="side"><div class="pal">${COL.map((c) => `<button data-c="${c}" style="background:${c}" aria-label="Colour ${c}"></button>`).join('')}<label title="Any colour"><input type="color" aria-label="Pick any colour" value="#ff7a59"></label></div></div><div class="stage"><div class="paper">${back ? '<canvas class="under" width="960" height="600"></canvas>' : ''}<canvas class="view" width="960" height="600"></canvas></div></div><div class="side"><div class="tools">${['p', 'e', 'f', 'l', 'r', 'R', 'o', 'O', 'u', 'y'].map((t) => `<button data-t="${t}" aria-label="${TN[t]}" title="${TN[t]}">${icon(t)}</button>`).join('')}</div></div></div>`;
      // The groups are invisible (display: contents) except on phones held sideways, where they become side columns.
      bar.innerHTML = `<div class="brush"><div class="sizes">${SIZES.map((w) => `<button data-w="${w}" aria-label="Brush size ${w}"><i style="width:${5 + w * 0.4}px;height:${5 + w * 0.4}px"></i></button>`).join('')}</div><label class="op"><span>Opacity</span><input type="range" min="10" max="100" value="${brush.a * 100}" aria-label="Opacity"></label></div><div class="acts"><button class="btn white" id="cl">Clear</button>${back ? '<button class="btn white" id="tr">Trace last frame</button>' : ''}${doneB}</div><div class="mates">${who()}${hostB}</div>`;
      if (back) paintAll($<HTMLCanvasElement>('.under').getContext('2d', { willReadFrequently: true })!, back);
      const ops = Array.isArray(draft) ? await readOps(draft) : [];
      const p = (pad = Pad($('#turn'), {
        ops,
        ghost: o.mode === 'ghost',
        single: o.mode === 'one',
        change: (a) => {
          const s = opsJson(a);
          if (s.length < 4e5) ss.set(dk, JSON.parse(s));
        },
      }));
      $('#cl').onclick = () => {
        if (o.mode === 'one') {
          if (p.ops.length) $('[data-t=u]').click();
        } else p.clear();
      };
      if ($('#tr')) $('#tr').onclick = () => p.load(back!.map((x): PaintOp => ({ ...x })));
      if (peek && !draft) {
        if (peek.length) {
          const d = document.createElement('div');
          d.className = 'over peek';
          d.innerHTML = '<canvas width="960" height="600"></canvas><b></b>';
          $('.paper').append(d);
          paintAll($<HTMLCanvasElement>('canvas', d).getContext('2d', { willReadFrequently: true })!, peek);
          peekEnd = Date.now() + 8000;
          p.lock(true);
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
      const some = S.R!.order!.some((_, i) => turnDone(i)),
        h = isHost() && sent && some ? '<button class="btn blue" id="mv">Move on without them</button>' : '';
      if (h !== hb) {
        hb = h;
        hw.innerHTML = h;
        if (h)
          $('#mv').onclick = async () => {
            if (await confirmBox('Move on now?', 'Anyone still working loses what they have not sent.', 'Move on'))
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
          pad!.lock(false);
          say('From memory', 'Redraw what you saw');
        } else if ($('.peek b')) $('.peek b').textContent = String(l);
      }
      if (!o.dur) return;
      const l = Math.max(0, o.t0() + o.dur * 1000 - Date.now()) / 1000,
        d = $('.dial'),
        n = Math.ceil(l);
      if (!d) return;
      d.style.setProperty('--p', String(l / o.dur));
      $('b', d).textContent = String(n);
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

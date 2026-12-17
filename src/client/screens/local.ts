// Playing on one device: who is playing, passing the device on, and each turn.
import { MODES, playerFor, secs, totalTurns } from '../../shared/rules.ts';
import { ix, uid } from '../../shared/util.ts';
import { $, app, ground, toast } from '../dom.ts';
import { esc } from '../html.ts';
import { render } from '../render.ts';
import { sfx } from '../sound.ts';
import { newAv, stamp } from '../stamp.ts';
import { S, type LocalGame } from '../state.ts';
import { modeClick, modeUI } from './modes.ts';
import { TurnView } from './turn.ts';

export function SetupView() {
  ground('');
  const L = S.local!;
  app.innerHTML = `<div class="gut"><div class="two"><section class="card"><h2 style="font-size:30px">Who is playing?</h2><p class="note" style="margin-top:6px">One envelope goes round the group. Pass the device along when it tells you to.</p><div class="names"></div><button class="btn white" id="ad">Add a player</button></section><section class="card"><div id="mo"></div><div class="foot"><button class="btn big" id="st">Send it off</button><button class="link" id="bk">Back</button></div></section></div></div>`;
  const list = () => {
    $('.names').innerHTML = L.ps
      .map(
        (p, i) =>
          `<div><button class="stampb" data-a="${i}" aria-label="Change the colour of this stamp">${stamp({ name: p.name || 'Player ' + (i + 1), av: p.av }, 40)}</button><input type="text" data-i="${i}" id="pn${i}" maxlength="16" value="${esc(p.name)}" placeholder="Player ${i + 1}" aria-label="Name of player ${i + 1}" autocomplete="off">${L.ps.length > 2 ? `<button class="link" data-d="${i}">Remove</button>` : ''}</div>`,
      )
      .join('');
    $<HTMLButtonElement>('#ad').disabled = L.ps.length > 11;
  };
  const mo = () => ($('#mo').innerHTML = modeUI(L, true));
  list();
  mo();
  $('.names').oninput = (e) => {
    const t = e.target as HTMLInputElement,
      i = t.dataset.i;
    if (!i) return;
    const p = L.ps[+i];
    p.name = t.value.slice(0, 16);
    const b = $(`[data-a="${+i}"]`, $('.names'));
    if (b) b.innerHTML = stamp({ name: p.name || 'Player ' + (+i + 1), av: p.av }, 40);
  };
  $('.names').onclick = (e) => {
    const q = (e.target as HTMLElement).closest<HTMLElement>('[data-a],[data-d]');
    if (!q) return;
    if (q.dataset.d) L.ps.splice(+q.dataset.d, 1);
    else {
      const p = L.ps[+q.dataset.a!];
      p.av = { ...p.av, c: ix((p.av?.c ?? 0) + 1, 8) };
    }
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

/** Starts a new game on this device, with the envelope started by player first. */
export function newLocal(first: number) {
  const L = S.local!;
  S.browse = null;
  L.n++;
  L.first = first;
  L.r = 0;
  L.total = totalTurns(L.ps.length, L.mode, L.rounds);
  L.pages = [];
  L.stage = 'pass';
  L.rev = { b: 0, s: 0 };
  L.gid = uid();
  sfx.post();
  render();
}

/** The player whose turn r is. */
export const lWho = (r: number) => {
  const L = S.local as LocalGame;
  return L.ps[playerFor(L.first, r, L.ps.length)];
};

export function PassView() {
  ground(S.local!.r ? 'guess' : '');
  const L = S.local!,
    p = lWho(L.r);
  app.innerHTML = `<div class="mid gut">${stamp(p, 150)}<h2>Hand it to ${esc(p.name)}</h2><p>${L.r ? 'Everyone else, look away. Only ' + esc(p.name) + ' should see what is inside.' : esc(p.name) + ' starts this envelope. Keep it secret.'}</p><button class="btn big" id="ok">I am ${esc(p.name)}, open it</button><button class="link" id="qt">End this game</button></div>`;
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

export function LocalTurn() {
  const L = S.local!;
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

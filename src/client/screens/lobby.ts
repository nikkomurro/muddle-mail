// The lobby of an online round: the code, the invite link, who has joined, and the host's choice of game.
import { MODES } from '../../shared/rules.ts';
import { $, app, ground, toast } from '../dom.ts';
import { esc } from '../html.ts';
import { exit, startGame } from '../online.ts';
import { stamp } from '../stamp.ts';
import { R$, S, fail, isHost, live, upR, type View } from '../state.ts';
import { modeClick, modeUI } from './modes.ts';

// Touch screens with a share sheet. Desktop browsers that have one too still copy, which people expect there.
const sharing = () => !!navigator.share && matchMedia('(pointer: coarse)').matches;
const inviteLink = () => location.origin + location.pathname + '#room-' + S.code!.toLowerCase();

export function LobbyView(): View {
  ground('');
  const host = isHost();
  app.innerHTML = `<div class="gut"><div class="two"><section><div class="codebox"><div><div class="lab">Round code</div><div class="fat">${esc(S.code)}</div></div><button class="btn blue" id="cp">${sharing() ? 'Send invite link' : 'Copy invite link'}</button></div><p class="note" style="margin-top:12px">Send the link to your friends, or have them open this site and type the code.</p><ul class="crew"></ul></section><section class="card"><div id="mo"></div><div class="foot">${host ? '<button class="btn big" id="st">Send it off</button>' : '<b>Waiting for the host to start.</b>'}<button class="link" id="lv">Leave round</button></div><p class="note" id="why" style="margin-top:12px"></p></section></div></div>`;
  $('#cp').onclick = () => {
    const no = () => toast('Copying is blocked here. The code is ' + S.code + '.');
    const copy = () =>
      navigator.clipboard ? navigator.clipboard.writeText(inviteLink()).then(() => toast('Link copied.'), no) : no();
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
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-x]');
    if (b) R$().collection('players').doc(b.dataset.x!).delete().catch(fail);
  };
  let a = '',
    b = '';
  const up = () => {
    const R = S.R!,
      h =
        S.P.map(
          (p) =>
            `<li class="${live(p.id) === false ? 'away' : ''}">${stamp(p, 74)}<span>${esc(p.name)}</span>${p.id === R.host ? '<span class="tag">Host</span>' : p.id === S.pid ? '<span class="tag">You</span>' : host ? `<button class="link x" data-x="${esc(p.id)}">Remove</button>` : ''}</li>`,
        ).join('') + '<li aria-hidden="true"><span class="slot"></span></li>'.repeat(Math.max(0, 8 - S.P.length));
    if (h !== a) $('.crew').innerHTML = a = h;
    const m = modeUI(R, host);
    if (m !== b) $('#mo').innerHTML = b = m;
    const n = S.P.filter((p) => live(p.id) !== false).length,
      need = (MODES[R.mode]?.min || 3) - n;
    if (host) $<HTMLButtonElement>('#st').disabled = need > 0;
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

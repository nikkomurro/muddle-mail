// The home screen: your name and stamp, starting or joining a round, and playing on one device.
import { MODES } from '../../shared/rules.ts';
import { ix, pick } from '../../shared/util.ts';
import { NAMES } from '../../shared/words.ts';
import { $, app, ground, toast } from '../dom.ts';
import { esc } from '../html.ts';
import { muddleNet } from '../net.ts';
import { createRoom, enter, leaveSubs } from '../online.ts';
import { render } from '../render.ts';
import { sfx } from '../sound.ts';
import { newAv, stamp } from '../stamp.ts';
import { S, fail, saveMe, type View } from '../state.ts';

// The home screen's example: one message going wrong, drawn as a player would, in ballpoint.
// Placeholders. Pages from a real round would be better.
const SCRIB =
  'fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" filter="url(#wob)"';
const WHALE = `<svg viewBox="0 0 320 200"><g ${SCRIB}><path d="M84 110C82 82 116 64 162 62C206 60 252 72 270 98C280 116 268 134 240 138C200 144 140 144 110 138C92 134 85 124 84 110Z"/><path d="M104 127C146 134 204 134 246 127M252 114C244 121 233 121 225 116M168 127C174 138 184 143 196 140M86 104C74 98 66 91 58 80"/><path d="M58 80C50 84 42 82 35 73C44 69 49 62 52 55C57 62 59 71 58 80"/><path d="M201 60C197 47 189 40 180 37M201 60C205 47 213 41 223 39"/><path d="M90 147C93 153 98 155 106 155H240C248 155 252 152 256 146M130 156V161M216 156V161M18 122H52M26 136H62M14 150H50"/><circle cx="130" cy="168" r="7"/><circle cx="216" cy="168" r="7"/><circle cx="237" cy="96" r="2" fill="currentColor"/></g></svg>`;
const DOG = `<svg viewBox="0 0 320 200"><g ${SCRIB}><path d="M70 96C70 82 84 76 100 76H222C238 76 248 84 248 98C248 112 238 118 222 118H100C84 118 70 112 70 96Z"/><path d="M246 90C246 70 262 60 280 64C294 68 300 82 296 94C292 104 278 108 264 106"/><path d="M294 86C302 87 308 92 308 98C308 104 300 107 292 104M258 70C248 76 246 94 254 102M72 90C60 84 54 74 52 62"/><path d="M98 118V134M118 118V134M204 118V134M224 118V134"/><path d="M66 146C74 139 100 137 160 137C220 137 246 139 254 146C246 153 220 155 160 155C100 155 74 153 66 146Z"/><path d="M96 168H124M146 172H174M196 168H224M16 92H44M10 108H40M18 124H46"/><circle cx="278" cy="80" r="2" fill="currentColor"/><circle cx="308" cy="97" r="2.5" fill="currentColor"/></g></svg>`;

export function HomeView(): View {
  ground('');
  app.innerHTML = `<section id="home" style="display:grid"><div class="belt"><h1 class="gut">Nothing arrives as sent</h1><p class="lede gut">A drawing game for groups. Each message is drawn, described and drawn again until it arrives as something else.</p><div class="row" aria-hidden="true"><div class="say hand">A whale learning to skate</div><div>${WHALE}</div><div class="say hand">Sausage dog on a hoverboard</div><div>${DOG}</div><div class="say hand">Hot dog delivery by drone</div></div></div>
<div class="counter gut"><div class="in"><div class="me"><button class="affix" id="meav" aria-label="Change the colour of your stamp"></button><p class="note">Your stamp. Tap it to change the colour.</p></div>
<div class="go"><div><label for="nm">Your name</label><input type="text" id="nm" maxlength="16" autocomplete="off"></div><div class="acts"><button class="btn big" id="mk">Start a round</button><button class="btn big white" id="loc">Play on this device</button></div><p class="note" id="net"></p></div>
<div class="open"><label class="lab" for="cd">Join with a code</label><form id="jf"><input type="text" id="cd" maxlength="4" placeholder="BLTZ" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn white">Join</button></form><div class="lab" id="oh">Open rounds</div><ul id="ol"></ul></div></div></div></section>`;
  const av = () => ($('#meav').innerHTML = stamp(S.me, 104));
  av();
  $<HTMLInputElement>('#nm').value = S.me.name;
  $('#nm').oninput = (e) => {
    S.me.name = (e.target as HTMLInputElement).value.trim().slice(0, 16);
    saveMe();
    av();
  };
  // Tapping your stamp changes its ink.
  $('#meav').onclick = () => {
    S.me.av = { ...S.me.av, c: ix((S.me.av?.c ?? 0) + 1, 8) };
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
  const go = async (f: () => Promise<unknown>) => {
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
    const c = $<HTMLInputElement>('#cd').value.trim();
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
      // Set when the game starts.
      first: 0,
      total: 0,
      pages: [],
      rev: { b: 0, s: 0 },
      gid: '',
      t0: 0,
    };
    render();
  };
  $('#ol').onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-r]');
    if (b) go(() => enter(b.dataset.r!));
  };
  let was = '';
  function up() {
    const ok = !!S.db;
    $<HTMLButtonElement>('#mk').disabled = !ok || busy;
    $<HTMLButtonElement>('#jf button').disabled = !ok || busy;
    $('#net').textContent =
      S.db === undefined
        ? S.slow
          ? 'Online rounds are still connecting. Playing on this device works now.'
          : 'Connecting to the sorting office...'
        : !S.db
          ? 'The sorting office is not answering, so online rounds are closed for now. You can still play together on this device.'
          : 'Online rounds need 3 or more people. Start one, then send the link.';
    const peers = S.room?.connected() ? S.room.peers() : null,
      cnt = (c: string) =>
        peers ? new Set(peers.filter((p) => p.presence.in === c).map((p) => p.presence.pid)).size : null;
    const rs = S.rooms.filter((r) => r.at > Date.now() - 3 * 36e5 && (cnt(r.id) ?? 1) > 0).slice(0, 12),
      h = !ok
        ? ''
        : rs
            .map((r) => {
              const n = cnt(r.id);
              return `<li><button data-r="${esc(r.id)}"><b>${esc(r.hostName || 'Someone')}</b><span>${esc(MODES[r.mode]?.n || '')}${n ? ', ' + n + ' in' : ''}</span></button></li>`;
            })
            .join('') || '<li class="note">None right now. Start one and it shows up here for everyone else.</li>';
    if (h !== was) {
      was = h;
      $('#ol').innerHTML = h;
    }
    $('#oh').hidden = $('#ol').hidden = !ok || !muddleNet.listRounds();
  }
  up();
  return { up };
}

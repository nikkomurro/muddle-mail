// Starts the game: the header buttons, the connection to the server, links to a round, and the clock.
import { CODE_LENGTH } from '../shared/limits.ts';
import { $, confirmBox } from './dom.ts';
import { muddleNet, startNet } from './net.ts';
import { enter, exit, leaveSubs, tick } from './online.ts';
import { render } from './render.ts';
import { drawMute, toggleQuiet } from './sound.ts';
import { S, fail } from './state.ts';
import { ss } from './storage.ts';

startNet();
setInterval(tick, 250);

$('#help').onclick = () => $<HTMLDialogElement>('#how').showModal();
$('#mute').onclick = toggleQuiet;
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

const use = <K extends Parameters<typeof muddleNet.use>[0]>(n: K) => muddleNet.use(n).catch(() => null);
/** The round code in a link such as #room-bltz. */
const hashCode = () => (location.hash.match(new RegExp(`^#room-([a-z]{${CODE_LENGTH}})$`, 'i')) || [])[1];

async function connect() {
  const slow = setTimeout(() => {
    S.slow = true;
    if (S.vkey === 'home') S.view!.up!();
  }, 10000);
  use('downloads').then((d) => (S.dl = d));
  use('room').then((r) => {
    if (!r) return;
    S.room = r;
    if (S.code) r.presence({ in: S.code, pid: S.pid }).catch(() => {});
    r.onPeers(
      () => {
        if (/^(home|lobby)/.test(S.vkey)) S.view!.up?.();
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
            if (S.vkey === 'home') S.view!.up!();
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
  if (S.vkey === 'home') S.view!.up!();
}

addEventListener('hashchange', () => {
  const c = hashCode();
  if (c && S.db && !S.local && c.toUpperCase() !== S.code) enter(c).catch(fail);
});
render();
connect();

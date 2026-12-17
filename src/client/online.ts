// Online rounds: making and joining them, starting a game, saving turns, and moving the game along.
// Every browser runs the same timers. The host moves first, and the others step in if it does not.
import { cleanCode } from '../shared/limits.ts';
import { MODES, envelopeFor, newCode, nextHost, pageId, secs, totalTurns, turnId } from '../shared/rules.ts';
import type { GameRoom, PageContent, PageDoc, Player, Room, Turn, Who } from '../shared/types.ts';
import { clamp, shuffle, uid } from '../shared/util.ts';
import { toast, wait } from './dom.ts';
import { render } from './render.ts';
import { sfx } from './sound.ts';
import { R$, S, fail, isHost, live, upR, write } from './state.ts';
import { ss } from './storage.ts';

export async function createRoom() {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code = newCode();
    if (!(await S.db!.doc('rooms/' + code).get()).exists) break;
  }
  const room: Room = {
    host: S.pid,
    hostName: S.me.name,
    status: 'lobby',
    mode: 'classic',
    pace: 'norm',
    rounds: 0,
    at: Date.now(),
    made: Date.now(),
  };
  await S.db!.doc('rooms/' + code).set(room);
  return enter(code);
}

/** Joins a round. Resolves false if there is no round with that code. */
export async function enter(code: string) {
  code = cleanCode(code);
  const ref = S.db!.doc('rooms/' + code),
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
  const dead = (e: unknown) => {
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
      const ps: Player[] = q.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.at - b.at),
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

// The game whose turns this browser is watching, and how to stop watching them.
let gid: string | null = null,
  unT: (() => void) | null = null;

function onRoom(d: Room) {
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
            const t: Turn = x.data();
            S.T[t.r + '-' + t.i] = t;
          });
          render();
        },
        () => {},
      );
  }
  const k = d.gid + '/' + d.round;
  if (S.rk !== k) {
    // A turn seen starting counts from now, by this device's clock. A turn already under way when this device
    // arrived counts from the time the room gives, kept between one full turn ago and now in case the clocks differ.
    const first = !S.rk || (was?.gid !== d.gid && d.round! > 0) || !S.seenLive;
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

export const leaveSubs = () => {
  S.subs.forEach((f) => f());
  S.subs = [];
  unT?.();
  unT = null;
  gid = null;
  S.rk = '';
  S.seenLive = false;
};

/** Leaves the round. With clean, also takes this player off the list and hands over the host's job. */
export async function exit(clean = true) {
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

export function startGame() {
  const R = S.R!,
    ids = S.P.filter((p) => live(p.id) !== false).map((p) => p.id),
    order = shuffle(ids),
    who: Record<string, Who> = {};
  if (ids.length < MODES[R.mode].min) {
    toast(MODES[R.mode].n + ' needs at least ' + MODES[R.mode].min + ' players.');
    return;
  }
  S.P.forEach((p) => (who[p.id] = { name: p.name, av: p.av }));
  sfx.post();
  const old = S.R!.gid;
  upR({
    status: 'play',
    gid: uid(),
    order,
    who,
    round: 0,
    total: totalTurns(order.length, R.mode, R.rounds),
    at: Date.now(),
    rev: { b: 0, s: 0 },
  });
  if (old) clearGame(old);
}

/** Deletes the pages and turns of an old game. */
async function clearGame(g: string) {
  try {
    for (const c of ['pages', 'turns']) {
      const q = await R$().collection(c).where('g', '==', g).get();
      for (const d of q.docs) await R$().collection(c).doc(d.id).delete();
    }
  } catch {}
}

/** This player's place in the game's order, or -1 when watching. */
export const myIx = () => S.R!.order?.indexOf(S.pid) ?? -1;
/** The envelope player i works on in turn r. */
export const bookOf = (i: number, r: number) => envelopeFor(i, r, S.R!.order!.length);
const pid$ = (b: number, r: number) => pageId(S.R!.gid!, b, r);

/** A page of the current game, or null if it cannot be found after three tries. */
export async function getPage(b: number, r: number): Promise<PageDoc | null> {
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

/** Saves this player's page for turn r and marks the turn done. */
export async function postTurn(page: PageContent, r: number) {
  const R = S.R as GameRoom,
    i = myIx(),
    b = bookOf(i, r),
    doc: PageDoc = { g: R.gid, b, r, by: S.pid, ...page };
  await write(R$().collection('pages').doc(pid$(b, r)), (x) => x.set(doc));
  S.pages[pid$(b, r)] = doc;
  await write(R$().collection('turns').doc(turnId(R.gid, r, i)), (x) => x.set({ g: R.gid, r, i, done: true }));
}

/** Marks this player's turn r as not done, to change what they sent. */
export const reopen = (r: number) =>
  write(R$().collection('turns').doc(turnId(S.R!.gid!, r, myIx())), (x) =>
    x.set({ g: S.R!.gid, r, i: myIx(), done: false }),
  ).catch(fail);

export const turnDone = (i: number) => !!S.T[S.R!.round + '-' + i]?.done;

/** Moves to the next turn, or to the reveal after the last one. Asked once per turn. */
export function advance() {
  const R = S.R as GameRoom,
    k = R.gid + '/' + R.round;
  if (S.moved === k) return;
  S.moved = k;
  setTimeout(() => {
    if (S.moved === k) S.moved = '';
  }, 6000);
  upR(R.round + 1 < R.total ? { round: R.round + 1, at: Date.now() } : { status: 'reveal', rev: { b: 0, s: 0 } });
}

/**
 * Runs four times a second. Notes who has gone, makes the next player host if the host has gone,
 * and moves the game on when everyone has finished or time is up.
 * The host moves first. The others wait a little longer each, in order, in case the host cannot.
 */
export function tick() {
  if (S.view?.tick) S.view.tick();
  const R = S.R as GameRoom | null,
    now = Date.now();
  if (!R || !S.code) return;
  for (const p of S.P) {
    if (live(p.id) === false) S.gone[p.id] = S.gone[p.id] || now;
    else delete S.gone[p.id];
  }
  const away = (id: string, ms: number) => S.gone[id] && now - S.gone[id] > ms;
  if (
    R.host !== S.pid &&
    (away(R.host, 9000) || (S.room?.connected() && S.P.length && !S.P.some((p) => p.id === R.host))) &&
    !S.claim
  ) {
    const next = nextHost(S.P, R.host, S.gone);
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

// Everything this browser knows about the game, and the helpers that save to the server.
import type { Av, ModeKey, PaceKey, PageContent, PageDoc, Player, RevealAt, Room, Turn } from '../shared/types.ts';
import { pick, rnd, uid } from '../shared/util.ts';
import { NAMES } from '../shared/words.ts';
import { toast, wait } from './dom.ts';
import type { Db, DocRef, Downloads, NetRoom } from './net.ts';
import { newAv } from './stamp.ts';
import { ls, ss } from './storage.ts';

/** What a screen gives back so the game can keep it up to date. */
export type View = {
  /** Something changed: redraw what is out of date. */
  up?: () => void;
  /** Called four times a second. */
  tick?: () => void;
  /** The screen is going away. */
  off?: () => void;
  /** Someone stamped a reaction on the page being shown. */
  ink?: (i: number, x: number, y: number, a: number) => void;
};

export type LocalPlayer = { name: string; av: Av };
/** A page in a game on one device, and who made it. */
export type LocalPage = PageContent & { by: LocalPlayer };
/** A game passed around one device. There is one envelope, started by player `first`. */
export type LocalGame = {
  stage: 'setup' | 'pass' | 'turn' | 'reveal';
  /** Games started, so each one gets a fresh screen. */
  n: number;
  /** The turn being played. */
  r: number;
  ps: LocalPlayer[];
  mode: ModeKey;
  pace: PaceKey;
  rounds: number;
  first: number;
  total: number;
  pages: LocalPage[];
  rev: RevealAt;
  gid: string;
  /** When the current turn started. */
  t0: number;
};

export const S = {
  pid: (ss.get('mm-pid') || uid()) as string,
  me: (ls.get('mm-me') || { name: pick(NAMES), av: newAv() }) as LocalPlayer,
  /** The document store: undefined while connecting, null if the server could not be reached. */
  db: undefined as Db | null | undefined,
  room: null as NetRoom | null,
  /** The online round this browser is in, and its room document. */
  code: null as string | null,
  R: null as Room | null,
  P: [] as Player[],
  /** Who has finished which turn, by "turn-playerIndex". */
  T: {} as Record<string, Turn>,
  /** Open rounds, for the home screen. */
  rooms: [] as (Room & { id: string })[],
  subs: [] as (() => void)[],
  /** Pages already fetched, by page id. */
  pages: {} as Record<string, PageDoc>,
  /** When each player was first seen to be gone. */
  gone: {} as Record<string, number>,
  local: null as LocalGame | null,
  view: null as View | null,
  vkey: '',
  /** The envelope picked to look through again after a reveal, if any. */
  browse: null as number | null,
  /** Which game and turn the timer below belongs to. */
  rk: '',
  /** When this turn started here. Not a number until a turn has been seen, so no time runs out before that. */
  t0: NaN,
  /** When everyone was first seen to be finished. */
  allAt: 0,
  /** The turn this browser last asked to move on from. */
  moved: '',
  seenLive: false,
  /** Set for a while after taking over as host, so it is only asked once. */
  claim: 0,
  /** The server is taking a long time to answer. */
  slow: false,
  /** Players from the last game on this device. */
  lp: undefined as LocalPlayer[] | undefined,
  dl: undefined as Downloads | null | undefined,
};
ss.set('mm-pid', S.pid);

export const saveMe = () => ls.set('mm-me', S.me);
export const isHost = () => S.R?.host === S.pid;
/** Whether a player's browser is connected: true, false, or null when this browser cannot tell. */
export const live = (pid: string) => {
  if (pid === S.pid) return true;
  if (!S.room || !S.room.connected()) return null;
  return S.room.peers().some((p) => p.presence.pid === pid && p.presence.in === S.code);
};

// Writes to one document go one at a time, in order. A busy server gets one more try.
const Q: Record<string, Promise<unknown>> = {};
export const write = (ref: DocRef, fn: (r: DocRef) => Promise<unknown>) =>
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

/** Tells the player something did not work. */
export const fail = (e: unknown) => {
  console.warn(e);
  const code = (e as { code?: unknown } | null | undefined)?.code;
  toast(
    code === 'quota_exceeded'
      ? 'The sorting office is full. Leave old rounds and try again later.'
      : code === 'invalid_argument'
        ? 'That could not be saved. The round may have closed.'
        : 'That did not go through. Check your connection and try again.',
  );
};

/** The room document of the round this browser is in, and a change to it. */
export const R$ = () => S.db!.doc('rooms/' + S.code),
  upR = (d: Partial<Room>) => write(R$(), (r) => r.update(d)).catch(fail);

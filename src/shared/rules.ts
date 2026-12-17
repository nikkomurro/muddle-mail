// The rules of the game, the same in the browser and on the server.
// Turns count from 0. Players are numbered by their place in the shuffled order, envelopes by who started them.
import { CODE_LENGTH, CODE_LETTERS } from './limits.ts';
import type { Kind, ModeKey, PaceKey } from './types.ts';
import { hash, rnd } from './util.ts';

export type Mode = {
  /** Name, as players see it. */
  n: string;
  /** One-line description. */
  d: string;
  /** Fewest players the mode can be played with. */
  min: number;
};

export const MODES: Record<ModeKey, Mode> = {
  classic: {
    n: 'The usual',
    d: 'Turns swap between writing and drawing. What goes in is not what comes out.',
    min: 3,
  },
  ghost: { n: 'Vanishing ink', d: 'Your lines disappear as soon as you lift the pen. Draw from memory.', min: 3 },
  one: { n: 'One line', d: 'Every drawing is a single stroke. Lift the pen and that is it.', min: 3 },
  copy: { n: 'Quick look', d: 'See a drawing for 8 seconds, then redraw it from memory.', min: 2 },
  flip: { n: 'Flipbook', d: 'Each player draws the next frame. It ends as a moving picture.', min: 2 },
  tale: { n: 'Tall tale', d: 'No drawing. Continue a story when you can only see its last line.', min: 2 },
};

/** Delivery speed: its name, and what it multiplies each turn's time by. 0 means no timer. */
export const PACE: Record<PaceKey, [name: string, factor: number]> = {
  fast: ['Express', 0.5],
  norm: ['Standard', 1],
  slow: ['Second class', 2],
  off: ['No timer', 0],
};

/** Choices for turns per envelope. 0 means one turn for each player. */
export const TURN_CHOICES = [0, 4, 6, 8, 10];

/** Whether a turn is for writing or drawing. */
export const kindOf = (mode: string, turn: number): Kind =>
  mode === 'tale' ? 'text' : mode === 'copy' || mode === 'flip' ? 'draw' : turn % 2 ? 'draw' : 'text';

/**
 * Seconds allowed for a turn, or 0 for no timer.
 * First sentence 60, description 45, drawing 100, one-line drawing 60, flipbook frame 75, story line 60.
 * Quick look adds the 8 seconds spent looking.
 */
export const secs = (mode: string, turn: number, pace: string) => {
  const k = (PACE as Record<string, [string, number] | undefined>)[pace]?.[1] ?? 1;
  if (!k) return 0;
  const base =
    mode === 'tale'
      ? 60
      : kindOf(mode, turn) === 'draw'
        ? mode === 'one'
          ? 60
          : mode === 'flip'
            ? 75
            : 100
        : turn
          ? 45
          : 60;
  return Math.round(base * k) + (mode === 'copy' && turn ? 8 : 0);
};

/** Turns per envelope: the host's choice, or one per player with at least 3 (4 for a flipbook). */
export const totalTurns = (players: number, mode: string, chosen?: number) =>
  chosen || Math.max(players, mode === 'flip' ? 4 : 3);

/** The envelope a player works on in a turn. In each turn every player holds a different envelope. */
export const envelopeFor = (player: number, turn: number, players: number) =>
  (((player - turn) % players) + players) % players;

/** The player who works on an envelope in a turn: the reverse of envelopeFor. */
export const playerFor = (envelope: number, turn: number, players: number) => (envelope + turn) % players;

/** The spare prompt for a key. Every device picks the same one. */
export const spare = (list: readonly string[], key: string) => list[hash(key) % list.length];

/** When the host has gone: the earliest joiner who is still here. */
export const nextHost = <P extends { id: string }>(players: readonly P[], host: string, gone: Record<string, number>) =>
  players.find((p) => p.id !== host && !gone[p.id]);

/** A new round code. */
export const newCode = () => Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[rnd(CODE_LETTERS.length)]).join('');

/** Document ids for a page and for a turn's "done" flag. */
export const pageId = (gid: string, envelope: number, turn: number) => gid + '-' + envelope + '-' + turn;
export const turnId = (gid: string, turn: number, player: number) => gid + '-' + turn + '-' + player;

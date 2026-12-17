// The shapes of the data the browser and the server pass around. See HANDOFF.md, "Data".
// Anything that arrives over the network is untrusted: these types say what it should be, not what it is.

export type ModeKey = 'classic' | 'ghost' | 'one' | 'copy' | 'flip' | 'tale';
export type PaceKey = 'fast' | 'norm' | 'slow' | 'off';
/** What a turn asks for: writing or drawing. */
export type Kind = 'text' | 'draw';

/**
 * How a player's stamp looks. `c` is the ink (0 to 7) and `e` the value in the corner (0 to 4).
 * `b`, `m` and `h` are kept from the first version's characters so older data still loads.
 */
export type Av = { b?: number; c?: number; e?: number; m?: number; h?: number };

/** A player as a stamp shows them. */
export type Who = { name?: string; av?: Av };

/** How far the envelopes have been opened: envelope `b`, pages shown `s`. */
export type RevealAt = { b: number; s: number };

/** `rooms/CODE`: one round, and the game being played in it. */
export type Room = {
  host: string;
  hostName: string;
  status: 'lobby' | 'play' | 'reveal';
  mode: ModeKey;
  pace: PaceKey;
  /** Turns per envelope chosen by the host. 0 means one each. */
  rounds: number;
  made: number;
  /** When the current turn started, or when the room last changed state. */
  at: number;
  /** These are set once a game has started. */
  gid?: string;
  order?: string[];
  who?: Record<string, Who>;
  round?: number;
  total?: number;
  rev?: RevealAt;
};

/** A room during a game, when the game fields are all set. */
export type GameRoom = Room & Required<Pick<Room, 'gid' | 'order' | 'who' | 'round' | 'total' | 'rev'>>;

/** `rooms/CODE/players/PID` */
export type Player = { id: string; name: string; av: Av; at: number };

/** `rooms/CODE/turns/GID-turn-playerIndex` */
export type Turn = { g: string; r: number; i: number; done: boolean };

/** What a player hands in at the end of a turn. */
export type PageContent = { type: 'text'; text: string } | { type: 'draw'; ops: string };

/** `rooms/CODE/pages/GID-envelope-turn` */
export type PageDoc = PageContent & { g: string; b: number; r: number; by: string };

/**
 * One drawing operation on the 960 by 600 paper.
 * `k` kind: p pen (no colour means eraser), l line, r/R box, o/O oval (capital = solid), f fill, x clear, i image.
 * `c` colour, `w` width, `a` opacity, `d` points, `src` the picture for kind i.
 */
export type Op = {
  k: 'p' | 'l' | 'r' | 'R' | 'o' | 'O' | 'f' | 'x' | 'i';
  c?: string;
  w?: number;
  a?: number;
  /** Missing on a clear (kind x). Always present once read back with parseOps. */
  d?: number[];
  src?: string;
};

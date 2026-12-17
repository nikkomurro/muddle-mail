import { describe, expect, it } from 'vitest';
import { CODE_LETTERS, cleanCode } from './limits.ts';
import {
  MODES,
  PACE,
  envelopeFor,
  kindOf,
  newCode,
  nextHost,
  pageId,
  playerFor,
  secs,
  spare,
  totalTurns,
  turnId,
} from './rules.ts';
import type { ModeKey } from './types.ts';
import { IDEAS, TALES } from './words.ts';

const modes = Object.keys(MODES) as ModeKey[];

describe('turn kinds', () => {
  it('alternates writing and drawing in the usual, vanishing ink and one line', () => {
    for (const m of ['classic', 'ghost', 'one'])
      expect([0, 1, 2, 3, 4].map((r) => kindOf(m, r))).toEqual(['text', 'draw', 'text', 'draw', 'text']);
  });
  it('only draws in quick look and flipbook', () => {
    for (const m of ['copy', 'flip']) expect([0, 1, 2, 3].map((r) => kindOf(m, r))).toEqual(Array(4).fill('draw'));
  });
  it('only writes in tall tale', () => {
    expect([0, 1, 2, 3].map((r) => kindOf('tale', r))).toEqual(Array(4).fill('text'));
  });
});

describe('turn times', () => {
  it('matches the documented base times at standard speed', () => {
    expect(secs('classic', 0, 'norm')).toBe(60); // first sentence
    expect(secs('classic', 1, 'norm')).toBe(100); // drawing
    expect(secs('classic', 2, 'norm')).toBe(45); // description
    expect(secs('one', 1, 'norm')).toBe(60); // one-line drawing
    expect(secs('flip', 0, 'norm')).toBe(75); // flipbook frame
    expect(secs('flip', 3, 'norm')).toBe(75);
    expect(secs('tale', 0, 'norm')).toBe(60); // story line
    expect(secs('tale', 5, 'norm')).toBe(60);
  });
  it('gives quick look 8 more seconds after the first turn, for looking', () => {
    expect(secs('copy', 0, 'norm')).toBe(100);
    expect(secs('copy', 1, 'norm')).toBe(108);
    expect(secs('copy', 1, 'fast')).toBe(58);
  });
  it('halves, doubles or switches off the timer with the delivery speed', () => {
    expect(secs('classic', 1, 'fast')).toBe(50);
    expect(secs('classic', 2, 'fast')).toBe(23); // 22.5 rounds up
    expect(secs('classic', 1, 'slow')).toBe(200);
    for (const m of modes) for (const r of [0, 1, 2]) expect(secs(m, r, 'off')).toBe(0);
  });
  it('treats an unknown speed as standard', () => {
    expect(secs('classic', 1, 'warp')).toBe(100);
  });
  it('has the speed names players choose from', () => {
    expect(Object.values(PACE).map((p) => p[0])).toEqual(['Express', 'Standard', 'Second class', 'No timer']);
  });
});

describe('turns per envelope', () => {
  it('gives one turn per player, at least 3, or 4 for a flipbook', () => {
    expect(totalTurns(3, 'classic')).toBe(3);
    expect(totalTurns(2, 'copy')).toBe(3);
    expect(totalTurns(2, 'flip')).toBe(4);
    expect(totalTurns(5, 'flip')).toBe(5);
    expect(totalTurns(7, 'classic', 0)).toBe(7);
  });
  it("uses the host's choice when there is one", () => {
    expect(totalTurns(3, 'classic', 8)).toBe(8);
    expect(totalTurns(12, 'flip', 4)).toBe(4);
  });
});

describe('who works on which envelope', () => {
  for (const n of [2, 3, 4, 5, 8, 12])
    it(`with ${n} players, every envelope is in exactly one pair of hands each turn`, () => {
      for (let r = 0; r < 2 * n; r++) {
        const held = Array.from({ length: n }, (_, i) => envelopeFor(i, r, n));
        expect([...held].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
        for (let i = 0; i < n; i++) expect(playerFor(envelopeFor(i, r, n), r, n)).toBe(i);
      }
    });
  it('starts everyone on their own envelope', () => {
    for (let i = 0; i < 6; i++) expect(envelopeFor(i, 0, 6)).toBe(i);
  });
  it('passes each envelope to a different player every turn until everyone has had it', () => {
    const n = 5;
    for (let b = 0; b < n; b++) {
      const hands = Array.from({ length: n }, (_, r) => playerFor(b, r, n));
      expect(new Set(hands).size).toBe(n);
    }
  });
  it('passes each envelope to the next player in the order', () => {
    expect([0, 1, 2, 3].map((r) => playerFor(2, r, 4))).toEqual([2, 3, 0, 1]);
  });
});

describe('modes', () => {
  it('has the six modes with their smallest groups', () => {
    expect(Object.fromEntries(modes.map((m) => [m, MODES[m].min]))).toEqual({
      classic: 3,
      ghost: 3,
      one: 3,
      copy: 2,
      flip: 2,
      tale: 2,
    });
  });
});

describe('spare prompts', () => {
  it('picks the same prompt on every device for the same envelope', () => {
    expect(spare(IDEAS, 'abc0')).toBe(spare(IDEAS, 'abc0'));
    expect(IDEAS).toContain(spare(IDEAS, 'game-1-2'));
    expect(TALES).toContain(spare(TALES, 'game-1-2'));
  });
  it('spreads different envelopes over different prompts', () => {
    const picked = new Set(Array.from({ length: 40 }, (_, i) => spare(IDEAS, 'g' + i)));
    expect(picked.size).toBeGreaterThan(20);
  });
});

describe('a new host', () => {
  const players = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  it('is the earliest joiner who is not the host and has not gone', () => {
    expect(nextHost(players, 'a', {})?.id).toBe('b');
    expect(nextHost(players, 'a', { b: 1 })?.id).toBe('c');
    expect(nextHost(players, 'b', {})?.id).toBe('a');
  });
  it('is nobody when everyone else has gone', () => {
    expect(nextHost(players, 'a', { b: 1, c: 2 })).toBeUndefined();
  });
});

describe('round codes', () => {
  it('are four letters from the safe set', () => {
    for (let i = 0; i < 200; i++) {
      const c = newCode();
      expect(c).toMatch(/^[A-Z]{4}$/);
      for (const ch of c) expect(CODE_LETTERS).toContain(ch);
      expect(cleanCode(c)).toBe(c);
    }
  });
  it('are read the same way however they are typed', () => {
    expect(cleanCode('bltz')).toBe('BLTZ');
    expect(cleanCode(' b-l t z ')).toBe('BLTZ');
    expect(cleanCode('room-abcde')).toBe('ROOM');
    expect(cleanCode('#ab1')).toBe('AB');
  });
});

describe('document ids', () => {
  it('names pages by game, envelope and turn, and turns by game, turn and player', () => {
    expect(pageId('g1', 2, 3)).toBe('g1-2-3');
    expect(turnId('g1', 3, 2)).toBe('g1-3-2');
  });
});

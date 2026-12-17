// Sizes and formats that the browser and the server must agree on.

/** Round codes are four capital letters. New codes use only these, so no code spells a word. */
export const CODE_LETTERS = 'BCDFGHJKLMNPRSTVWXZ';
export const CODE_LENGTH = 4;

/** The largest single document the server stores, in bytes of JSON. */
export const MAX_DOC_BYTES = 300_000;

/** A drawing saved as more characters than this is flattened into one picture, so it stays under MAX_DOC_BYTES. */
export const MAX_DRAWING_CHARS = 200_000;

/** Longest sentence a player can write, and longest name. */
export const MAX_TEXT = 140;
export const MAX_NAME = 16;

/** Turns a typed or linked code into its stored form: capitals only, at most four letters. */
export const cleanCode = (code: unknown): string =>
  String(code)
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, CODE_LENGTH);

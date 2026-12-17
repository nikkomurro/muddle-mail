// The drawing format: a list of operations, saved as a JSON string. See HANDOFF.md, "Drawings".
// Keep it readable by older versions: add fields if needed, never change what existing ones mean.
import type { Op } from './types.ts';

/**
 * Reads a saved drawing, a JSON string or a list, into operations. Anything that is not an object is dropped,
 * and points become numbers. Bad input gives an empty drawing rather than an error.
 */
export function parseOps(s: unknown): (Op & { d: number[] })[] {
  let a: unknown = [];
  try {
    a = typeof s === 'string' ? JSON.parse(s) : s || [];
  } catch {}
  if (!Array.isArray(a)) a = [];
  return (a as unknown[])
    .filter((o): o is Record<string, unknown> => !!o && typeof o === 'object')
    .map((o) => ({ ...o, d: Array.isArray(o.d) ? o.d.map(Number) : [] })) as (Op & { d: number[] })[];
}

/** A drawing as saved: JSON without any decoded pictures (`im`), which only exist on the device. */
export const opsJson = (ops: readonly object[]) => JSON.stringify(ops, (k, v) => (k === 'im' ? undefined : v));

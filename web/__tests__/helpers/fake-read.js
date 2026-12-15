// A fake read function, the shape student pages read the database through
// ((segments) => value or null, as database-rest.js's readPath gives), over
// an in-memory database tree. Each call is recorded, so a test can check
// which paths a page read.
import { vi } from 'vitest';

/**
 * @param {object} tree the database's contents, e.g. { questions: { q1: {...} } }
 * @returns {import('vitest').Mock & ((segments: string[]) => Promise<any>)}
 */
export function fakeRead(tree) {
  return vi.fn(async (segments) => {
    let value = tree;
    for (const segment of segments) {
      value = value !== null && typeof value === 'object' ? value[segment] : undefined;
    }
    return value ?? null;
  });
}

/** The paths a fakeRead was asked for, as "a/b" strings, in call order. */
export const readPaths = (read) => read.mock.calls.map(([segments]) => segments.join('/'));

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

/**
 * A read function whose every call waits until the test settles it, for a
 * load that is still in flight (a slow connection) or fails.
 * @returns {{ read: import('vitest').Mock & ((segments: string[]) => Promise<any>), fail: (error: Error) => void }}
 */
export function pendingRead() {
  let fail;
  const settled = new Promise((resolve, reject) => {
    fail = reject;
  });
  settled.catch(() => {}); // a read nobody made yet shouldn't warn
  return { read: vi.fn(() => settled), fail };
}

/**
 * A fakeRead over `tree` whose reads of the paths `held` picks wait until
 * the test releases them (or fails them), so a test can look at a page
 * while part of its load is still in flight.
 * @param {object} tree
 * @param {(segments: string[]) => boolean} held
 * @returns {{ read: import('vitest').Mock & ((segments: string[]) => Promise<any>), release: () => void, fail: (error: Error) => void }}
 */
export function heldRead(tree, held) {
  const answer = fakeRead(tree);
  let release;
  let fail;
  const gate = new Promise((resolve, reject) => {
    release = resolve;
    fail = reject;
  });
  gate.catch(() => {}); // a held read nobody made yet shouldn't warn
  const read = vi.fn(async (segments) => {
    if (held(segments)) await gate;
    return answer(segments);
  });
  return { read, release: () => release(), fail };
}

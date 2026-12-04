// The probe cases that pin what counts as a fixed wait (CLAUDE.md's "Wait for
// completion, never a fixed time"): each is a piece of source and how many
// fixed waits the rule (web/scripts/fixed-waits-rule.js) finds in it. One table
// drives the rule's tests and the repo-wide scan's planted-file test.

/** @type {{ name: string, code: string }[]} Fixed waits: each is reported once. */
export const SHOULD_FLAG = [
  { name: 'page.waitForTimeout', code: 'await page.waitForTimeout(300);' },
  { name: "page['waitForTimeout'] (computed)", code: "await page['waitForTimeout'](300);" },
  { name: 'page[`waitForTimeout`] (template key)', code: 'await page[`waitForTimeout`](300);' },
  { name: 'waitForTimeout taken off the page without calling it', code: 'const wait = page.waitForTimeout;' },
  { name: 'waitForTimeout destructured off the page', code: 'const { waitForTimeout } = page;' },
  { name: 'resolve as the setTimeout callback', code: 'await new Promise((resolve) => setTimeout(resolve, 100));' },
  { name: 'a variable delay, as in a sleep(ms) helper', code: 'export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));' },
  { name: 'window.setTimeout', code: 'await new Promise((r) => window.setTimeout(r, 50));' },
  { name: 'globalThis.setTimeout', code: 'await new Promise((r) => globalThis.setTimeout(r, 50));' },
  { name: 'an arrow callback that calls resolve', code: 'await new Promise((resolve) => setTimeout(() => resolve(), 100));' },
  { name: 'a block-body arrow callback that calls resolve', code: 'await new Promise((resolve) => setTimeout(() => { resolve(); }, 100));' },
  { name: 'function expressions throughout', code: 'await new Promise(function (done) { setTimeout(function () { done(); }, 100); });' },
  { name: 'resolve.bind(...)', code: "await new Promise((resolve) => setTimeout(resolve.bind(null, 'x'), 100));" },
  { name: 'resolve.call(...) in the callback', code: 'await new Promise((resolve) => setTimeout(() => resolve.call(null), 100));' },
  { name: 'a statement before the setTimeout', code: 'await new Promise((resolve) => { const ms = 100; setTimeout(resolve, ms); });' },
  { name: 'an async executor', code: 'await new Promise(async (resolve) => setTimeout(resolve, 100));' },
  { name: 'resolve called deep inside the callback', code: 'await new Promise((resolve) => setTimeout(() => { if (ready) { [1].forEach(() => resolve()); } }, 100));' },
  { name: 'named import from timers/promises', code: "import { setTimeout as sleep } from 'node:timers/promises';" },
  { name: 'namespace import of timers/promises', code: "import * as t from 'node:timers/promises';" },
  { name: 'default import of timers/promises', code: "import timers from 'timers/promises';" },
  { name: 'dynamic import of timers/promises', code: "const { setTimeout: sleep } = await import('node:timers/promises');" },
  { name: 'require of timers/promises', code: "const { setTimeout: sleep } = require('node:timers/promises');" },
  { name: 'promisify(setTimeout)', code: "import { promisify } from 'node:util'; const sleep = promisify(setTimeout);" },
  { name: 'a sleep in a Promise subclass', code: 'await new Deferred((resolve) => setTimeout(resolve, 100));' },
  { name: 'createRequire’s require of timers/promises', code: "const sleep = createRequire(import.meta.url)('timers/promises').setTimeout;" },
  { name: 'util.promisify(globalThis.setTimeout)', code: "import util from 'node:util'; const sleep = util.promisify(globalThis.setTimeout);" },
];

/** @type {{ name: string, code: string }[]} Not fixed waits: nothing is reported. */
export const SHOULD_PASS = [
  { name: 'a zero-delay setTimeout, which yields to queued work', code: 'await new Promise((resolve) => setTimeout(resolve, 0));' },
  { name: 'a setTimeout with no delay, which is zero', code: 'await new Promise((resolve) => setTimeout(resolve));' },
  { name: 'reject as the callback: a timeout, not a wait', code: 'await new Promise((_, reject) => setTimeout(reject, 5000));' },
  { name: 'a timeout that rejects while something else resolves', code: "new Promise((resolve, reject) => { setTimeout(() => reject(new Error('timed out')), 5000); emitter.once('done', resolve); });" },
  { name: 'a delay that is behaviour inside a promise that resolves on something else', code: "new Promise((resolve) => { const tick = () => el.focus(); setTimeout(tick, 100); input.addEventListener('change', () => resolve(input.value)); });" },
  { name: 'a debounce', code: 'let timer; export const later = (fn) => { clearTimeout(timer); timer = setTimeout(fn, 300); };' },
  { name: 'a shadowed name that is not the executor’s resolve', code: 'new Promise((resolve) => { emitter.once("done", resolve); const run = (resolve) => setTimeout(resolve, 100); run(log); });' },
  { name: 'a member named by a variable, which may be anything', code: "const waitForTimeout = 'goto'; await page[waitForTimeout](url);" },
  { name: 'resolve handed to a callback API that takes an argument after it', code: "await new Promise((resolve) => process.nextTick(resolve, 'ready'));" },
  { name: 'a delay before listening for the real signal', code: "await new Promise((resolve) => setTimeout(() => emitter.once('done', resolve), 100));" },
  { name: 'setTimeout handed to something other than promisify', code: 'expect(setTimeout).toHaveBeenCalledTimes(1);' },
  { name: 'fake-timer advances', code: 'vi.advanceTimersByTime(100); await clock.advance(100);' },
  { name: 'other timers/ modules and promisify of something else', code: "import { setTimeout } from 'node:timers'; import { promisify } from 'node:util'; const read = promisify(readFile);" },
  { name: 'an executor with no parameters, so nothing it resolves', code: 'await new Promise(() => setTimeout(done, 100));' },
  { name: 'resolve as a computed key, not called', code: 'await new Promise((resolve) => setTimeout(() => table[resolve], 100));' },
  { name: 'a member of resolve named by a variable, which may be anything', code: 'await new Promise((resolve) => setTimeout(() => resolve[key](), 100));' },
  { name: 'a waitFor that waits on a condition', code: 'await vi.waitFor(() => expect(x).toBe(1)); await page.waitForFunction(() => ready);' },
];

// @vitest-environment node
// The lint guard against fixed waits (CLAUDE.md's "Wait for completion, never
// a fixed time"), run through ESLint with web/'s own config, so these cases
// are what `npm run lint` reports.
import { describe, it, expect } from 'vitest';
import { ESLint } from 'eslint';
import { fileURLToPath } from 'url';

const webDir = fileURLToPath(new URL('../..', import.meta.url));
const eslint = new ESLint({ cwd: webDir });

/** The fixed-wait messages ESLint reports for `code` as if it were the file at `path` (under web/). */
async function fixedWaits(code, path) {
  const [result] = await eslint.lintText(code, { filePath: `${webDir}/${path}` });
  return result.messages.filter((m) => m.message.includes('Wait for completion, never a fixed time'));
}

describe('the fixed-wait lint guard', () => {
  it('rejects page.waitForTimeout in a check script', async () => {
    expect(await fixedWaits('export async function f(page) { await page.waitForTimeout(300); }\n', 'scripts/some-check.mjs'))
      .toHaveLength(1);
  });

  it('rejects a promise around a real non-zero setTimeout in a unit test', async () => {
    expect(await fixedWaits('await new Promise((resolve) => setTimeout(resolve, 100));\n', '__tests__/unit/some.test.js'))
      .toHaveLength(1);
  });

  it('allows a zero-delay setTimeout that yields to queued work', async () => {
    expect(await fixedWaits('await new Promise((resolve) => setTimeout(resolve, 0));\n', '__tests__/unit/some.test.js'))
      .toEqual([]);
  });

  it('rejects a fixed wait whose delay is a variable, as in a sleep(ms) helper', async () => {
    expect(await fixedWaits('export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));\n', 'scripts/helpers.js'))
      .toHaveLength(1);
  });

  it('rejects window.setTimeout and globalThis.setTimeout around a promise too', async () => {
    const code = 'await new Promise((r) => window.setTimeout(r, 50));\nawait new Promise((r) => globalThis.setTimeout(r, 50));\n';
    expect(await fixedWaits(code, '__tests__/unit/some.test.js')).toHaveLength(2);
  });

  it("rejects Node's promise setTimeout (timers/promises), which is a sleep", async () => {
    const code = "import { setTimeout as sleep } from 'node:timers/promises';\nawait sleep(100);\n";
    expect(await fixedWaits(code, 'scripts/some-check.mjs')).toHaveLength(1);
  });

  it('allows a setTimeout with no delay, which is zero', async () => {
    expect(await fixedWaits('await new Promise((resolve) => setTimeout(resolve));\n', '__tests__/unit/some.test.js'))
      .toEqual([]);
  });

  it('covers every file it lints, not just the checks and tests', async () => {
    const code = 'export const settle = () => new Promise((resolve) => setTimeout(resolve, 300));\n';
    expect(await fixedWaits(code, 'some-page.js')).toHaveLength(1);
    expect(await fixedWaits(code, 'clock/some-view.js')).toHaveLength(1);
  });

  it('allows a delay that is behaviour, not waiting: a debounce or a toast that stays up', async () => {
    const code = 'let timer;\nexport const later = (fn) => { clearTimeout(timer); timer = setTimeout(fn, 300); };\n';
    expect(await fixedWaits(code, 'some-page.js')).toEqual([]);
  });

  it('allows a delay that is behaviour inside a promise that waits on something else', async () => {
    const code = 'export const ask = (input) => new Promise((resolve) => {\n'
      + '  setTimeout(() => input.focus(), 100);\n'
      + "  input.addEventListener('change', () => resolve(input.value));\n"
      + '});\n';
    expect(await fixedWaits(code, 'some-page.js')).toEqual([]);
  });

  it('rejects a sleep that calls resolve from its own callback', async () => {
    expect(await fixedWaits('await new Promise((resolve) => setTimeout(() => resolve(), 100));\n', '__tests__/unit/some.test.js'))
      .toHaveLength(1);
  });
});

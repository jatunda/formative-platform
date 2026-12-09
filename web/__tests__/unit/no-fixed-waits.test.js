// @vitest-environment node
// The guard against fixed waits (CLAUDE.md's "Wait for completion, never a
// fixed time"): one rule (scripts/fixed-waits-rule.js), which `npm run lint`
// applies to web/ and the repo-wide scan below applies to every script and
// test in the repo (web/, functions/, scripts/, build.js), so CI's
// `npm run test:coverage` fails on a fixed wait anywhere.
import { describe, it, expect } from 'vitest';
import { ESLint } from 'eslint';
import { fileURLToPath } from 'url';
import { mkdtempSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, posix, relative, sep } from 'path';
import { fixedWaitsConfig, FIXED_WAITS_RULE } from '../../scripts/fixed-waits-rule.js';
import { SHOULD_FLAG, SHOULD_PASS } from '../helpers/fixed-wait-cases.js';

const webDir = fileURLToPath(new URL('../..', import.meta.url));
const repoRoot = join(webDir, '..');

/** Folders the scan skips: dependencies, build and coverage output, git, the issue tracker. */
const SKIPPED = new Set(['node_modules', 'dist', 'coverage', '.git', '.scratch']);

/**
 * Every .js, .mjs and .cjs file under `dir`, outside SKIPPED and dot-folders
 * other than .github (tool output and other worktrees live in those).
 * @param {string} dir @returns {string[]}
 */
function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const skipped = SKIPPED.has(entry.name) || (entry.name.startsWith('.') && entry.name !== '.github');
      return skipped ? [] : sourceFiles(path);
    }
    return /\.[cm]?js$/.test(entry.name) ? [path] : [];
  });
}

/**
 * Each fixed wait (or file the scan couldn't read) under `root`, as
 * `path:line message`, linted with the fixed-wait rule alone. Inline
 * `eslint-disable` comments don't switch it off.
 * @param {string} root @returns {Promise<string[]>}
 */
async function fixedWaitsIn(root) {
  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    allowInlineConfig: false,
    overrideConfig: [
      { languageOptions: { ecmaVersion: 'latest', sourceType: 'module' } },
      { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs' } },
      fixedWaitsConfig,
    ],
  });
  const results = await eslint.lintFiles(sourceFiles(root));
  return results.flatMap((result) => result.messages
    .filter((m) => m.fatal || m.ruleId === FIXED_WAITS_RULE)
    .map((m) => `${relative(root, result.filePath).split(sep).join('/')}:${m.line} ${m.message}`));
}

/** What `npm run lint` (web/'s own config) reports as fixed waits in `code`, as if it were a check script. */
async function linted(code) {
  const [result] = await new ESLint({ cwd: webDir }).lintText(code, { filePath: join(webDir, 'scripts/probe.mjs') });
  return result.messages.filter((m) => m.fatal || m.ruleId === FIXED_WAITS_RULE);
}

describe("web/'s lint rule against fixed waits", () => {
  it.each(SHOULD_FLAG)('flags $name', async ({ code }) => {
    expect(await linted(code)).toHaveLength(1);
  });

  it.each(SHOULD_PASS)('allows $name', async ({ code }) => {
    expect(await linted(code)).toEqual([]);
  });

  it("points to CLAUDE.md's \"Wait for completion, never a fixed time\" section", async () => {
    const [message] = await linted(SHOULD_FLAG[0].code);
    expect(message.message).toMatch(/^Wait for completion, never a fixed time \(CLAUDE\.md\)/);
  });

  it.each(['// fixed-wait-ok:', '// fixed-wait-ok', '// fixed-wait-ok because the toast stays up', '// fixed-wait-ok-ish', '// fixed-wait-ok::', '// fixed-wait-ok:: x'])('says a %s comment exempts nothing without a reason', async (comment) => {
    const [message] = await linted(`await new Promise((r) => setTimeout(r, 3000)); ${comment}`);
    expect(message.message).toMatch(/^Wait for completion, never a fixed time \(CLAUDE\.md\).*fixed-wait-ok.*only with a reason/);
  });

  it.each([
    "import { setTimeout as sleep } from 'node:timers/promises'; // fixed-wait-ok: the toast stays up for 3s",
    "import { promisify } from 'node:util';\n// fixed-wait-ok: the toast stays up for 3s\nconst sleep = promisify(setTimeout);",
    "import { promises } from 'node:timers'; // fixed-wait-ok:",
    "import { promisify } from 'node:util';\n// fixed-wait-ok: the toast stays up for 3s\nimport 'node:timers/promises';",
  ])('says fixed-wait-ok does not apply to a sleep factory, and to use a timer call (%s)', async (code) => {
    const [message] = await linted(code);
    expect(message.message).toMatch(/^Wait for completion, never a fixed time \(CLAUDE\.md\).*fixed-wait-ok.*doesn't apply.*timer call/);
  });

  it.each([SHOULD_FLAG[0].code, "import { setTimeout as sleep } from 'node:timers/promises';"])('does not mention fixed-wait-ok when there is no such comment (%s)', async (code) => {
    const [message] = await linted(code);
    expect(message.message).not.toMatch(/fixed-wait-ok/);
  });
});

describe('the repo-wide scan for fixed waits', () => {
  it('finds none in any script, test or page in the repo', async () => {
    expect(await fixedWaitsIn(repoRoot)).toEqual([]);
  }, 60_000);

  it('catches every kind of fixed wait in web/, functions/, scripts/ and the root', async () => {
    const root = mkdtempSync(join(tmpdir(), 'fixed-waits-'));
    try {
      const places = ['web/__tests__/unit', 'functions/test', 'scripts', '.'];
      for (const place of places) {
        mkdirSync(join(root, place), { recursive: true });
        SHOULD_FLAG.forEach(({ code }, i) => writeFileSync(join(root, place, `probe-${i}.mjs`), `${code}\n`));
      }
      const found = await fixedWaitsIn(root);
      const flagged = (place) => SHOULD_FLAG.map((_, i) => found.filter((f) => f.startsWith(`${posix.join(place, `probe-${i}.mjs`)}:`) && f.includes(' Wait for completion')).length);
      for (const place of places) expect(flagged(place)).toEqual(SHOULD_FLAG.map(() => 1));
      expect(found).toHaveLength(places.length * SHOULD_FLAG.length);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('allows every case that is not a fixed wait, in web/, functions/, scripts/ and the root', async () => {
    const root = mkdtempSync(join(tmpdir(), 'fixed-waits-'));
    try {
      for (const place of ['web/__tests__/unit', 'functions/test', 'scripts', '.']) {
        mkdirSync(join(root, place), { recursive: true });
        SHOULD_PASS.forEach(({ code }, i) => writeFileSync(join(root, place, `probe-${i}.mjs`), `${code}\n`));
      }
      expect(await fixedWaitsIn(root)).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('honours a reasoned fixed-wait-ok comment, though not eslint-disable', async () => {
    const root = mkdtempSync(join(tmpdir(), 'fixed-waits-'));
    try {
      writeFileSync(join(root, 'disabled.mjs'), '// eslint-disable-next-line formative/no-fixed-waits\nawait new Promise((r) => setTimeout(r, 3000));\n');
      writeFileSync(join(root, 'exempt.mjs'), '// fixed-wait-ok: the toast stays up for 3s\nawait new Promise((r) => setTimeout(r, 3000));\n');
      expect((await fixedWaitsIn(root)).map((f) => f.split(' ')[0])).toEqual(['disabled.mjs:2']);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('skips dependencies, build and coverage output, git, the issue tracker and tool output, and other file types', async () => {
    const root = mkdtempSync(join(tmpdir(), 'fixed-waits-'));
    try {
      const files = ['node_modules/a.js', 'web/dist/b.js', 'web/coverage/c.js', '.git/d.js', '.scratch/e.js',
        '.claude/worktrees/f.js', 'web/g.ts', 'notes.md', '.github/h.js', 'build.js', 'functions/i.cjs', 'scripts/j.mjs'];
      for (const file of files) {
        mkdirSync(join(root, file, '..'), { recursive: true });
        writeFileSync(join(root, file), 'page.waitForTimeout(1);\n');
      }
      expect((await fixedWaitsIn(root)).map((f) => f.split(':')[0]).sort())
        .toEqual(['.github/h.js', 'build.js', 'functions/i.cjs', 'scripts/j.mjs']);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

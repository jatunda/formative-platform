// functions/' guard against fixed waits (CLAUDE.md's "Wait for completion,
// never a fixed time"): ESLint enforces it in web/, and this does here, so a
// Playwright test or script added to functions/ is caught too.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readdirSync, readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, relative } = require("node:path");
const { fixedWaits } = require("./fixed-waits");

const functionsDir = join(__dirname, "..");
/** Folders that aren't ours to check: dependencies and the built bundle. */
const SKIPPED = new Set(["node_modules", "dist"]);

/** Every JavaScript file under `dir`, outside SKIPPED. @param {string} dir @returns {string[]} */
function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return SKIPPED.has(entry.name) ? [] : sourceFiles(path);
    return /\.(c|m)?js$/.test(entry.name) ? [path] : [];
  });
}

test("the check reads every script and test, whatever its extension, but not dependencies or the bundle", () => {
  const dir = mkdtempSync(join(tmpdir(), "fixed-waits-"));
  try {
    for (const file of ["node_modules/a.js", "dist/index.js", "test/b.test.js", "scripts/c.mjs", "d.cjs", "notes.md"]) {
      mkdirSync(join(dir, file, ".."), { recursive: true });
      writeFileSync(join(dir, file), "");
    }
    assert.deepEqual(sourceFiles(dir).map((path) => relative(dir, path)).sort(), ["d.cjs", "scripts/c.mjs", "test/b.test.js"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("no file in functions/ waits a fixed time", () => {
  const found = sourceFiles(functionsDir)
    // This file's examples are strings, not waits.
    .filter((path) => path !== __filename)
    .flatMap((path) => fixedWaits(readFileSync(path, "utf8")).map((message) => `${relative(functionsDir, path)} ${message}`));
  assert.deepEqual(found, [], `Fixed waits found (see CLAUDE.md's "Wait for completion, never a fixed time"):\n${found.join("\n")}`);
});

test("page.waitForTimeout is a fixed wait", () => {
  assert.equal(fixedWaits("await page.waitForTimeout(300);\n").length, 1);
});

test("a promise that a non-zero setTimeout resolves is a fixed wait", () => {
  assert.equal(fixedWaits("await new Promise((resolve) => setTimeout(resolve, 100));\n").length, 1);
});

test("a zero-delay setTimeout, or one with no delay, yields to queued work and is allowed", () => {
  assert.deepEqual(fixedWaits("await new Promise((resolve) => setTimeout(resolve, 0));\n"), []);
  assert.deepEqual(fixedWaits("await new Promise((resolve) => setTimeout(resolve));\n"), []);
});

test("a sleep(ms) helper, window.setTimeout and a callback that calls resolve are all fixed waits", () => {
  assert.equal(fixedWaits("const sleep = (ms) => new Promise(r => setTimeout(r, ms));\n").length, 1);
  assert.equal(fixedWaits("await new Promise((r) => window.setTimeout(r, 50));\n").length, 1);
  assert.equal(fixedWaits("await new Promise(function (done) { setTimeout(() => done(), 50); });\n").length, 1);
});

test("a delay that is behaviour inside a promise waiting on something else is allowed", () => {
  const source = "new Promise((resolve) => {\n  setTimeout(() => input.focus(), 100);\n  input.onchange = () => resolve(input.value);\n});\n";
  assert.deepEqual(fixedWaits(source), []);
});

test("Node's promise setTimeout (timers/promises) is a sleep", () => {
  assert.equal(fixedWaits("const { setTimeout: sleep } = require('node:timers/promises');\n").length, 1);
  assert.equal(fixedWaits("import { setTimeout } from 'timers/promises';\n").length, 1);
});

test("a message names the line and points to CLAUDE.md's section", () => {
  assert.deepEqual(fixedWaits("\n\nawait page.waitForTimeout(1);\n"),
    ["line 3: Wait for completion, never a fixed time (CLAUDE.md): wait on a signal or condition, not page.waitForTimeout"]);
});

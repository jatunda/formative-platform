// Finds fixed waits in a source file, for functions/' guard
// (no-fixed-waits.test.js): what web/'s ESLint rule (no-restricted-syntax in
// web/eslint.config.js) rejects there, matched on the text, since functions/
// has no linter.

const MESSAGE = `Wait for completion, never a fixed time (CLAUDE.md): wait on a signal or condition`;

const PATTERNS = [
  { pattern: /\.waitForTimeout\s*\(/g, what: "page.waitForTimeout" },
  // A sleep: a promise whose executor starts a setTimeout that resolves it
  // (its callback is resolve, or calls it) after a delay other than 0.
  {
    pattern: /new\s+Promise\s*\(\s*(?:function\s*)?\(?\s*(\w+)[^)=]*\)?\s*(?:=>)?\s*\{?\s*(?:(?:window|globalThis)\.)?setTimeout\s*\(\s*(?:\1|\(\)\s*=>\s*\1\s*\(\s*\))\s*,(?!\s*0\s*\))/g,
    what: "a promise around a real setTimeout",
  },
  {
    pattern: /\bsetTimeout\b[^;\n]*?(?:from|require\s*\()\s*['"](?:node:)?timers\/promises['"]/g,
    what: "a sleep from timers/promises",
  },
];

/**
 * One message per fixed wait in `source`, naming its line.
 * @param {string} source @returns {string[]}
 */
function fixedWaits(source) {
  return PATTERNS.flatMap(({ pattern, what }) => [...source.matchAll(pattern)].map((match) => {
    const line = source.slice(0, match.index).split("\n").length;
    return `line ${line}: ${MESSAGE}, not ${what}`;
  }));
}

module.exports = { fixedWaits };

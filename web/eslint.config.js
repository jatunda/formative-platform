import js from '@eslint/js';
import globals from 'globals';

// CLAUDE.md's "Wait for completion, never a fixed time": a check, test or
// script waits on the thing it is waiting for, never a fixed sleep.
const FIXED_WAIT = 'Wait for completion, never a fixed time (CLAUDE.md): wait on a signal or condition';

export default [
  { ignores: ['dist/', 'coverage/', 'node_modules/'] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser },
    },
    rules: {
      // Unused parameters are mostly stubs and callbacks matching a signature;
      // rest siblings drop a key on purpose (e.g. a state saved before it existed).
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }],
      // Browsers can silently block confirm(), leaving a button looking dead:
      // ask through the in-app dialog (confirm-dialog.js) instead.
      'no-restricted-globals': ['error', { name: 'confirm', message: 'Use showConfirm from confirm-dialog.js.' }],
      'no-restricted-properties': ['error', { object: 'window', property: 'confirm', message: 'Use showConfirm from confirm-dialog.js.' }],
      // Database writes go through the database modules (*database-utils.js,
      // realtime-store.js), so each path has one writer with its error handling.
      'no-restricted-syntax': ['error',
        { selector: "CallExpression[callee.property.name='waitForTimeout']",
          message: `${FIXED_WAIT} (a locator assertion, waitForFunction, waitForResponse), not page.waitForTimeout.` },
        // A sleep: a promise that a non-zero setTimeout resolves (its callback is
        // resolve, or calls it), so not a delay that is behaviour inside a promise.
        { selector: 'NewExpression[callee.name="Promise"] CallExpression'
            + ':matches([callee.name="setTimeout"], [callee.property.name="setTimeout"])'
            + '[arguments.length>1]:not([arguments.1.value=0])'
            + ':matches([arguments.0.type="Identifier"], [arguments.0.body.callee.type="Identifier"])',
          message: `${FIXED_WAIT} (vi.waitFor, or fake timers with vi.advanceTimersByTime), not a promise around a real setTimeout.` },
        { selector: "ImportDeclaration[source.value=/^(node:)?timers.promises$/] ImportSpecifier[imported.name='setTimeout']",
          message: `${FIXED_WAIT}, not a sleep from timers/promises.` },
      ],
      'no-restricted-imports': ['error', {
        // Any Firebase version, so an upgrade can't quietly switch this off.
        patterns: [{
          regex: 'firebasejs/[^/]+/firebase-database\\.js$',
          importNames: ['set', 'update', 'push', 'remove', 'runTransaction'],
          message: 'Write through a *database-utils.js helper (or add one there).',
        }],
      }],
    },
  },
  {
    files: ['*database-utils.js', 'realtime-store.js'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    files: ['__tests__/**', '*.config.js', 'scripts/**'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // Tests stub the browser's confirm to prove the app never calls it.
    files: ['__tests__/**'],
    rules: { 'no-restricted-globals': 'off', 'no-restricted-properties': 'off' },
  },
];

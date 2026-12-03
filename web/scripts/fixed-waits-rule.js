// @ts-check
// CLAUDE.md's "Wait for completion, never a fixed time", as one ESLint rule.
// `npm run lint` applies it to web/ (eslint.config.js), and the repo-wide scan
// in __tests__/unit/no-fixed-waits.test.js applies it to every script and test
// in the repo (web/, functions/, scripts/, build.js). Its cases are in
// __tests__/helpers/fixed-wait-cases.js.
//
// A fixed wait is any of:
// - Playwright's waitForTimeout, however it is reached;
// - a promise that a real non-zero setTimeout resolves: the timer's callback is
//   the executor's first parameter (`new X(executor)`, so a Promise subclass
//   too), that parameter bound, or a function that calls it;
// - Node's timers/promises (imported, required or dynamically imported), and
//   promisify(setTimeout): both are sleeps.
// Allowed: a zero-delay (or no-delay) setTimeout, which yields to queued work;
// a timer that rejects (a timeout) or does something else while the promise
// waits on a real signal; fake-timer advances.

const PREFIX = 'Wait for completion, never a fixed time (CLAUDE.md): wait on a signal or condition';

const messages = {
  waitForTimeout: `${PREFIX} (a locator assertion, waitForFunction, waitForResponse), not page.waitForTimeout.`,
  promiseTimer: `${PREFIX} (vi.waitFor, or fake timers with vi.advanceTimersByTime), not a promise a real setTimeout resolves.`,
  timersPromises: `${PREFIX}, not a sleep from timers/promises.`,
  promisify: `${PREFIX}, not promisify(setTimeout), which is a sleep.`,
};

/** @typedef {import('estree').Node} Node */

/** The name a non-computed or literal-computed member or key reads. @param {Node} key @param {boolean} computed */
function keyName(key, computed) {
  if (!computed && key.type === 'Identifier') return key.name;
  if (key.type === 'Literal' && typeof key.value === 'string') return key.value;
  if (key.type === 'TemplateLiteral') return key.quasis[0].value.cooked;
  return undefined;
}

/** Whether `node` is setTimeout itself or any `x.setTimeout` (window, globalThis, timers). @param {Node} node */
function isSetTimeout(node) {
  if (node.type === 'Identifier') return node.name === 'setTimeout';
  return node.type === 'MemberExpression' && keyName(node.property, node.computed) === 'setTimeout';
}

/** Whether a module specifier names Node's promise timers. @param {Node | null | undefined} source */
function isTimersPromises(source) {
  return source?.type === 'Literal' && /^(node:)?timers\/promises$/.test(String(source.value));
}

/** A setTimeout call with a real delay: given, and not the literal 0. @param {Node | null | undefined} node */
function isDelayedTimer(node) {
  if (node?.type !== 'CallExpression' || !isSetTimeout(node.callee)) return false;
  const delay = node.arguments[1];
  return delay !== undefined && !(delay.type === 'Literal' && delay.value === 0);
}

/** @type {import('eslint').Rule.RuleModule} */
const noFixedWaits = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow fixed waits: wait for completion, never a fixed time (CLAUDE.md).' },
    schema: [],
    messages,
  },
  create(context) {
    const { sourceCode } = context;
    /** @param {Node} node */
    const parentOf = (node) => sourceCode.getAncestors(node).at(-1);

    /**
     * Whether the executor's first parameter, read at `identifier`, is what a
     * delayed setTimeout calls back: the callback itself, bound, or called
     * (directly, or through call/apply) inside a function that is the callback.
     * @param {import('estree').Identifier} identifier @param {Node} executor
     */
    function resolvesThroughTimer(identifier, executor) {
      /** @type {Node} */
      let node = identifier;
      let parent = parentOf(node);
      if (parent?.type === 'MemberExpression' && parent.object === node && keyName(parent.property, parent.computed) === 'bind') {
        // The call to bind, whose result is what the timer gets.
        node = /** @type {Node} */ (parentOf(parent));
        parent = parentOf(node);
      }
      if (parent?.type === 'CallExpression' && parent.arguments[0] === node) return isDelayedTimer(parent);
      // Otherwise it counts if it is called inside what a delayed setTimeout calls back.
      const viaCallApply = parent?.type === 'MemberExpression' && parent.object === node
        && ['call', 'apply'].includes(keyName(parent.property, parent.computed) ?? '');
      const callee = viaCallApply ? /** @type {Node} */ (parent) : node;
      const call = viaCallApply ? parentOf(callee) : parent;
      if (call?.type !== 'CallExpression' || call.callee !== callee) return false;
      const ancestors = sourceCode.getAncestors(identifier);
      return ancestors.slice(ancestors.indexOf(executor) + 1).some(isDelayedTimer);
    }

    return {
      MemberExpression(node) {
        if (keyName(node.property, node.computed) === 'waitForTimeout') context.report({ node, messageId: 'waitForTimeout' });
      },
      'ObjectPattern > Property'(/** @type {import('estree').Property} */ node) {
        if (keyName(node.key, node.computed) === 'waitForTimeout') context.report({ node, messageId: 'waitForTimeout' });
      },
      ImportDeclaration(node) {
        if (isTimersPromises(node.source)) context.report({ node, messageId: 'timersPromises' });
      },
      ImportExpression(node) {
        if (isTimersPromises(node.source)) context.report({ node, messageId: 'timersPromises' });
      },
      CallExpression(node) {
        const { callee } = node;
        // require('timers/promises'), or a require from createRequire.
        if (isTimersPromises(node.arguments[0])) {
          context.report({ node, messageId: 'timersPromises' });
        }
        const name = callee.type === 'Identifier' ? callee.name
          : callee.type === 'MemberExpression' ? keyName(callee.property, callee.computed) : undefined;
        if (name === 'promisify' && node.arguments[0] && isSetTimeout(node.arguments[0])) {
          context.report({ node, messageId: 'promisify' });
        }
      },
      NewExpression(node) {
        // new Promise(executor), or a Promise subclass's.
        const executor = node.arguments[0];
        if (executor?.type !== 'ArrowFunctionExpression' && executor?.type !== 'FunctionExpression') return;
        const resolve = sourceCode.getDeclaredVariables(executor).find((v) => v.defs[0]?.name === executor.params[0]);
        for (const { identifier } of resolve?.references ?? []) {
          if (resolvesThroughTimer(/** @type {import('estree').Identifier} */ (identifier), executor)) {
            context.report({ node: identifier, messageId: 'promiseTimer' });
          }
        }
      },
    };
  },
};

/** The rule's name in a config, as ESLint reports it (a message's ruleId). */
export const FIXED_WAITS_RULE = 'formative/no-fixed-waits';

/** A flat-config entry that turns the rule on: web/'s eslint.config.js and the repo-wide scan both use it. */
export const fixedWaitsConfig = {
  plugins: { formative: { rules: { 'no-fixed-waits': noFixedWaits } } },
  rules: { [FIXED_WAITS_RULE]: /** @type {const} */ ('error') },
};

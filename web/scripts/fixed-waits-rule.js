// @ts-check
// CLAUDE.md's "Wait for completion, never a fixed time", as one ESLint rule.
// `npm run lint` applies it to web/ (eslint.config.js), and the repo-wide scan
// in __tests__/unit/no-fixed-waits.test.js applies it to every script and test
// in the repo (web/, functions/, scripts/, build.js). Its cases are in
// __tests__/helpers/fixed-wait-cases.js.
//
// A fixed wait is any of:
// - Playwright's waitForTimeout, however it is reached;
// - a promise that a real non-zero timer (setTimeout or setInterval) resolves:
//   the timer's callback is the resolver, the resolver bound, or a function
//   that calls it. The resolver is a `new X(executor)`'s first parameter (so a
//   Promise subclass's too), a variable it is assigned to, or
//   Promise.withResolvers()' resolve (destructured, or read as `.resolve`);
// - Node's timers/promises (imported, required or dynamically imported),
//   timers' `promises` (the same module), and promisify(setTimeout).
// A timer is setTimeout or setInterval, any `x.setTimeout`, one imported from
// timers under another name, or a variable set to one (`const st = setTimeout`,
// `const { setTimeout: st } = globalThis`), found through ESLint's scopes.
// Allowed: a zero-delay (or no-delay) timer, which yields to queued work; a
// timer that rejects (a timeout) or does something else while the promise
// waits on a real signal; fake-timer advances.
//
// Known limits (not caught): an executor that is a named function rather than
// written inline, a resolver read by index (`(...args) => setTimeout(args[0], 100)`)
// or stored on an object (`this.done = resolve`), and an alias of a timer, timers
// or a resolver more than one assignment deep (`const a = setTimeout; const b = a`).

const PREFIX = 'Wait for completion, never a fixed time (CLAUDE.md): wait on a signal or condition';

const messages = {
  waitForTimeout: `${PREFIX} (a locator assertion, waitForFunction, waitForResponse), not page.waitForTimeout.`,
  promiseTimer: `${PREFIX} (vi.waitFor, or fake timers with vi.advanceTimersByTime), not a promise a real setTimeout or setInterval resolves.`,
  timersPromises: `${PREFIX}, not a sleep from timers/promises (or timers' promises).`,
  promisify: `${PREFIX}, not promisify(setTimeout), which is a sleep.`,
};

const TIMERS = ['setTimeout', 'setInterval'];

/** @typedef {import('estree').Node} Node */
/** @typedef {import('eslint').Scope.Variable} Variable */

/** The name a non-computed or literal-computed member or key reads. @param {Node} key @param {boolean} computed */
function keyName(key, computed) {
  if (!computed && key.type === 'Identifier') return key.name;
  if (key.type === 'Literal' && typeof key.value === 'string') return key.value;
  if (key.type === 'TemplateLiteral') return key.quasis[0].value.cooked;
  return undefined;
}

/** Whether a module specifier names Node's promise timers. @param {Node | null | undefined} source */
function isTimersPromises(source) {
  return source?.type === 'Literal' && /^(node:)?timers\/promises$/.test(String(source.value));
}

/** Whether a module specifier names Node's timers. @param {Node | null | undefined} source */
function isTimers(source) {
  return source?.type === 'Literal' && /^(node:)?timers$/.test(String(source.value));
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

    /** The variable an identifier names, through the scopes it is in (null for an undeclared global). @param {import('estree').Identifier} identifier */
    function variableOf(identifier) {
      for (let scope = /** @type {import('eslint').Scope.Scope | null} */ (sourceCode.getScope(identifier)); scope; scope = scope.upper) {
        const variable = scope.set.get(identifier.name);
        if (variable) return variable;
      }
      return null;
    }

    /** The variable's definition as `const x = init` (or let, var), if that is how it is defined. @param {Variable | null} variable */
    function declaratorOf(variable) {
      const def = variable?.defs[0];
      return def?.type === 'Variable' && def.node.id === def.name ? def.node : undefined;
    }

    /**
     * Whether `node` is a timer (one of `names`): the global, any `x.setTimeout`,
     * one imported from timers, or a variable set to one (`aliases` assignments deep).
     * @param {Node} node @param {string[]} names @param {number} aliases
     * @returns {boolean}
     */
    function isTimer(node, names, aliases) {
      if (node.type === 'MemberExpression') return names.includes(String(keyName(node.property, node.computed)));
      if (node.type !== 'Identifier') return false;
      const variable = variableOf(node);
      const def = variable?.defs[0];
      // A global: declared by the config's globals, or not at all.
      if (!def) return names.includes(node.name);
      if (def.type === 'ImportBinding') {
        return def.node.type === 'ImportSpecifier' && isTimers(def.parent.source) && names.includes(String(keyName(def.node.imported, false)));
      }
      if (aliases === 0 || def.type !== 'Variable') return false;
      const init = declaratorOf(variable)?.init;
      if (init) return isTimer(init, names, aliases - 1);
      // const { setTimeout: st } = globalThis
      const property = parentOf(def.name);
      return property?.type === 'Property' && names.includes(String(keyName(property.key, property.computed)));
    }

    /** A timer call with a real delay: given, and not the literal 0. @param {Node | null | undefined} node */
    function isDelayedTimer(node) {
      if (node?.type !== 'CallExpression' || !isTimer(node.callee, TIMERS, 1)) return false;
      const delay = node.arguments[1];
      return delay !== undefined && !(delay.type === 'Literal' && delay.value === 0);
    }

    /**
     * Whether `node` is Node's timers module: required, dynamically imported
     * (awaited), imported whole, or a variable set to one of those.
     * @param {Node | null | undefined} node @param {number} aliases @returns {boolean}
     */
    function isTimersModule(node, aliases) {
      if (node?.type === 'AwaitExpression') return isTimersModule(node.argument, aliases);
      if (node?.type === 'ImportExpression') return isTimers(node.source);
      if (node?.type === 'CallExpression') return isTimers(node.arguments[0]);
      if (node?.type !== 'Identifier') return false;
      const variable = variableOf(node);
      const def = variable?.defs[0];
      if (def?.type === 'ImportBinding') return isTimers(def.parent.source);
      return aliases > 0 && isTimersModule(declaratorOf(variable)?.init, aliases - 1);
    }

    /**
     * Whether the resolver, read at `node`, is what a delayed timer calls back:
     * the callback itself, bound, or called (directly, or through call/apply)
     * inside a function that is the callback. Only timers inside `scope` count
     * (the executor, or anywhere for a resolver outside one).
     * @param {Node} node @param {Node | null} scope
     */
    function resolvesThroughTimer(node, scope) {
      let read = node;
      let parent = parentOf(read);
      if (parent?.type === 'MemberExpression' && parent.object === read && keyName(parent.property, parent.computed) === 'bind') {
        // The call to bind, whose result is what the timer gets.
        read = /** @type {Node} */ (parentOf(parent));
        parent = parentOf(read);
      }
      if (parent?.type === 'CallExpression' && parent.arguments[0] === read) return isDelayedTimer(parent);
      // Otherwise it counts if it is called inside what a delayed timer calls back.
      const viaCallApply = parent?.type === 'MemberExpression' && parent.object === read
        && /^(call|apply)$/.test(String(keyName(parent.property, parent.computed)));
      const callee = viaCallApply ? /** @type {Node} */ (parent) : read;
      const call = viaCallApply ? parentOf(callee) : parent;
      if (call?.type !== 'CallExpression' || call.callee !== callee) return false;
      const ancestors = sourceCode.getAncestors(node);
      return ancestors.slice(scope ? ancestors.indexOf(scope) + 1 : 0).some(isDelayedTimer);
    }

    /**
     * Reports each read of a resolver that a delayed timer calls back,
     * following it (when `follow`) one assignment into another variable
     * (`done = resolve`, `const done = resolve`).
     * @param {Variable | null | undefined} variable @param {Node | null} scope @param {boolean} follow
     */
    function checkResolver(variable, scope, follow) {
      for (const reference of variable?.references ?? []) {
        const identifier = /** @type {import('estree').Identifier} */ (reference.identifier);
        const parent = parentOf(identifier);
        if (parent?.type === 'AssignmentExpression' && parent.right === identifier && parent.left.type === 'Identifier') {
          if (follow) checkResolver(variableOf(parent.left), null, false);
        } else if (parent?.type === 'VariableDeclarator' && parent.init === identifier) {
          if (follow) checkResolver(sourceCode.getDeclaredVariables(parent)[0], null, false);
        } else if (resolvesThroughTimer(identifier, scope)) {
          context.report({ node: identifier, messageId: 'promiseTimer' });
        }
      }
    }

    return {
      MemberExpression(node) {
        const name = keyName(node.property, node.computed);
        if (name === 'waitForTimeout') context.report({ node, messageId: 'waitForTimeout' });
        // timers.promises: required, imported or dynamically imported.
        if (name === 'promises' && isTimersModule(node.object, 1)) context.report({ node, messageId: 'timersPromises' });
      },
      'ObjectPattern > Property'(/** @type {import('estree').Property} */ node) {
        const name = keyName(node.key, node.computed);
        if (name === 'waitForTimeout') context.report({ node, messageId: 'waitForTimeout' });
        const declarator = parentOf(/** @type {Node} */ (parentOf(node)));
        if (name === 'promises' && declarator?.type === 'VariableDeclarator' && isTimersModule(declarator.init, 1)) {
          context.report({ node, messageId: 'timersPromises' });
        }
      },
      ImportDeclaration(node) {
        if (isTimersPromises(node.source)) context.report({ node, messageId: 'timersPromises' });
        if (!isTimers(node.source)) return;
        for (const specifier of node.specifiers) {
          if (specifier.type === 'ImportSpecifier' && keyName(specifier.imported, false) === 'promises') {
            context.report({ node: specifier, messageId: 'timersPromises' });
          }
        }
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
        if (name === 'promisify' && node.arguments[0] && isTimer(node.arguments[0], ['setTimeout'], 1)) {
          context.report({ node, messageId: 'promisify' });
        }
      },
      NewExpression(node) {
        // new Promise(executor), or a Promise subclass's.
        const executor = node.arguments[0];
        if (executor?.type !== 'ArrowFunctionExpression' && executor?.type !== 'FunctionExpression') return;
        checkResolver(sourceCode.getDeclaredVariables(executor).find((v) => v.defs[0]?.name === executor.params[0]), executor, true);
      },
      VariableDeclarator(node) {
        // Promise.withResolvers(): its resolve destructured, or read off the result.
        const { init, id } = node;
        if (init?.type !== 'CallExpression' || init.callee.type !== 'MemberExpression'
          || keyName(init.callee.property, init.callee.computed) !== 'withResolvers') return;
        const variables = sourceCode.getDeclaredVariables(node);
        if (id.type === 'ObjectPattern') {
          const property = id.properties.find((p) => p.type === 'Property' && keyName(p.key, p.computed) === 'resolve');
          checkResolver(variables.find((v) => property?.type === 'Property' && v.defs[0].name === property.value), null, true);
          return;
        }
        for (const reference of variables.flatMap((v) => v.references)) {
          const identifier = /** @type {import('estree').Identifier} */ (reference.identifier);
          const member = parentOf(identifier);
          if (member?.type === 'MemberExpression' && member.object === identifier
            && keyName(member.property, member.computed) === 'resolve' && resolvesThroughTimer(member, null)) {
            context.report({ node: member, messageId: 'promiseTimer' });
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

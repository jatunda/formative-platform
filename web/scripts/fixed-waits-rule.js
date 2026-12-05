// @ts-check
// CLAUDE.md's "Wait for completion, never a fixed time", as one ESLint rule.
// `npm run lint` applies it to web/ (eslint.config.js), and the repo-wide scan
// in __tests__/unit/no-fixed-waits.test.js applies it to every script and test
// in the repo (web/, functions/, scripts/, build.js). Its cases are in
// __tests__/helpers/fixed-wait-cases.js.
//
// A fixed wait is any of:
// - Playwright's waitForTimeout, read or called however it is reached (not
//   set: `config.waitForTimeout = 1`, `{ waitForTimeout: 1 }`);
// - a promise that a real non-zero timer (setTimeout or setInterval) resolves:
//   the timer's callback is the resolver, the resolver bound, or a function
//   that calls it. The resolver is a `new X(executor)`'s first parameter (so a
//   Promise subclass's too), a variable it is assigned to, or
//   Promise.withResolvers()' resolve (destructured, or read as `.resolve`);
// - Node's timers/promises (imported, required or dynamically imported),
//   timers' `promises` (the same module), and promisify(setTimeout).
// A timer is setTimeout or setInterval, any `x.setTimeout`, one imported from
// timers under another name, or a variable set to one (`const st = setTimeout`,
// `const { setTimeout: st } = globalThis`, or `let st; st = setTimeout` when
// that is its only write), found through ESLint's scopes.
// Allowed: a zero-delay (or no-delay) timer, which yields to queued work, also
// when the delay is a `const` set to 0; a timer that rejects (a timeout) or
// does something else while the promise waits on a real signal; a poll, a
// setInterval or a setTimeout whose callback starts itself again, where the
// callback calls the resolver only under a condition (an `if` or ternary
// branch, the right of `&&`/`||`/`??`, or after an `if (…) return` in its
// block); fake-timer advances. A one-shot setTimeout fires once, so it is a
// sleep whatever condition its callback checks.
//
// A delay that is behaviour, not waiting (how long a toast stays up), is
// exempt with `// fixed-wait-ok: <reason>`, trailing on the line the rule
// reports (it covers only that line), or alone on the line before the wait's
// own expression, however many lines it spans: the `new Promise(...)` its
// timer is in, or the timer call itself (always, and alone for an escaped
// resolver or withResolvers'). So one comment above a statement holding two
// waits covers at most the one that starts on that statement's first line.
// It needs exactly `fixed-wait-ok:` and a reason that is not blank and doesn't
// start with another colon; any other `// fixed-wait-ok…` exempts nothing.
// One reasoned comment covering the wait is enough; when none of those
// covering it gives a reason, the message says so. Only a timer-resolved
// promise and a waitForTimeout read or call are exemptible (each report says
// whether); a sleep factory (timers/promises, timers' promises,
// promisify(setTimeout)) never is, and its message then says so. The
// repo-wide scan honours it too, though it ignores eslint-disable.
//
// Known limits (not caught): an executor that is a named function rather than
// written inline, a resolver read by index (`(...args) => setTimeout(args[0], 100)`)
// or stored on an object (`this.done = resolve`), an alias of a timer, timers
// or a resolver more than one assignment deep (`const a = setTimeout; const b = a`)
// or written more than once, and a poll's condition and re-arm, which are
// trusted (any condition counts, even one that is always true, and a re-arm
// counts on any path, even the one that resolves; a re-arm is any reference to
// the callback's own name, an enclosing function or a `let` assigned once, or a
// call to the member the enclosing function is assigned to, as `this.t()`).
// One comment exempts every wait that starts on its line. A reasoned exemption
// inside a hand-written `sleep(ms)` helper exempts every caller of the helper.

const PREFIX = 'Wait for completion, never a fixed time (CLAUDE.md): wait on a signal or condition';

/** Added to a message when a `// fixed-wait-ok` comment gives no reason. */
const NEEDS_REASON = ' A "// fixed-wait-ok: <reason>" comment exempts a delay that is behaviour only with a reason after the colon.';

/** Added to a sleep factory's message when a `// fixed-wait-ok` comment covers it. */
const NOT_FOR_FACTORY = ' A "// fixed-wait-ok: <reason>" comment doesn\'t apply to a sleep factory, which can make any number of sleeps: for a delay that is behaviour, use a timer call and exempt that.';

const messages = {
  waitForTimeout: `${PREFIX} (a locator assertion, waitForFunction, waitForResponse), not page.waitForTimeout.{{note}}`,
  promiseTimer: `${PREFIX} (vi.waitFor, or fake timers with vi.advanceTimersByTime), not a promise a real setTimeout or setInterval resolves.{{note}}`,
  timersPromises: `${PREFIX}, not a sleep from timers/promises (or timers' promises).{{note}}`,
  promisify: `${PREFIX}, not promisify(setTimeout), which is a sleep.{{note}}`,
};

/** A comment that tries to be the exemption: it starts `fixed-wait-ok`. */
const EXEMPTION = /^\s*fixed-wait-ok/;

/** The exemption that counts: exactly `fixed-wait-ok:`, then a reason that is not blank or another colon. */
const REASONED = /^\s*fixed-wait-ok:\s*[^\s:]/;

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
     * The value a variable declared without one gets, when its only write is
     * one assignment (`let st; st = setTimeout`).
     * @param {Variable} variable
     */
    function assignedOnce(variable) {
      const writes = variable.references.filter((reference) => reference.isWrite());
      const assignment = writes.length === 1 ? parentOf(/** @type {Node} */ (writes[0].identifier)) : undefined;
      return assignment?.type === 'AssignmentExpression' ? assignment.right : undefined;
    }

    /**
     * @typedef {{ kind: 'global' }
     *   | { kind: 'import', specifier: Node, source: Node }
     *   | { kind: 'variable', name: Node, init: Node | null | undefined, declarator: import('estree').VariableDeclarator, constant: boolean }
     *   | { kind: 'other' }} Binding
     */

    /**
     * What an identifier is bound to, through ESLint's scopes: a global
     * (declared by the config's globals, or not at all), an import (its
     * specifier and module), a variable (its declarator, its `init` when it is
     * `x = init` rather than destructured, or the one value assigned to it
     * later, and whether it is a const), or something else.
     * @param {import('estree').Identifier} identifier @returns {Binding}
     */
    function bindingOf(identifier) {
      const variable = variableOf(identifier);
      const def = variable?.defs[0];
      if (!def) return { kind: 'global' };
      if (def.type === 'ImportBinding') return { kind: 'import', specifier: def.node, source: def.parent.source };
      if (def.type === 'Variable') {
        const init = declaratorOf(variable)?.init ?? assignedOnce(variable);
        return { kind: 'variable', name: def.name, init, declarator: def.node, constant: def.parent.kind === 'const' };
      }
      return { kind: 'other' };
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
      const binding = bindingOf(node);
      if (binding.kind === 'global') return names.includes(node.name);
      if (binding.kind === 'import') {
        const { specifier, source } = binding;
        return specifier.type === 'ImportSpecifier' && isTimers(source) && names.includes(String(keyName(specifier.imported, false)));
      }
      if (aliases === 0 || binding.kind !== 'variable') return false;
      if (binding.init) return isTimer(binding.init, names, aliases - 1);
      // const { setTimeout: st } = globalThis
      const property = parentOf(binding.name);
      return property?.type === 'Property' && names.includes(String(keyName(property.key, property.computed)));
    }

    /** Whether a timer's delay is zero: missing, the literal 0, or a const set to it. @param {Node | undefined} delay */
    function isZero(delay) {
      if (delay === undefined || (delay.type === 'Literal' && delay.value === 0)) return true;
      if (delay.type !== 'Identifier') return false;
      const binding = bindingOf(delay);
      const init = binding.kind === 'variable' && binding.constant ? binding.declarator.init : undefined;
      return init?.type === 'Literal' && init.value === 0;
    }

    /** A timer call with a real delay. @param {Node | null | undefined} node @returns {node is import('estree').CallExpression} */
    function isDelayedTimer(node) {
      return node?.type === 'CallExpression' && isTimer(node.callee, TIMERS, 1) && !isZero(node.arguments[1]);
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
      const binding = bindingOf(node);
      if (binding.kind === 'import') return isTimers(binding.source);
      return binding.kind === 'variable' && aliases > 0 && isTimersModule(binding.init, aliases - 1);
    }

    /**
     * The delayed timer call that calls back the resolver read at `node`, if
     * any: the resolver is the callback itself, bound, or called (directly, or
     * through call/apply) inside a function that is the callback. Only timers
     * inside `scope` count (the executor, or anywhere for a resolver outside one).
     * @param {Node} node @param {Node | null} scope @returns {Node | undefined}
     */
    function resolvesThroughTimer(node, scope) {
      let read = node;
      let parent = parentOf(read);
      if (parent?.type === 'MemberExpression' && parent.object === read && keyName(parent.property, parent.computed) === 'bind') {
        // The call to bind, whose result is what the timer gets.
        read = /** @type {Node} */ (parentOf(parent));
        parent = parentOf(read);
      }
      if (parent?.type === 'CallExpression' && parent.arguments[0] === read) return isDelayedTimer(parent) ? parent : undefined;
      // Otherwise it counts if it is called inside what a delayed timer calls back.
      const viaCallApply = parent?.type === 'MemberExpression' && parent.object === read
        && /^(call|apply)$/.test(String(keyName(parent.property, parent.computed)));
      const callee = viaCallApply ? /** @type {Node} */ (parent) : read;
      const call = viaCallApply ? parentOf(callee) : parent;
      if (call?.type !== 'CallExpression' || call.callee !== callee) return undefined;
      const path = [...sourceCode.getAncestors(node), node];
      const from = scope ? path.indexOf(scope) + 1 : 0;
      return path.find((ancestor, i) => i >= from && isDelayedTimer(ancestor) && !(isPoll(ancestor) && underCondition(path.slice(i))));
    }

    /**
     * Whether a timer call can fire more than once: a setInterval, or a
     * setTimeout whose callback starts itself again (it reads a function that
     * is the callback or holds the timer call: `setTimeout(tick, 50)` in tick,
     * or `check()` in the callback check's timer runs). A one-shot setTimeout
     * fires once, so a resolver under a condition there is still a sleep. The
     * function may be a variable (set where it is declared, or assigned once
     * later) or a member it is assigned to (`this.t = () => setTimeout(…)`,
     * called again as `this.t()`).
     * @param {import('estree').CallExpression} timer
     */
    function isPoll(timer) {
      // A delayed timer has a delay, so it has a callback.
      const callback = timer.arguments[0];
      if (isTimer(timer.callee, ['setInterval'], 1)) return true;
      if (callback.type !== 'ArrowFunctionExpression' && callback.type !== 'FunctionExpression') return false;
      const [start, end] = /** @type {[number, number]} */ (timer.range);
      /** @param {Node | null | undefined} fn */
      const holds = (fn) => {
        if (fn === callback) return true;
        const [from, to] = fn?.range ?? [Infinity, -Infinity];
        return /Function/.test(fn?.type ?? '') && from <= start && end <= to;
      };
      /** @param {import('eslint').Scope.Scope} scope @returns {boolean} */
      const reads = (scope) => scope.references.some(({ resolved }) => {
        const def = resolved?.defs[0];
        return holds(def?.type === 'FunctionName' ? def.node : def?.type === 'Variable' ? def.node.init ?? assignedOnce(/** @type {import('eslint').Scope.Variable} */ (resolved)) : undefined);
      }) || scope.childScopes.some(reads);
      return reads(sourceCode.getScope(callback)) || callsMemberHolding(timer, callback);
    }

    /**
     * Whether `callback` calls the member the function holding `timer` is
     * assigned to (`this.t = () => setTimeout(() => { … this.t(); }, 50)`).
     * @param {Node} timer @param {Node} callback
     */
    function callsMemberHolding(timer, callback) {
      const holder = [...sourceCode.getAncestors(timer)].reverse().find((ancestor) => /Function/.test(ancestor.type));
      // No function holds a timer at module scope (a `Promise.withResolvers()` wait).
      const slot = holder && parentOf(holder);
      if (slot?.type !== 'AssignmentExpression' || slot.left.type !== 'MemberExpression') return false;
      const member = sourceCode.getText(slot.left);
      /** @param {Node} node @returns {boolean} */
      const calls = (node) => {
        if (node.type === 'CallExpression' && sourceCode.getText(node.callee) === member) return true;
        // `?? []`: a node type with no visitor keys (only a custom parser's) has no children to search.
        const keys = sourceCode.visitorKeys[node.type] ?? [];
        const record = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (node));
        return keys.some((key) => [record[key]].flat().some((c) => c && typeof c === 'object' && 'type' in c && calls(/** @type {Node} */ (c))));
      };
      return calls(callback);
    }

    /** Whether a statement returns when a condition holds: `if (…) return`. @param {Node} statement */
    function isEarlyReturn(statement) {
      if (statement.type !== 'IfStatement') return false;
      const { consequent } = statement;
      return (consequent.type === 'BlockStatement' ? consequent.body.at(-1) : consequent)?.type === 'ReturnStatement';
    }

    /**
     * Whether the last node of `path` (a chain of parent to child) runs only
     * when a condition holds: it is in an `if`'s or a ternary's branch, or on
     * the right of `&&`, `||` or `??`, or after an `if (…) return` in its block.
     * @param {Node[]} path
     */
    function underCondition(path) {
      return path.slice(0, -1).some((parent, i) => {
        const child = path[i + 1];
        const branch = (parent.type === 'IfStatement' || parent.type === 'ConditionalExpression') && child !== parent.test;
        const guarded = parent.type === 'BlockStatement'
          && parent.body.slice(0, parent.body.indexOf(/** @type {import('estree').Statement} */ (child))).some(isEarlyReturn);
        return branch || guarded || (parent.type === 'LogicalExpression' && child === parent.right);
      });
    }

    /** Whether a comment is alone on its line: no code before it there. @param {import('estree').Comment} comment */
    function aloneOnLine(comment) {
      const before = sourceCode.getTokenBefore(comment);
      return before?.loc.end.line !== comment.loc?.start.line;
    }

    /** The first line of a node. @param {Node} node */
    const firstLine = (node) => /** @type {import('estree').SourceLocation} */ (node.loc).start.line;

    /**
     * The `// fixed-wait-ok` comments that cover `node`: one on its line, or
     * alone on the line before the first line of one of `waits` (the wait's
     * own expressions). Whether any covers it, and whether any gives a reason.
     * @param {Node} node @param {Node[]} waits @returns {{ reason: boolean } | undefined}
     */
    function exemption(node, waits) {
      const line = firstLine(node);
      const above = waits.map((wait) => firstLine(wait) - 1);
      const covering = sourceCode.getAllComments().filter((comment) => {
        const end = /** @type {import('estree').SourceLocation} */ (comment.loc).end.line;
        return comment.type === 'Line' && EXEMPTION.test(comment.value) && (end === line || (above.includes(end) && aloneOnLine(comment)));
      });
      return covering.length ? { reason: covering.some((comment) => REASONED.test(comment.value)) } : undefined;
    }

    /**
     * Reports a fixed wait, unless it is `exemptible` and a reasoned exemption
     * covers it: on the reported line, or alone on the line before one of
     * `waits` (by default the reported node). A sleep factory (timers/promises,
     * promisify(setTimeout)) can make any number of sleeps, so it is reported
     * as not exemptible.
     * @param {Node} node @param {keyof typeof messages} messageId
     * @param {{ waits?: Node[], exemptible?: boolean }} [options]
     */
    function report(node, messageId, { waits = [node], exemptible = true } = {}) {
      const exempt = exemption(node, waits);
      if (!exemptible) context.report({ node, messageId, data: { note: exempt ? NOT_FOR_FACTORY : '' } });
      else if (!exempt?.reason) context.report({ node, messageId, data: { note: exempt ? NEEDS_REASON : '' } });
    }

    /**
     * Reports each read of a resolver that a delayed timer calls back,
     * following it (when `follow`) one assignment into another variable
     * (`done = resolve`, `const done = resolve`). The wait is the timer call,
     * and `promise` (the `new Promise` the resolver is from) when the timer
     * is inside it.
     * @param {Variable | null | undefined} variable @param {Node | null} scope @param {boolean} follow @param {Node | null} promise
     */
    function checkResolver(variable, scope, follow, promise) {
      for (const reference of variable?.references ?? []) {
        const identifier = /** @type {import('estree').Identifier} */ (reference.identifier);
        const parent = parentOf(identifier);
        if (parent?.type === 'AssignmentExpression' && parent.right === identifier && parent.left.type === 'Identifier') {
          if (follow) checkResolver(variableOf(parent.left), null, false, promise);
        } else if (parent?.type === 'VariableDeclarator' && parent.init === identifier) {
          if (follow) checkResolver(sourceCode.getDeclaredVariables(parent)[0], null, false, promise);
        } else {
          const timer = resolvesThroughTimer(identifier, scope);
          const inside = promise && timer && sourceCode.getAncestors(timer).includes(promise);
          if (timer) report(identifier, 'promiseTimer', { waits: inside ? [timer, promise] : [timer] });
        }
      }
    }

    return {
      MemberExpression(node) {
        const name = keyName(node.property, node.computed);
        const parent = parentOf(node);
        const set = parent?.type === 'AssignmentExpression' && parent.left === node;
        if (name === 'waitForTimeout' && !set) report(node, 'waitForTimeout');
        // timers.promises: required, imported or dynamically imported.
        if (name === 'promises' && isTimersModule(node.object, 1)) report(node, 'timersPromises', { exemptible: false });
      },
      'ObjectPattern > Property'(/** @type {import('estree').Property} */ node) {
        const name = keyName(node.key, node.computed);
        if (name === 'waitForTimeout') report(node, 'waitForTimeout');
        const declarator = parentOf(/** @type {Node} */ (parentOf(node)));
        if (name === 'promises' && declarator?.type === 'VariableDeclarator' && isTimersModule(declarator.init, 1)) {
          report(node, 'timersPromises', { exemptible: false });
        }
      },
      ImportDeclaration(node) {
        if (isTimersPromises(node.source)) report(node, 'timersPromises', { exemptible: false });
        if (!isTimers(node.source)) return;
        for (const specifier of node.specifiers) {
          if (specifier.type === 'ImportSpecifier' && keyName(specifier.imported, false) === 'promises') {
            report(specifier, 'timersPromises', { exemptible: false });
          }
        }
      },
      ImportExpression(node) {
        if (isTimersPromises(node.source)) report(node, 'timersPromises', { exemptible: false });
      },
      CallExpression(node) {
        const { callee } = node;
        // require('timers/promises'), or a require from createRequire.
        if (isTimersPromises(node.arguments[0])) {
          report(node, 'timersPromises', { exemptible: false });
        }
        const name = callee.type === 'Identifier' ? callee.name
          : callee.type === 'MemberExpression' ? keyName(callee.property, callee.computed) : undefined;
        if (name === 'promisify' && node.arguments[0] && isTimer(node.arguments[0], ['setTimeout'], 1)) {
          report(node, 'promisify', { exemptible: false });
        }
      },
      NewExpression(node) {
        // new Promise(executor), or a Promise subclass's.
        const executor = node.arguments[0];
        if (executor?.type !== 'ArrowFunctionExpression' && executor?.type !== 'FunctionExpression') return;
        checkResolver(sourceCode.getDeclaredVariables(executor).find((v) => v.defs[0]?.name === executor.params[0]), executor, true, node);
      },
      VariableDeclarator(node) {
        // Promise.withResolvers(): its resolve destructured, or read off the result.
        const { init, id } = node;
        if (init?.type !== 'CallExpression' || init.callee.type !== 'MemberExpression'
          || keyName(init.callee.property, init.callee.computed) !== 'withResolvers') return;
        const variables = sourceCode.getDeclaredVariables(node);
        if (id.type === 'ObjectPattern') {
          const property = id.properties.find((p) => p.type === 'Property' && keyName(p.key, p.computed) === 'resolve');
          checkResolver(variables.find((v) => property?.type === 'Property' && v.defs[0].name === property.value), null, true, null);
          return;
        }
        for (const reference of variables.flatMap((v) => v.references)) {
          const identifier = /** @type {import('estree').Identifier} */ (reference.identifier);
          const member = parentOf(identifier);
          if (member?.type === 'MemberExpression' && member.object === identifier
            && keyName(member.property, member.computed) === 'resolve') {
            const timer = resolvesThroughTimer(member, null);
            if (timer) report(member, 'promiseTimer', { waits: [timer] });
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

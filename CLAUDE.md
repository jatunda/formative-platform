# Formative Platform

Single-teacher tool for planning/delivering class content. See `CONTEXT.md` for domain language (Lesson, Page, Slug, etc.) and `readme.md` for the DSL and dev/test commands.

## Before considering any `web/` change complete

Run lint, the type checker, and coverage (not just the test suite; run `npm ci` first in a fresh checkout or worktree):

```
cd web
npm run lint
npm run typecheck
npm run test:coverage
```

A change is not done until all three exit clean. Fix lint and type errors rather than disabling the rule or adding `// @ts-ignore`. The type checker only checks files whose first line is `// @ts-check` (see `jsconfig.json`). Keep that line in files that have it, and add it to new pure modules (no DOM rendering).

`npx vitest run` alone can pass while coverage silently regresses — `vitest.config.js`'s `coverage.thresholds` is a hard gate (currently lines 86% / functions 84% / branches 89% / statements 86%) and only `test:coverage` evaluates it.

If coverage fails:

- **Your diff introduced the gap** (new `if`/`&&`/`||`/ternary with a path never exercised) — add a test for the missing branch. Don't rationalize it away as "trivial" or "obviously correct"; untested branches are exactly where regressions hide.
- **The gap predates your diff** (pre-existing file was already short) — still fix it rather than lowering the threshold. The comment above `thresholds` in `vitest.config.js` calls it "a ratcheting floor, not an aspirational target": numbers only move up as real coverage work lands, never down to accommodate a shortfall. Finding uncovered branches: `npx vitest run --coverage` prints uncovered line numbers per file in the text summary; `coverage/coverage-final.json`'s `branchMap`/`b` fields give exact branch-level locations if the line numbers aren't precise enough (a branch's "not taken" location is often attributed to the line *after* a one-line `if` with no `else`).
- **Truly unreachable defensive code** (a guard whose caller already prevents the condition) is the one legitimate exception — don't contort a test around it. Leave it uncovered and say so, rather than lowering the threshold to paper over it.

Lowering `coverage.thresholds` to make a failing run pass is not an acceptable fix on its own — raising it is reserved for when coverage has genuinely improved.

School Clock (`/clock`) CSS or layout work has three check tiers, all in `web/`:

1. **While iterating:** the live preview. With `npm run dev` running, open `/scripts/clock-preview.html`: the real clock at every matrix size at once, at one state (any `?at=`), Readouts layout, division and mode chosen at the top (kept in the preview's URL). A CSS save shows in every frame within about a second. It is dev-server only and not in the production build.
2. **To confirm a change:** a targeted `npm run check:clock` (`--state`, `--size`, `--no-axe`; options in `web/scripts/clock-check.mjs`'s header), a few seconds. Use it for single screenshots, quick looks or accessibility checks rather than writing a new harness.
3. **Once before merge:** `npm run check:clock:full`, the gate. A clock CSS or layout change is not done until it passes: it sweeps the layout matrix, where layout bugs hide (`fullMatrix()` and the ticketed `KNOWN_FAILURES` in `web/scripts/clock-check-matrix.js`).

A Lesson Planning or Full Schedule CSS or layout change is not done until `npm run check:schedule` in `web/` passes (options, checks and fixture data in `web/scripts/schedule-check.mjs`'s header; known failures and tap-target exceptions in `schedule-check-matrix.js`); use it, not a throwaway Playwright mock-up, to check those pages' layout.

## Wait for completion, never a fixed time

Anywhere in the repo (Playwright checks and tests, unit tests, scripts), when code waits for something to finish, it waits on that thing, never sleeps a fixed time and hopes it is done. A sleep is slow (it always costs its full length) and flaky (too short on a slow machine). Wait on a signal or condition with a timeout that fails clearly: in Playwright, locator assertions and auto-waiting, `waitForFunction`, `waitForResponse` or a readiness signal the page sets, never `page.waitForTimeout`; in Vitest, `vi.waitFor` or fake timers (`vi.useFakeTimers` with `vi.advanceTimersByTime`), never a promise around a real non-zero `setTimeout`. If nothing observable says "done", add a signal to the code rather than a sleep to the test.

Not covered: a zero-delay `setTimeout` that yields to queued work, fake-clock advances, and deliberate delays that are behaviour rather than waiting (a debounce, how long a toast stays up), which tests drive with fake timers.

The guard is one ESLint rule, `web/scripts/fixed-waits-rule.js` (its cases in `web/__tests__/helpers/fixed-wait-cases.js`). `npm run lint` applies it to `web/`; a repo-wide scan in web's test run (`web/__tests__/unit/no-fixed-waits.test.js`, so `npm run test:coverage` and CI), which ignores `eslint-disable`, applies it to every `.js`/`.mjs`/`.cjs` file: `web/`, `functions/`, `scripts/`, `build.js`. It rejects any read or call of `waitForTimeout` (setting one is fine); a promise that a real non-zero `setTimeout` or `setInterval` resolves (the timer's callback is the resolver, the resolver bound, or a function that calls it; the resolver is the inline executor's first parameter, a variable it is assigned to, or `Promise.withResolvers()`' `resolve`; the timer may be renamed or aliased, as `const st = setTimeout`); `timers/promises` or `timers`' `promises`, imported, required or dynamically imported; and `promisify(setTimeout)`. It allows a zero or missing delay (also a `const` set to 0), a timer that rejects (a timeout), a timer beside a promise that resolves on a real signal, a poll (a `setInterval`, or a `setTimeout` whose callback starts itself again, resolving only under a condition: an `if` or ternary branch, the right of `&&`/`||`/`??`, or after an `if (…) return`), and fake-clock advances. A delay that is behaviour is exempt with `// fixed-wait-ok: <reason>` (exactly `fixed-wait-ok:` and a reason; other forms exempt nothing, and the message says so), trailing on the reported line or alone on the line before the wait's own expression (its `new Promise(...)`, or the timer call), one wait per comment (waits that start on the same line share one); any reasoned covering comment exempts. Only a timer-resolved promise and a `waitForTimeout` read or call are exemptible, never a sleep factory (`timers/promises`, `timers`' `promises`, `promisify(setTimeout)`); the scan honours it. It misses an executor that is a named function, a resolver read by index (`args[0]`) or stored on an object, and an alias more than one assignment deep or written more than once; it trusts a poll's condition and re-arm (a re-arm is a call through the callback's own name, an enclosing function, a `let` assigned once, or the member it is assigned to, as `this.t()`); and a reasoned exemption inside a hand-written `sleep(ms)` helper exempts all its callers. The browser checks wait with `waitForSettled` in `web/scripts/page-check-browser.mjs` (fonts loaded, layout unmoved across a painted frame, no colour or opacity transition part-way, nothing `aria-busy="true"`); page code that defers layout work past a frame (to a timer, say) marks the element `aria-busy="true"` until it is done, so the checks wait for it.

## Before considering any `functions/` change complete

Run the link-preview function's tests (Node's built-in test runner, no emulator or network; run `npm ci` first in a fresh checkout):

```
cd functions
npm test
```

It must exit clean. (The fixed-wait guard for `functions/` is the repo-wide scan in `web/`'s test run; see "Wait for completion, never a fixed time".) Request handling lives in `functions/preview-handler.js` as pure functions tested with an injected fake fetch; keep `index.js` a thin Cloud Functions adapter. What deploys is the esbuild bundle of `index.js` (`functions/bundle.js` → `functions/dist/index.js`, built by the `firebase.json` predeploy hook); `test/bundle.test.js` builds it and checks it answers like the source. Never deploy as part of a change.

## Merging a ticket branch

To merge a ticket branch into an integration branch, run `scripts/merge-ticket.sh <branch>` from the integration branch's checkout: it merges, runs the checks above only when the merge brought in something new, and reports in a few lines (behaviour in its header). Then run `scripts/remove-worktree.sh <branch>` to remove the merged branch's worktree and the branch, stopping any dev server left running there.

## Agent skills

### Issue tracker

Issues/specs live as markdown files under `.scratch/<feature-slug>/`; closing moves the file into `issues/closed/`. See `docs/agents/issue-tracker.md`.

### Domain docs

Multi-context: root `CONTEXT.md` (Formative Platform) + `web/robotics/CONTEXT.md` (Robotics Tournament), mapped from `CONTEXT-MAP.md`. See `docs/agents/domain.md`.

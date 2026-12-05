# 05: Checks and tests wait for completion, never a fixed time

Status: closed

**What to build:** Anywhere a check or test sleeps a fixed time to let something finish, it waits for the thing itself instead: done as soon as it is done, and failing with a clear timeout rather than hanging when it never is. Sleeping is both slow (every wait costs its full length) and flaky (too short on a slow machine). The rule then holds going forward, for any Playwright test, unit test or script added anywhere in the repo. CLAUDE.md already states it ("Wait for completion, never a fixed time"); this ticket makes CI enforce it.

Today's fixed waits:

- **School Clock browser check** (`check:clock`, and `check:clock:full` through it): 400ms per render before checking it, about 0.4s of the ~0.54s each render costs without axe. It must instead wait until the clock has finished laying out: fonts loaded, the fitting code (ring fit, text fit) done, a frame painted, after opening the timer or edit mode where asked.
- **Lesson Planning / Full Schedule browser check** (`check:schedule`): 300ms before checking each page state, and 300ms after opening each pop-up before its axe run. Wait for the page state, or the pop-up, to be rendered and settled.
- **Lesson search unit tests**: 17 real sleeps of 50–100ms waiting for the popup's async loading and its delayed input focus. Wait on the condition (`vi.waitFor`, already used once in that file) or drive the delay with fake timers.

Not in scope: zero-delay `setTimeout` flushes in unit tests (they yield to queued work, they don't guess at a duration), and fake-clock advances (`clock.advance`, `vi.advanceTimersByTime`), which cost no real time.

Baselines: `npm run check:clock -- --no-shots` took 44s (55 renders; 30s with `--no-axe`); `check:clock:full` took 323s (closed ticket 01); `check:schedule` and the lesson search tests to be timed before the change.

- [ ] No fixed real-time wait remains in the browser checks or the unit tests; each waits on a signal or condition, with a timeout that fails the render or test rather than hanging
- [ ] The browser checks share one "settled" wait (the checks already share their browser plumbing) rather than each inventing its own
- [ ] The clock's wait covers everything the 400ms covered: a render still fitting or still loading fonts is not checked early (show this once, e.g. by delaying the fit and seeing the check wait for it; record it in the comments)
- [ ] `check:clock:full` and `check:schedule` give the same results as on the parent commit; any difference is explained, not absorbed (the last recorded full clock run, in closed ticket 01, was 1626 passed, 61 known (ticket 52), 7 known (ticket 53))
- [ ] A new fixed wait anywhere in the repo fails CI, not just in today's files: `page.waitForTimeout` in any file, and a promise around a real non-zero `setTimeout` in any test or script. ESLint runs only in `web/`, so the rule covers every file it lints there (not just the check scripts and `__tests__/`), and `functions/` gets the same guard (e.g. a check in its `npm test`), so a Playwright test or script added anywhere is caught
- [ ] The guard's error message points to CLAUDE.md's "Wait for completion, never a fixed time" section (already written), and that section names the guard once it exists
- [ ] Before and after times for `check:clock`, `check:clock:full`, `check:schedule` and the unit test run are recorded in this ticket's comments

## Comments

**Implementation (agent).** One shared wait, `waitForSettled(page)` in `web/scripts/page-check-browser.mjs`, polls `pageSettled` (`web/scripts/page-settled.js`, unit-tested) once per animation frame: fonts loaded, every element's box unmoved since the previous frame (so a frame was laid out and painted with ring-fit's ResizeObserver work done), no finite colour/opacity/visibility/filter transition part-way (what axe sees; box-moving ones show in the layout comparison; the timer ring's `stroke-dasharray` tick, restarted every second, and infinite pulses don't count), nothing `aria-busy="true"`. Times out after 5s, which fails the render with "the page never settled within 5000ms". The clock check calls it after opening the timer / edit mode (replacing 400ms); the schedule check after loading (replacing 300ms), after scrolling a pop-up's opener into view (replacing 300ms) and, new, after the pop-up shows, before its axe run. Lesson search tests wait with `vi.waitFor` (the popup opening; the 50ms waits followed synchronous actions and were dropped), a new test drives the 100ms delayed focus with fake timers, and the "no lessons" test now asserts the alert. Guard: ESLint `no-restricted-syntax` in `web/eslint.config.js` (every file it lints; cases in `__tests__/unit/no-fixed-waits-lint.test.js`) and `functions/test/no-fixed-waits.test.js` (scans every .js/.mjs/.cjs under functions/ but node_modules and dist). Both messages start "Wait for completion, never a fixed time (CLAUDE.md)"; CLAUDE.md's section names both. The unused `wait(ms)` sleep in `web/__tests__/helpers/test-utils.js` was removed.

**Delayed fit demonstration** (`check:clock -- --no-shots --no-axe --timer --size 1366x768 --state passing --state period --state break`, temporary patch to `clock/ring-fit.js`, reverted):
- Every ring fit deferred 800ms to a `setTimeout`, the Readouts `aria-busy="true"` while one is pending: after this change 3/3 passed in 6.0s (the check waited for the fits; unpatched 1.6s); at e848252 with its 400ms sleep, 0/3 — "ring overlaps \"Timer\"" on all three (checked mid-fit).
- The same deferral with no `aria-busy`: this change also checks early (0/3, ring overlaps). Work deferred past a frame is invisible to any wait but a long-enough sleep, so it must set the signal; CLAUDE.md now says so.
- A font still loading holds the wait (`document.fonts.status`, unit test "waits while a font is still loading").

**Results vs e848252** (each render's ok/outcome, scroll, overlaps, stage, agenda, errors, axe violations compared from report.json): `check:clock:full` 1694 renders, 0 differ; `check:schedule` 9 renders, 0 differ; `check:clock` 55 renders, 0 differ. Both sides of `check:clock:full`: 1626/1694 passed, 68 unexpected (exit 1). At e848252 `KNOWN_FAILURES` is empty, so the 61 (ticket 52) + 7 (ticket 53) recorded in ticket 01 now report as unexpected; pre-existing, not from this change. `check:schedule` passes on both (9/9, all with known failures). `check:clock` fails the same 7 renders on both (summer/unknown at 1920x1080, 1440x900, 1280x720 and experience at 390x844, scrolls sideways).

**Timings** (4 CPUs, each pair back-to-back, base first, wall clock):

| Run | e848252 | this change |
|---|---|---|
| `check:clock -- --no-shots` (55 renders, axe) | 42.4s | 20.6s |
| `check:clock:full` | 320.6s | 288.7s |
| `check:schedule` | 62.7s | 59.0s |
| `npx vitest run` (whole suite) | 36.0s | 34.9s |
| lesson-search.test.js alone | 2.4s (tests 1.5s) | 1.0s (tests 0.18s) |

`check:clock:full` and `check:schedule` gain little: axe dominates their renders (schedule: ~0.6–2.5s of axe per page state plus the pop-ups' axe runs).

**Review fixes (agent-tooling tickets 05–07 review fixes, db618dd).** The two guards (web/'s `no-restricted-syntax` selectors, functions/' regex) were copies of one rule that already disagreed, both missed several sleep forms and both flagged a timeout that rejects; root `scripts/` and `build.js` had no guard. Now there is one local ESLint rule, `web/scripts/fixed-waits-rule.js` (`formative/no-fixed-waits`). It flags: a delayed `setTimeout` (any `x.setTimeout`, delay given and not literal 0) whose callback is the executor's first parameter, that parameter `.bind(...)`, or code that calls it (directly or through `call`/`apply`), found through scope analysis so any body shape, statements before, `async` or `function` executors, and Promise subclasses count; any `waitForTimeout` member (computed, template key or destructured); any import, namespace import, dynamic import or require of `timers/promises`; `promisify(setTimeout)`. It allows zero or no delay, `reject` or another parameter as the callback, a timer that does something else while the promise resolves on a real signal, and fake-timer advances. `web/eslint.config.js` uses it. `web/__tests__/unit/no-fixed-waits.test.js` scans every .js/.mjs/.cjs in the repo with it (ESLint Node API, rule alone, inline `eslint-disable` ignored). It skips node_modules, dist, coverage, .git, .scratch and dot-folders other than .github, which hold tool output and other worktrees. Because the scan runs in `npm run test:coverage`, CI catches a fixed wait in web/, functions/, scripts/ or build.js. One table, `web/__tests__/helpers/fixed-wait-cases.js` (26 should-flag, 14 should-pass), drives both the lint tests and the scan's planted-file test. The functions/ regex guard and its test are removed. CLAUDE.md describes the rule and what it allows.

**Planted probes.** Every case in the table was written as its own file in `web/`, `functions/test/` and `scripts/` (26 flag + 14 pass in each, 120 files), then the repo-wide scan was run, then the files were removed. The scan reported 78 fixed waits: each of the 26 should-flag files, once, in each of the 3 folders. It reported none of the 42 should-pass files. `npx eslint` in web/ gave the same: 26/26 flagged once, 0/14. The forms covered are: block-body and function-expression callbacks, `resolve.bind(null)`, `resolve.call`, a statement before the timer, an `async` executor, named, namespace, default and dynamic imports and `require` of `node:timers/promises`, `createRequire`'s require, `promisify(setTimeout)` and `util.promisify(globalThis.setTimeout)`, and `page['waitForTimeout']`. The false positives reported in review now pass: `new Promise((_, reject) => setTimeout(reject, 5000))`, and `setTimeout(tick, 100)` inside a promise that resolves on an event.

**Review fixes, round 2 (agent-tooling tickets 05–07 review fixes, round 2).** Follow-up QA (F2) and review found idiomatic sleeps the rule passed and false positives with no way out.
- Missed sleeps (ee79148). The rule now resolves names through ESLint's scopes. It flags timers' `promises` (named, namespace and default imports, `require('timers').promises`, `(await import('node:timers')).promises`, destructured, or held in a variable); `setInterval` like `setTimeout`; a renamed or aliased timer (`import { setTimeout as st } from 'node:timers'`, `const st = setTimeout`, `const { setTimeout: st } = globalThis`); a resolver that escapes the executor into a variable a delayed timer later calls back; and `Promise.withResolvers()`' `resolve`, destructured or as `w.resolve`. Aliases are followed one assignment deep. Known limits, documented in the rule and CLAUDE.md: a named executor function, `args[0]`, a resolver stored on an object, and deeper aliases.
- False positives (99a8def). `// fixed-wait-ok: <reason>` on the flagged line or the line before exempts a delay that is behaviour. Lint and the repo-wide scan both honour it; the scan still ignores `eslint-disable`. Without a reason it exempts nothing, and the message says so. A `const` set to 0 counts as zero. Setting `config.waitForTimeout = 1`, or defining it in an object literal, is no longer flagged.
- Untested branches (0d8663e): should-pass cases for an executor with no parameters, `table[resolve]` and `resolve[key]()`. The scan test now also plants every should-pass case. Cases that only went through `npm run lint`'s instance of the rule were not counted by V8 coverage. Run on its own, the scan covers 100% of the rule's lines and branches. The full `test:coverage` run shows one branch on `isTimer`'s header line as uncovered. This is an artefact of merging the two module instances: the scan-only run reports it covered.
- No existing file in the repo is flagged by the new detections, so nothing needed fixing or exempting.

**Planted probes, round 2.** Every case in the table (58 should-flag, 30 should-pass) was written as its own file in `web/scripts/`, `functions/test/` and `scripts/`: 264 files. The rule was then run on them as the scan runs it (rule alone, inline config off), `npx eslint` was run on the web/ files, and the scan test ("finds none in any script, test or page") was run. Afterwards the files were removed and git status was clean. Results:
- The scan reported 174 findings: each should-flag file exactly once in each folder, and none of the should-pass files.
- `npx eslint` flagged 58/58 once and 0/30.
- The scan test failed as expected (exit 1).
The first round of the same check, after the missed-sleeps commit alone (50 flag + 26 pass), gave 150 findings with the same per-file result.

**Review fixes, round 3 (agent-tooling tickets 05–07 review fixes, round 3).** Review and QA found exemptions that covered too much and two false negatives/positives.
- A trailing `// fixed-wait-ok` also exempted the next line (11508f6). A comment on the line before now counts only when it is alone on its line.
- One exemption on a sleep factory covered every sleep in the file (0970586). Imports, requires and dynamic imports of `timers/promises` and `timers`' `promises`, and `promisify(setTimeout)`, now ignore it; their message says it doesn't apply there and to use a timer call.
- `fixed-wait-ok because …`, `fixed-wait-ok-ish` and `fixed-wait-ok::` exempted (469b93c). It now needs exactly `fixed-wait-ok:` and a reason that is not blank and doesn't start with another colon; other forms get the "needs a reason" message.
- An exemption above a multi-line wait didn't apply when the timer was lower down (b268d24). The line before is now measured from the nearest enclosing statement's first line, or the `new Promise`'s statement.
- A `setInterval` poll on a condition was flagged (d4462dd). A resolver called only under a condition in the timer callback (`if`/ternary branch, right of `&&`/`||`/`??`, after `if (…) return`) is a poll, for `setTimeout` and `setInterval` alike. Unconditional `setInterval(() => resolve(), 50)` and `setInterval(resolve, 50)` stay flagged. The old should-flag case "resolve called deep inside the callback" used an `if`, so it now nests the call in `try`, and the `if` form moved to should-pass.
- Refactor (23ee0e5): `isTimer`, `isTimersModule` and `isZero` share one `bindingOf` lookup. No behaviour change.
- `let st; st = setTimeout;` was missed (44d85ad). A variable declared without a value whose only write is one assignment now counts as set to it. Still missed, documented: aliases more than one assignment deep or written more than once, and a poll's condition is trusted.
- No existing file in the repo is newly flagged.

**Planted probes, round 3.** Every case in the table (80 should-flag, 43 should-pass) was written as its own file in `web/scripts/`, `functions/test/` and `scripts/`: 369 files. Then the files were removed and git status was clean. Results:
- The rule run as the scan runs it (rule alone, inline config off) reported 240 findings: each should-flag file exactly once in each folder, and none of the should-pass files.
- `npx eslint` with web/'s config flagged 80/80 once and 0/43.
- The scan test ("finds none in any script, test or page") failed as expected (exit 1).

**Review fixes, round 4 (agent-tooling tickets 05–07 review fixes, round 4).** Review and QA found two regressions from round 3 and three smaller issues.
- A one-shot `setTimeout` was treated as a poll (72e7271). Round 3 counted a resolver under a condition as a poll for `setTimeout` too, so `setTimeout(() => { if (!signal?.aborted) resolve(); }, 3000)`, `if (!page) return; resolve();` and `ok ? resolve() : null` passed. The poll allowance now applies only to `setInterval`, or to a `setTimeout` whose callback starts itself again (it reads the callback, as `setTimeout(tick, 50)` in `function tick`, or a function holding the timer call, as `check()`). "A setTimeout check on a condition, as for setInterval" and "… after an early return in a block" are should-flag again; recursive `setTimeout` polls are should-pass. Still trusted, documented: a re-arm counts on any path.
- One exemption covered a whole multi-line statement (2a21965). The line before is now measured from the wait's own expression: the `new Promise(...)` its timer is in, or the timer call (the only anchor for an escaped resolver or withResolvers'). A comment alone on the line above the timer call also counts, so `await new Promise((resolve) =>\n  // fixed-wait-ok: …\n  setTimeout(resolve, 3000));` is exempt. One comment above `export const h = { a: …300, \n b: …5000 }` or a multi-line `Promise.all([...])` now covers only the wait starting on that line.
- A malformed `// fixed-wait-ok` on the line before overrode a reasoned trailing comment (1142477). Any reasoned covering comment now exempts; "needs a reason" is given only when none is reasoned.
- Exemptability came from matching message ids (b9f7ebb). Each `report` call now says it: `{ exemptible: false }` for the sleep factories. No behaviour change.
- Docs (a7d4433): CLAUDE.md's guard paragraph and the rule header say exactly what is exemptible (a timer-resolved promise and a `waitForTimeout` read or call, never a sleep factory), the new anchoring, and the known limit that a reasoned exemption inside a hand-written `sleep(ms)` helper exempts all its callers. The paragraph went from 383 to 371 words.
- No existing file in the repo is newly flagged; the repo-wide scan stays clean.
- Mutation testing: every mutation of the changed code went red except one survivor, the guard in `isPoll` that returns false when the timer's callback is not an inline function. Without it, the scope read would be the enclosing one. Only contrived inputs (a resolver called under a condition in a wrapped or non-function callback, inside a function that calls itself) tell the two apart.

**Planted probes, round 4.** Every case in the table (95 should-flag, 51 should-pass) was written as its own file in `web/scripts/`, `functions/test/` and `scripts/`: 438 files. Then the files were removed and git status was clean. Results:
- The rule run as the scan runs it (rule alone, inline config off) reported 285 findings: each should-flag file exactly once in each folder, and none of the should-pass files.
- `npx eslint` with web/'s config flagged 95/95 once and 0/51.
- The scan test ("finds none in any script, test or page") failed as expected (exit 1).

### Round 5 (final light check)

- **Fixed (P2 regression from round 4):** a `setTimeout` poll that re-arms through a `let` assigned once after its declaration (`let tick; tick = () => …`) or through the member its function is assigned to (`this.t()`) was flagged as a sleep. Two should-pass cases cover it, and four should-flag cases make sure one-shot sleeps on those paths are still flagged. Mutating either new path fails the tests.
- **Known limits recorded (P3, not changed):**
  - One reasoned comment exempts every wait that starts on its line (e.g. two timers inside one `Promise.all([...])` line). This predates round 4. CLAUDE.md now says so.
  - The rule treats any reference to an enclosing function or to the callback's own name as a re-arm (`log(run)`, `tick.name`). This is covered by "trusts a poll's … re-arm".
  - `setTimeout(ok ? resolve : noop, 3000)` is not flagged. This predates round 4.
- **Gates:** web lint, typecheck and test:coverage (4,089 tests) pass; functions `npm test` passes 20/20.

Merged in https://github.com/jatunda/formative-platform/pull/1.

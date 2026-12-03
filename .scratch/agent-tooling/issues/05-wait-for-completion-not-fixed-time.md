# 05: Checks and tests wait for completion, never a fixed time

Status: ready-for-agent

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

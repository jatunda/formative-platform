# 05: Clock check waits for the page to settle instead of a fixed 400ms

Status: ready-for-agent

**What to build:** The School Clock's browser check (`check:clock`, and `check:clock:full` through it) checks each render as soon as the clock has finished laying out — fonts loaded, the fitting code (ring fit, text fit) done, a frame painted — instead of sleeping a flat 400ms per render. That sleep is about 0.4s of the ~0.54s each render costs without axe, so it is most of the check's run time. The check must judge exactly the same renders the same way: only how long it waits changes.

Baseline to beat: `npm run check:clock -- --no-shots` took 44s (55 renders; 30s with `--no-axe`); `check:clock:full` took 323s (closed ticket 01).

- [ ] No fixed sleep remains between loading a render (and opening the timer or edit mode) and checking it; the wait ends on a signal that the layout has settled, with a timeout that fails the render rather than hanging
- [ ] The signal covers everything the 400ms covered: a render that is still fitting or still loading fonts is not checked early (show this, e.g. by delaying the fit in a test run and seeing the check wait for it)
- [ ] `check:clock:full` gives the same result as before the change: compare against a run on the parent commit; any difference is explained, not absorbed (the last recorded run, in closed ticket 01, was 1626 passed, 61 known (ticket 52), 7 known (ticket 53))
- [ ] Before and after times for `check:clock` and `check:clock:full` are recorded in this ticket's comments
- [ ] The harness's header comment says what it waits for

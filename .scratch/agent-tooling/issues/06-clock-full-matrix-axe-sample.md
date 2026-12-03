# 06: Full matrix runs axe on a representative sample, not all 1,694 renders

Status: ready-for-agent

**What to build:** `check:clock:full` runs axe on every one of its 1,694 renders, about a third of each render's cost (0.27s of 0.8s), though most axe rules depend on what is in the DOM, not the screen size, so the same state at seven sizes mostly repeats one result. The full run instead runs axe on a sample that keeps what can differ: each state at one phone size and one desktop size, plus each UI mode once (edit mode, the timer, the sound prompt showing and not, each Readouts layout). Every render still gets every layout check (scroll, stage, agenda, ring, page errors).

`check:clock` (the targeted check) keeps running axe on every render it is asked for, with `--no-axe` as now: CLAUDE.md points to it for accessibility checks.

- [ ] Which renders get axe in the full run is decided by the pure, unit-tested matrix module, with tests that the sample covers every state at a phone and a desktop size and every UI mode at least once
- [ ] An axe violation planted in a sampled render still fails `check:clock:full` (try it once, record it in the comments)
- [ ] Layout-check results of the full run are unchanged
- [ ] The full run's header says what is sampled and why (contrast and elements shown only at some sizes or modes are what can vary)
- [ ] Before and after times for `check:clock:full` are recorded in this ticket's comments

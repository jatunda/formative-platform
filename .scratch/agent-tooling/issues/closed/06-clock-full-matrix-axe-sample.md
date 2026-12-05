# 06: Full matrix runs axe on a representative sample, not all 1,694 renders

Status: closed

**What to build:** `check:clock:full` runs axe on every one of its 1,694 renders, about a third of each render's cost (0.27s of 0.8s), though most axe rules depend on what is in the DOM, not the screen size, so the same state at seven sizes mostly repeats one result. The full run instead runs axe on a sample that keeps what can differ: each state at one phone size and one desktop size, plus each UI mode once (edit mode, the timer, the sound prompt showing and not, each Readouts layout). Every render still gets every layout check (scroll, stage, agenda, ring, page errors).

`check:clock` (the targeted check) keeps running axe on every render it is asked for, with `--no-axe` as now: CLAUDE.md points to it for accessibility checks.

- [ ] Which renders get axe in the full run is decided by the pure, unit-tested matrix module, with tests that the sample covers every state at a phone and a desktop size and every UI mode at least once
- [ ] An axe violation planted in a sampled render still fails `check:clock:full` (try it once, record it in the comments)
- [ ] Layout-check results of the full run are unchanged
- [ ] The full run's header says what is sampled and why (contrast and elements shown only at some sizes or modes are what can vary)
- [ ] Before and after times for `check:clock:full` are recorded in this ticket's comments

## Comments

**Implementation (agent-tooling ticket 06).** `axeSampled()` in `web/scripts/clock-check-matrix.js` decides which full-run renders get axe. The sample is every state as a new tab shows it (one Readout, the sound prompt showing) at 390x844 and 1920x1080, plus each UI mode alone (edit mode, the timer, sound already on, 2 and 3 Readouts) during a period at those two sizes. That is 32 of 1,694 renders. Unit tests cover every state at a phone and a desktop size, every UI mode at least once, only one phone and one desktop size, and modes sampled alone, not combined. `check:clock` still runs axe on every render (`--no-axe` unchanged). `report.json` now records `axe: true|false` per render.

**Planted violation.** I temporarily added an empty 1px `<button>` (axe `button-name`) to `web/clock/index.html`, then reverted it. `check:clock:full` exited 1 with 97 unexpected: the 68 pre-existing failures plus the 32 sampled renders, each `button-name: 1 node(s)`, less 3 sampled renders already in the 68. No unsampled render reported it, as designed.

**Times** (`check:clock:full`, this container, 4 CPUs, back to back, nothing else running; `--jobs 6`):

| run | before (184d6cc) | after |
| --- | --- | --- |
| 1 | 303 s | 163 s |
| 2 | 326 s | 160 s |

**Layout checks unchanged.** Each before run and each after run has the same 68 failing renders with the same pass/fail per render. The only per-field differences are a few px in `stage`/`agenda` on 6 to 8 `break`-state renders. The two before runs also differ from each other on those renders by the same amount (pre-existing jitter in that state). Axe found no violations on any of the 1,694 renders before the change, so the set of axe ids is empty both for the full set and for the sample. That means the sample is not yet tested against a real violation that only appears at some sizes. In this container `check:clock:full` already fails 68 renders at 184d6cc (mostly "scrolls sideways", `KNOWN_FAILURES` empty). That is pre-existing and not from this ticket.

**Review fix (agent-tooling tickets 05–07 review fixes, 8c8ad21).** The per-render state list that `clock-check-full.mjs` built inline (name, `?at=` query, axe flag) is now `statesToCheck(run, size)` in `clock-check-matrix.js`. It is unit-tested (moments and axe at a sampled size, no axe outside the sample, a UI mode's axe only during a period), and the script calls it. `check:clock:full` was not re-run, per the fix instructions.

Merged in https://github.com/jatunda/formative-platform/pull/1.

# 07: Live multi-size preview of the clock for CSS work, and the check tiers written down

Status: ready-for-agent

**What to build:** While working on the School Clock's CSS, the fastest feedback is looking, not a pass/fail run. A dev-server-only page shows the real `/clock` side by side at the matrix sizes (the default sizes plus the short phones), each frame at its true CSS-pixel size scaled down to fit, all at one chosen state (any `?at=`), Readouts layout, division and mode (edit mode, timer, sound prompt). A CSS edit shows at every size within about a second through Vite's hot reload. It ships nowhere: not in the production build.

The check tiers get written down where agents and the teacher read them (CLAUDE.md's School Clock paragraph and the clock check's header):

1. while iterating: the live preview;
2. to confirm a change: a targeted `check:clock` (`--state`, `--size`, `--no-axe`), a few seconds;
3. once before merge: `check:clock:full`, which stays the gate for a clock CSS or layout change.

- [ ] With the dev server running, the preview page shows the clock at every matrix size at once, labelled with each size
- [ ] Changing the state, layout, division or mode in the preview updates every frame; the choice survives a reload (e.g. in the preview's URL)
- [ ] A CSS change to the clock updates every frame without a manual reload
- [ ] The production build does not include the preview page
- [ ] CLAUDE.md and the clock check's header describe the three tiers; CLAUDE.md still makes `check:clock:full` the gate before a clock CSS or layout change is done

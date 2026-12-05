# 07: Live multi-size preview of the clock for CSS work, and the check tiers written down

Status: closed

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

## Comments

- Implemented on `ticket/07-clock-live-preview`. Preview: `npm run dev` in `web/`, then open `/scripts/clock-preview.html` (choice kept in its query, e.g. `?state=passing&layout=countdown,clock&division=MS&editing=&timer=&sound-on=`). Logic in `web/scripts/clock-preview-model.js` (tested); page is `clock-preview.html` + `clock-preview.js`; root `build.js` drops all three from `dist/`. Like clock-check, the preview seeds the dev server's localStorage (clock settings and last used Readouts). After a reload, "Sound on" waits for one click on the preview page (browsers start sound off until a click). Verified in headless Chromium: 7 frames at true size, every control reaches every frame, choice survives reload, a CSS save restyled all frames in ~70 ms without reloading them.

**Review fixes (agent-tooling tickets 05–07 review fixes).**
- Custom state (d155b5b): a bare `at=…`, `/clock/?at=…` or a pasted full URL now opens that moment. The query is taken from the `?` onward, or `?` is put before a bare `at=`. Text the clock can't read as a moment (`stateIsValid`, using `clock-source.js`'s own parser) is kept as typed. It is marked invalid in the controls (`aria-invalid`, a visible note) and opens no frames, and it is never silently shown as Period. Checked in headless Chromium: the three URL forms open `/clock/?at=2026-11-18T10:30` (with `&speed=60` kept), and `lunchtime` shows invalid with no frames, also after a reload. The note's wording is new dev-tool text: Eric may want to reword it.
- Saved settings (ca7083c): the preview now seeds with `previewSeed` (`clock-preview-model.js`). This puts the choice over the settings already saved and clears only a timer an earlier frame started, so the Timer choice still decides. A saved theme, font swap and the rest now show in the frames. `storageSeed` and clock-check are unchanged. Checked in headless Chromium: with `vesper` + `serif` saved, every frame shows palette vesper and font serif, before and after switching the division to MS (saved division MS).

**Review fixes, round 2 (agent-tooling tickets 05–07 review fixes, round 2).**
- Built-in state names (61c32e0). `state in DEFAULT_STATES` also matched inherited names, which opened frames at `/clock/function toString() …`. `clock-check-matrix.js` now exports `isDefaultState` (`Object.hasOwn`), and the preview model, the preview page and clock-check use it. `toString` and `constructor` are now invalid custom states, and `check:clock -- --state toString` errors where before it rendered 1/1.
- `#fragment` (833a356). A pasted URL's fragment is dropped before its query is read, so `https://x/clock?at=2026-11-18T10:30#frag` opens `/clock/?at=2026-11-18T10:30`.
- Invalid-state display (3206a4f). `stateDisplay` in `clock-preview-model.js` decides the custom input's validity message, its `aria-invalid` and whether the note shows, and has tests. `clock-preview.js` applies the result.
- Checked in headless Chromium against the dev-server preview. `?state=toString` and `?state=constructor`, whether in the URL or typed, give 0 frames, `aria-invalid="true"`, a validity message and the note shown. The `#frag` URL, typed or in the URL, gives 7 frames at `/clock/?at=2026-11-18T10:30` with no error. `passing` gives 7 frames.

Merged in https://github.com/jatunda/formative-platform/pull/1.

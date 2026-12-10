# 01: Practice Sets as a sortable table

Status: ready-for-agent

**What to build:** On the Practice Sets page, the New Practice Set button and the Class filter sit on one row, wrapping when narrow, and the Sort dropdown is gone. The list gets a header row (Title | Classes | Questions | URLs). Each header is a button: clicking it sorts by that column ascending, and clicking the sorted column again flips the direction. The sorted column shows ▲ or ▼ and carries `aria-sort`. Each set appears once under every sort. The Questions cell shows just the count, and the Classes cell is blank for a set with no Class. The page opens on Title A–Z and remembers the Class filter, column and direction in this browser, under a new key so anything saved by the old Sort dropdown is ignored. See the spec (`.scratch/sortable-list-tables/spec.md`), user stories 1–20 and 41, and its Implementation Decisions.

This ticket also builds the shared pieces tickets 02–04 reuse:
- the sortable table header helper in the shared UI module;
- the shared pure sort-and-remember rules: `{ column, direction }`, the tie-break on the first column A–Z, blank placement, and the remembered-choices store generalised so each page passes what is valid now;
- the shared one-row controls style;
- the Class dropdowns ordering names with the same case-insensitive comparison as the Class sort.

**Seams:** Seam 1 (the Practice Sets page as the teacher uses it), Seam 2 (the Practice Sets list module and the shared sort-and-remember rules).

- [ ] The New Practice Set button and the Class filter are on one row, which wraps on a narrow screen; there is no Sort dropdown
- [ ] The header row reads Title, Classes, Questions, URLs; every header is a focusable button
- [ ] Clicking a header sorts by it ascending; clicking the sorted header flips the direction; the sorted header shows ▲/▼ and `aria-sort`, the others show neither
- [ ] Title sorts A–Z ignoring case, with an untitled set placed as "(untitled)"; Z–A when descending
- [ ] Classes sorts each set once by its Class names compared one name at a time (a shorter list that is a prefix comes first); sets with no Class are last ascending and first descending
- [ ] Questions sorts by count; URLs ascending puts sets with no URL first, then the rest by first URL A–Z; descending reverses each
- [ ] Ties in every column fall back to Title A–Z, whichever direction
- [ ] The Questions cell shows the bare count; the Classes cell is blank when a set has no Class; "No URL assigned" stays
- [ ] The Class filter (All classes, each Class, No class) and the "No practice sets match this filter" message work as before, with any sort
- [ ] Opens on Title ascending; the Class filter, column and direction survive a reload; old Sort-dropdown values are ignored; a deleted Class, unknown column or unknown direction falls back to its default on its own; with storage blocked the page works without remembering
- [ ] The Class dropdowns on the Practice Sets page, Questions page and Question picker order Classes case-insensitively, matching the Class sort
- [ ] New pure modules start with `// @ts-check`; lint, typecheck and `test:coverage` pass in `web/`
